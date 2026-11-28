import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

/**
 * jsdom implements neither `matchMedia` nor the observers the UI uses for
 * motion and lazy art, so components that read them would throw on mount.
 * These no-op shims return the "no preference" answer, which is what the tests
 * assert against. Cleanup runs explicitly because `globals` is off.
 */

if (typeof window !== 'undefined') {
  if (!window.matchMedia) {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList
  }

  const observerHost = window as unknown as { IntersectionObserver?: unknown }
  if (!observerHost.IntersectionObserver) {
    class NoopIntersectionObserver {
      root = null
      rootMargin = ''
      thresholds = []
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    }
    observerHost.IntersectionObserver = NoopIntersectionObserver
  }
}

afterEach(() => {
  cleanup()
})
