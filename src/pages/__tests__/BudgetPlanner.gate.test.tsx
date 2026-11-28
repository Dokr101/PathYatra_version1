import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProvider, useApp } from '../../context/AppContext'
import { clearPublicDestinationsCache } from '../../lib/publicDestinations'
import { BudgetPlanner } from '../BudgetPlanner'

const DESTINATION = {
  id: 'dest_1',
  name: 'Pokhara',
  slug: 'pokhara',
  province: 'Gandaki',
  district: 'Kaski',
  shortDescription: 'Lakeside views and trailheads.',
  overview: 'Pokhara overview.',
  highlights: 'Phewa Lake',
  localFood: 'Thakali thali',
  travelEssentials: 'Light jacket',
  bestSeason: 'October–December',
  recommendedDurationDays: 3,
  difficultyLevel: 'easy',
  costPerPersonPerDay: 3800,
  latitude: 28.2096,
  longitude: 83.9856,
  imagePath: null,
  status: 'PUBLISHED',
  coverImageUrl: null,
  category: { id: 'cat_lakes', name: 'Lakes & Serenity', slug: 'lakes' },
  images: [],
  activities: [],
  places: [],
  travelInfo: [],
  reviewCount: 0,
  averageRating: null,
}

const SIGNED_IN_USER = {
  id: 'user_1',
  fullName: 'Sita Gurung',
  email: 'sita@example.com',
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
          JSON.stringify({ items: [DESTINATION], total: 1, page: 1, pageSize: 100, totalPages: 1 }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      if (url.includes('/auth/me')) {
        return signedIn
          ? new Response(JSON.stringify({ user: SIGNED_IN_USER }), {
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

function AuthRequestProbe() {
  const { authRequest } = useApp()
  return <p data-testid="auth-next">{authRequest?.next ?? ''}</p>
}

function renderBudget() {
  return render(
    <MemoryRouter initialEntries={['/budget']}>
      <AppProvider>
        <BudgetPlanner />
        <AuthRequestProbe />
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

describe('BudgetPlanner auth gate', () => {
  it('blocks calculator access for guests and prompts sign-in with /budget redirect', async () => {
    stubFetch(false)
    renderBudget()

    expect(await screen.findByRole('heading', { name: 'Sign in to unlock the budget planner.' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Budget planner.' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Sign in to unlock/i }))
    expect(screen.getByTestId('auth-next').textContent).toBe('/budget')
  })

  it('unlocks the budget planner workspace when signed in', async () => {
    stubFetch(true)
    renderBudget()

    expect(await screen.findByRole('heading', { name: 'Budget planner.' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Sign in to unlock the budget planner.' })).toBeNull()
  })
})
