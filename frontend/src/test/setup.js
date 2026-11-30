import { beforeEach } from 'vitest'
import '@testing-library/jest-dom/vitest'

beforeEach(() => {
  try {
    window.localStorage.clear()
  } catch {
    // Some test environments do not provide a writable localStorage.
  }
})

document.documentElement.lang = 'en'

if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })
}