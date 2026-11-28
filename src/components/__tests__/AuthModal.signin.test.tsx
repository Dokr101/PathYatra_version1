import { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthModal } from '../AuthModal'
import { AuthProvider, useAuth } from '../../context/AuthContext'
import { ToastProvider } from '../../context/ToastContext'

/**
 * Sign-in smoke test: the dialog opens, submits through the real AuthContext and
 * json client, and the signed-in account reaches the app. `fetch` is stubbed, so
 * no test server is needed and no request leaves the process.
 */

const ACCOUNT = {
  id: 'user_1',
  fullName: 'Test Trekker',
  email: 'trekker@example.com',
  role: 'USER' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
}

type LoginHandler = () => { status: number; body: unknown }

function stubFetch(login: LoginHandler) {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString()
      calls.push(url)
      if (url.includes('/auth/login')) {
        const { status, body } = login()
        return new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/json' },
        })
      }
      // No session on mount.
      return new Response(JSON.stringify({ error: 'Authentication required' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      })
    }),
  )
  return calls
}

/** Opens the dialog on mount, the way a protected action would. */
function OpenOnMount() {
  const { openAuth, authRequest, user } = useAuth()
  useEffect(() => {
    if (!authRequest) openAuth('Sign in to save this trip to your account.', '/explore')
    // Runs once: the dialog is opened deliberately for the test.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <p data-testid="signed-in-as">{user ? user.email : 'signed out'}</p>
}

function renderDialog() {
  return render(
    <MemoryRouter initialEntries={['/explore']}>
      <ToastProvider>
        <AuthProvider>
          <AuthModal />
          <OpenOnMount />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('sign-in flow', () => {
  it('signs in with valid credentials and reports the account', async () => {
    const calls = stubFetch(() => ({ status: 200, body: { user: ACCOUNT } }))
    renderDialog()

    const email = await screen.findByLabelText('Email address')
    fireEvent.change(email, { target: { value: 'trekker@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Test#Passw0rd' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to PathYatra' }))

    await waitFor(() => {
      expect(screen.getByTestId('signed-in-as').textContent).toBe(ACCOUNT.email)
    })
    expect(calls.some((url) => url.includes('/auth/login'))).toBe(true)

    // The dialog is closed again once the account is set.
    await waitFor(() => {
      expect(screen.queryByLabelText('Email address')).toBeNull()
    })
  })

  it('shows the server error and keeps the dialog open when the password is wrong', async () => {
    stubFetch(() => ({ status: 401, body: { error: 'Invalid email or password' } }))
    renderDialog()

    const email = await screen.findByLabelText('Email address')
    fireEvent.change(email, { target: { value: 'trekker@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Wrong#Passw0rd' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to PathYatra' }))

    expect(await screen.findByText('Invalid email or password')).toBeTruthy()
    expect(screen.getByTestId('signed-in-as').textContent).toBe('signed out')
    expect(screen.getByLabelText('Email address')).toBeTruthy()
  })

  it('validates the email locally before calling the API', async () => {
    const calls = stubFetch(() => ({ status: 200, body: { user: ACCOUNT } }))
    renderDialog()

    const email = await screen.findByLabelText('Email address')
    fireEvent.change(email, { target: { value: 'not-an-email' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Test#Passw0rd' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to PathYatra' }))

    expect(await screen.findByText('Enter a valid email address.')).toBeTruthy()
    expect(calls.some((url) => url.includes('/auth/login'))).toBe(false)
  })
})
