import { apiRequest, apiUpload, queryString, type AdminParams } from './client'
import type {
  AdminActivity,
  AdminAnalytics,
  AdminAuditLog,
  AdminCategory,
  AdminDashboard,
  AdminDestination,
  AdminImage,
  AdminPlace,
  AdminReview,
  AdminSettings,
  AdminTemplate,
  AdminTravelInfo,
  AdminUser,
  ApiUser,
  Paginated,
  ReviewStatus,
  TemplateDay,
  UserRole,
} from './types'

/**
 * Every admin endpoint lives here so pages never hand-build URLs or headers.
 * The API verifies the session cookie and the ADMIN/SUPER_ADMIN role on each call.
 */
export function adminApi() {
  const request = <T>(path: string, options: Parameters<typeof apiRequest>[1] = {}) =>
    apiRequest<T>(`/admin${path}`, options)

  return {
    dashboard: () => request<AdminDashboard>('/dashboard'),

    destinations: {
      list: (params?: AdminParams, signal?: AbortSignal) =>
        request<Paginated<AdminDestination> & { provinces: string[] }>(
          `/destinations${queryString(params)}`,
          { signal },
        ),
      get: (id: string) => request<AdminDestination>(`/destinations/${id}`),
      create: (body: unknown) => request<AdminDestination>('/destinations', { method: 'POST', body }),
      update: (id: string, body: unknown) =>
        request<AdminDestination>(`/destinations/${id}`, { method: 'PATCH', body }),
      remove: (id: string) => request<{ ok: true }>(`/destinations/${id}`, { method: 'DELETE' }),
    },

    media: {
      list: (params?: AdminParams, signal?: AbortSignal) =>
        request<Paginated<AdminImage>>(`/media${queryString(params)}`, { signal }),
      upload: (files: File[], meta: AdminParams) => {
        const form = new FormData()
        for (const file of files) form.append('images', file)
        for (const [key, value] of Object.entries(meta)) {
          if (value !== undefined && value !== null && value !== '') form.append(key, String(value))
        }
        return apiUpload<{ items: AdminImage[] }>('/admin/media/upload', form)
      },
      update: (id: string, body: unknown) =>
        request<AdminImage>(`/media/${id}`, { method: 'PATCH', body }),
      setCover: (id: string) => request<{ ok: true }>(`/media/${id}/cover`, { method: 'POST' }),
      remove: (id: string) => request<{ ok: true }>(`/media/${id}`, { method: 'DELETE' }),
      reorder: (ids: string[]) =>
        request<{ ok: true }>('/media/reorder', { method: 'POST', body: { ids } }),
    },

    categories: {
      list: (params?: AdminParams, signal?: AbortSignal) =>
        request<{ items: AdminCategory[]; total: number }>(`/categories${queryString(params)}`, {
          signal,
        }),
      create: (body: unknown) => request<AdminCategory>('/categories', { method: 'POST', body }),
      update: (id: string, body: unknown) =>
        request<AdminCategory>(`/categories/${id}`, { method: 'PATCH', body }),
      remove: (id: string) => request<{ ok: true }>(`/categories/${id}`, { method: 'DELETE' }),
      reorder: (ids: string[]) =>
        request<{ ok: true }>('/categories/reorder', { method: 'POST', body: { ids } }),
    },

    activities: {
      list: (params?: AdminParams, signal?: AbortSignal) =>
        request<Paginated<AdminActivity>>(`/activities${queryString(params)}`, { signal }),
      create: (body: unknown) => request<AdminActivity>('/activities', { method: 'POST', body }),
      update: (id: string, body: unknown) =>
        request<AdminActivity>(`/activities/${id}`, { method: 'PATCH', body }),
      remove: (id: string) => request<{ ok: true }>(`/activities/${id}`, { method: 'DELETE' }),
    },

    places: {
      list: (params?: AdminParams, signal?: AbortSignal) =>
        request<Paginated<AdminPlace>>(`/places${queryString(params)}`, { signal }),
      create: (body: unknown) => request<AdminPlace>('/places', { method: 'POST', body }),
      update: (id: string, body: unknown) =>
        request<AdminPlace>(`/places/${id}`, { method: 'PATCH', body }),
      remove: (id: string) => request<{ ok: true }>(`/places/${id}`, { method: 'DELETE' }),
    },

    itineraries: {
      list: (params?: AdminParams, signal?: AbortSignal) =>
        request<Paginated<AdminTemplate>>(`/itineraries${queryString(params)}`, { signal }),
      get: (id: string) => request<AdminTemplate>(`/itineraries/${id}`),
      create: (body: unknown) => request<AdminTemplate>('/itineraries', { method: 'POST', body }),
      update: (id: string, body: unknown) =>
        request<AdminTemplate>(`/itineraries/${id}`, { method: 'PATCH', body }),
      saveDays: (id: string, days: TemplateDay[]) =>
        request<AdminTemplate>(`/itineraries/${id}/days`, {
          method: 'PUT',
          body: { days },
        }),
      remove: (id: string) => request<{ ok: true }>(`/itineraries/${id}`, { method: 'DELETE' }),
    },

    travelInfo: {
      list: (params?: AdminParams, signal?: AbortSignal) =>
        request<Paginated<AdminTravelInfo>>(`/travel-info${queryString(params)}`, { signal }),
      create: (body: unknown) => request<AdminTravelInfo>('/travel-info', { method: 'POST', body }),
      update: (id: string, body: unknown) =>
        request<AdminTravelInfo>(`/travel-info/${id}`, { method: 'PATCH', body }),
      remove: (id: string) => request<{ ok: true }>(`/travel-info/${id}`, { method: 'DELETE' }),
    },

    reviews: {
      list: (params?: AdminParams, signal?: AbortSignal) =>
        request<Paginated<AdminReview> & { statusCounts: Partial<Record<ReviewStatus, number>> }>(
          `/reviews${queryString(params)}`,
          { signal },
        ),
      moderate: (id: string, status: 'APPROVED' | 'HIDDEN', moderationNote?: string) =>
        request<AdminReview>(`/reviews/${id}/moderate`, {
          method: 'PATCH',
          body: { status, moderationNote },
        }),
    },

    users: {
      list: (params?: AdminParams, signal?: AbortSignal) =>
        request<Paginated<AdminUser> & { roleCounts: Partial<Record<UserRole, number>> }>(
          `/users${queryString(params)}`,
          { signal },
        ),
      setStatus: (id: string, isActive: boolean) =>
        request<AdminUser>(`/users/${id}/status`, { method: 'PATCH', body: { isActive } }),
      setRole: (id: string, role: UserRole) =>
        request<AdminUser>(`/users/${id}/role`, { method: 'PATCH', body: { role } }),
    },

    auditLogs: {
      list: (params?: AdminParams, signal?: AbortSignal) =>
        request<Paginated<AdminAuditLog> & { entityTypes: string[] }>(
          `/audit-logs${queryString(params)}`,
          { signal },
        ),
    },

    analytics: (params?: AdminParams) => request<AdminAnalytics>(`/analytics${queryString(params)}`),
    settings: {
      get: () => request<AdminSettings>('/settings'),
      update: (body: unknown) => request<AdminSettings>('/settings', { method: 'PATCH', body }),
      updateProfile: (body: { fullName: string; email: string }) =>
        request<{ user: ApiUser }>('/settings/profile', { method: 'PATCH', body }),
      changePassword: (body: {
        currentPassword: string
        newPassword: string
        confirmPassword: string
      }) => request<{ ok: true; token: string }>('/settings/password', { method: 'POST', body }),
    },
  }
}

export type AdminClient = ReturnType<typeof adminApi>
