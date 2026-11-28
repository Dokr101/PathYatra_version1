import { apiRequest } from './client'

/**
 * Session endpoints for the signed-in traveller (/api/auth).
 * `logout` revokes every token issued for the account, so it is worth calling
 * even though the client drops its copy immediately afterwards.
 */
export function authApi() {
  return {
    logout: () => apiRequest<null>('/auth/logout', { method: 'POST' }),
    /** Extends the session cookie; every older token for the account stops working. */
    refresh: () => apiRequest<{ ok: true }>('/auth/refresh', { method: 'POST' }),
    changePassword: (body: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
      apiRequest<{ ok: true }>('/auth/password/change', { method: 'POST', body }),
  }
}
