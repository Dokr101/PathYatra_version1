import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider } from '../../context/AppContext'
import { Planner } from '../Planner'

/**
 * Planner wizard smoke test: the catalogue loads, the four steps advance and go
 * back, and the final step offers generation instead of "Continue". The only
 * stubbed boundary is `fetch`; the wizard, draft persistence and pricing all run
 * for real.
 */

const API_DESTINATION = {
  id: 'dest_1',
  name: 'Test Peak',
  slug: 'test-peak',
  province: 'Bagmati',
  district: 'Test',
  shortDescription: 'A test peak for the wizard.',
  overview: 'A test overview.',
  highlights: 'Sunrise\nQuiet trails',
  localFood: 'Dal bhat',
  travelEssentials: 'Warm layers',
  bestSeason: 'March–May, October–November',
  recommendedDurationDays: 3,
  difficultyLevel: 'moderate',
  costPerPersonPerDay: 5000,
  latitude: 27.7,
  longitude: 85.3,
  imagePath: null,
  status: 'PUBLISHED',
  coverImageUrl: null,
  category: { id: 'cat_1', name: 'Adventure & High Passes', slug: 'adventure' },
  images: [],
  activities: [{ id: 'act_1', name: 'Trekking', type: 'ACTIVITY' }],
  places: [],
  travelInfo: [],
  reviewCount: 0,
  averageRating: null,
}

function stubFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('/destinations')) {
        return new Response(
          JSON.stringify({ items: [API_DESTINATION], total: 1, page: 1, pageSize: 100, totalPages: 1 }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      if (url.includes('/auth/me')) {
        return new Response(JSON.stringify({ error: 'Authentication required' }), {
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

function renderPlanner() {
  return render(
    <MemoryRouter initialEntries={['/plan']}>
      <AppProvider>
        <Planner />
      </AppProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
  stubFetch()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('planner wizard', () => {
  it('walks forward through all four steps and back again', async () => {
    renderPlanner()

    // Step 1 waits for the live catalogue before it can render.
    expect(await screen.findByRole('heading', { name: 'Where and when' })).toBeTruthy()
    expect(screen.getByLabelText('Destination')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('heading', { name: 'How you like to travel' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('heading', { name: 'What would you like to experience?' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('heading', { name: 'Choose your route' })).toBeTruthy()

    // The last step generates instead of advancing.
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull()
    expect(screen.getByRole('button', { name: /Generate itinerary/ })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(await screen.findByRole('heading', { name: 'What would you like to experience?' })).toBeTruthy()
  })

  it('shows the running estimate and defaults the trip length from the destination', async () => {
    renderPlanner()

    await screen.findByRole('heading', { name: 'Where and when' })

    // The estimate rail is present from the first step.
    expect(screen.getByText('Planning estimate')).toBeTruthy()
    expect(screen.getAllByText('Test Peak').length).toBeGreaterThan(0)

    // recommendedDurationDays: 3 becomes the default day count (the first
    // spinbutton in the step; the second one is travellers).
    const days = screen.getAllByRole('spinbutton')[0]
    await waitFor(() => {
      expect((days as HTMLInputElement).value).toBe('3')
    })
  })
})
