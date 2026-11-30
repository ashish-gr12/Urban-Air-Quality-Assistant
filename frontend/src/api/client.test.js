import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  analyzeAirQuality,
  getApiBaseUrl,
  searchLocations,
} from './client.js'

const fetchMock = vi.fn()

function jsonResponse(body, { status = 200, contentType = 'application/json' } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => contentType },
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  }
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('client', () => {
  it('exposes a normalized API base URL', () => {
    expect(getApiBaseUrl()).toBe('http://localhost:8000')
  })

  it('searches locations with trimmed query parameters', async () => {
    const results = [{ city: 'Delhi', lat: 28.6139, lon: 77.209 }]
    fetchMock.mockResolvedValue(jsonResponse(results))

    const response = await searchLocations('  Delhi  ', { country: 'IN' })

    expect(response).toEqual(results)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe(
      'http://localhost:8000/api/locations?q=Delhi&limit=8&country=IN',
    )
    expect(options.method).toBe('GET')
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(options.signal).toBeInstanceOf(AbortSignal)
  })

  it('skips the request for a blank location query', async () => {
    await expect(searchLocations('   ')).resolves.toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('posts the analysis payload as JSON', async () => {
    const payload = { city: 'Delhi', lat: 28.6139, lon: 77.209, persona: 'daily_commuter' }
    const result = { location: { city: 'Delhi' } }
    fetchMock.mockResolvedValue(jsonResponse(result))

    await expect(analyzeAirQuality(payload)).resolves.toEqual(result)

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('http://localhost:8000/api/analyze')
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual(payload)
  })

  it('parses string API error details into ApiError', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ detail: 'City is invalid' }, { status: 422 }))

    await expect(analyzeAirQuality({})).rejects.toMatchObject({
      name: 'ApiError',
      message: 'City is invalid',
      status: 422,
      detail: 'City is invalid',
    })
  })

  it('joins FastAPI validation detail arrays', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { detail: [{ msg: 'lat is invalid' }, { message: 'lon is invalid' }, null] },
        { status: 422 },
      ),
    )

    const error = await analyzeAirQuality({}).catch((caught) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.message).toBe('lat is invalid; lon is invalid')
    expect(error.detail).toEqual([{ msg: 'lat is invalid' }, { message: 'lon is invalid' }, null])
  })

  it('falls back to a status message for non-JSON errors', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse('', { status: 500, contentType: 'text/plain' }),
    )

    await expect(analyzeAirQuality({})).rejects.toMatchObject({
      message: 'Request failed with status 500',
      status: 500,
    })
  })

  it('wraps network failures in ApiError', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(analyzeAirQuality({})).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Unable to reach the air-quality service.',
      status: null,
      detail: 'Failed to fetch',
    })
  })

  it('times out slow requests with a 408 ApiError', async () => {
    vi.useFakeTimers()
    fetchMock.mockImplementation(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            const error = new Error('Aborted')
            error.name = 'AbortError'
            reject(error)
          })
        }),
    )

    const assertion = expect(analyzeAirQuality({})).rejects.toMatchObject({
      message: 'The request timed out. Please try again.',
      status: 408,
    })
    await vi.advanceTimersByTimeAsync(90000)

    await assertion
  })
})
