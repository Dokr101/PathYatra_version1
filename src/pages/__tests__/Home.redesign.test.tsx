import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider } from '../../context/AppContext'
import { Footer } from '../../components/Footer'
import { clearPublicDestinationsCache } from '../../lib/publicDestinations'
import { Home } from '../Home'

function makeDestination(id: string, name: string, slug: string) {
  return {
    id,
    name,
    slug,
    province: 'Gandaki',
    district: 'Kaski',
    shortDescription: `${name} valley trails and mountain horizon.`,
    overview: `${name} overview.`,
    highlights: 'Mountain views',
    localFood: 'Dal bhat',
    travelEssentials: 'Warm layers',
    bestSeason: 'March–May, October–November',
    recommendedDurationDays: 4,
    difficultyLevel: 'moderate',
    costPerPersonPerDay: 4500,
    latitude: 28.2,
    longitude: 83.9,
    imagePath: null,
    status: 'PUBLISHED',
    coverImageUrl: null,
    category: { id: 'cat_1', name: 'Lakes & Serenity', slug: 'lakes' },
    images: [],
    activities: [],
    places: [],
    travelInfo: [],
    reviewCount: 0,
    averageRating: null,
  }
}

const SAMPLE_DESTINATIONS = [
  makeDestination('d1', 'Pokhara', 'pokhara'),
  makeDestination('d2', 'Upper Mustang', 'upper-mustang'),
  makeDestination('d3', 'Rara Lake', 'rara-lake'),
  makeDestination('d4', 'Bhaktapur', 'bhaktapur'),
]

const USER = {
  id: 'user_1',
  fullName: 'Aarav Shrestha',
  email: 'aarav@example.com',
  role: 'USER' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
}

function stubFetch(signedIn: boolean) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('/destinations')) {
        return new Response(
          JSON.stringify({
            items: SAMPLE_DESTINATIONS,
            total: SAMPLE_DESTINATIONS.length,
            page: 1,
            pageSize: 100,
            totalPages: 1,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      if (url.includes('/auth/me')) {
        return signedIn
          ? new Response(JSON.stringify({ user: USER }), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            })
          : new Response(JSON.stringify({ error: 'Authentication required' }), {
              status: 401,
              headers: { 'content-type': 'application/json' },
            })
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }),
  )
}

function renderHome() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AppProvider>
        <Home />
        <Footer />
      </AppProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
  clearPublicDestinationsCache()
})

afterEach(() => {
  cleanup()
  clearPublicDestinationsCache()
  vi.unstubAllGlobals()
})

describe('Home redesign & budget gating', () => {
  it('omits Plan with AI, keeps curated places concise, and hides Budget while signed out', async () => {
    stubFetch(false)
    renderHome()

    expect(await screen.findByRole('heading', { name: 'Pokhara' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Upper Mustang' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Rara Lake' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Bhaktapur' })).toBeNull()

    expect(screen.queryByText(/Plan with AI/i)).toBeNull()
    expect(screen.queryByRole('link', { name: /Budget/i })).toBeNull()
    expect(screen.queryByRole('heading', { name: /Check the budget first/i })).toBeNull()

    // Guests get the geographic invitation that balances the map column.
    expect(screen.getByRole('heading', { name: 'Explore by region' })).toBeTruthy()
  })

  it('switches the landscape preview by click and focus, with a direct link per category', async () => {
    stubFetch(false)
    renderHome()
    await screen.findByRole('heading', { name: 'Pokhara' })

    const adventure = screen.getByRole('button', { name: /Adventure & High Passes/i })
    const lakes = screen.getByRole('button', { name: /Lakes & Serenity/i })
    expect(adventure.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByAltText('Adventure & High Passes')).toBeTruthy()

    fireEvent.click(lakes)
    expect(lakes.getAttribute('aria-pressed')).toBe('true')
    expect(adventure.getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByAltText('Lakes & Serenity')).toBeTruthy()

    fireEvent.focus(adventure)
    expect(adventure.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByAltText('Adventure & High Passes')).toBeTruthy()

    expect(
      screen.getByRole('link', { name: 'Browse Wildlife & Terai' }).getAttribute('href'),
    ).toBe('/explore?category=wildlife')
  })

  it('unlocks Budget navigation and home card once a traveller signs in', async () => {
    stubFetch(true)
    renderHome()

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Budget' })).toBeTruthy()
    })
    expect(screen.getByRole('link', { name: /Open budget planner/i })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Budget planner' })).toBeTruthy()
  })
})
