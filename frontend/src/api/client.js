const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')
const DEFAULT_TIMEOUT_MS = 90000

export class ApiError extends Error {
  constructor(message, { status, detail } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status ?? null
    this.detail = detail ?? null
  }
}

async function request(path, options = {}) {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS)

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })

    const contentType = response.headers.get('content-type') || ''
    const body = contentType.includes('application/json')
      ? await response.json()
      : await response.text()

    if (!response.ok) {
      const detail = typeof body === 'object' && body !== null ? body.detail : body
      throw new ApiError(
        typeof detail === 'string' ? detail : `Request failed with status ${response.status}`,
        { status: response.status, detail },
      )
    }

    return body
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    if (error.name === 'AbortError') {
      throw new ApiError('The request timed out. Please try again.', { status: 408 })
    }
    throw new ApiError('Unable to reach the air-quality service.', { detail: error.message })
  } finally {
    window.clearTimeout(timeoutId)
  }
}

export function getApiBaseUrl() {
  return API_BASE_URL
}

export async function getHealth() {
  return request('/health')
}

export async function analyzeAirQuality(payload) {
  return request('/api/analyze', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}