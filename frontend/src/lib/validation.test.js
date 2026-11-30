import { describe, expect, it } from 'vitest'
import {
  defaultValues,
  toPayload,
  validateIntake,
  validateLocation,
} from './validation.js'

const validLocation = {
  ...defaultValues,
  city: 'Delhi',
  lat: '28.6139',
  lon: '77.209',
}

describe('validateLocation', () => {
  it('accepts coordinate boundaries', () => {
    expect(validateLocation({ ...validLocation, lat: '90', lon: '180' }).isValid).toBe(true)
    expect(validateLocation({ ...validLocation, lat: '-90', lon: '-180' }).isValid).toBe(true)
  })

  it('rejects coordinates outside the valid ranges', () => {
    const result = validateLocation({
      ...validLocation,
      lat: '90.0001',
      lon: '-180.0001',
    })

    expect(result.isValid).toBe(false)
    expect(result.errors.lat).toMatch(/latitude/i)
    expect(result.errors.lon).toMatch(/longitude/i)
  })

  it('rejects blank coordinates instead of treating them as zero', () => {
    const result = validateLocation({ ...validLocation, lat: '', lon: '   ' })

    expect(result.isValid).toBe(false)
    expect(result.errors.lat).toMatch(/latitude/i)
    expect(result.errors.lon).toMatch(/longitude/i)
  })

  it('rejects blank city values', () => {
    const result = validateLocation({ ...validLocation, city: '   ' })

    expect(result.isValid).toBe(false)
    expect(result.errors.city).toMatch(/city is required/i)
  })
})

describe('validateIntake', () => {
  it('accepts a fully valid intake', () => {
    expect(validateIntake(validLocation).isValid).toBe(true)
  })

  it.each([
    ['persona', { persona: 'astronaut' }],
    ['cooking_fuel', { cooking_fuel: 'plutonium' }],
    ['outdoor_window', { outdoor_window: 'midnight' }],
  ])('rejects an invalid %s', (field, override) => {
    const result = validateIntake({ ...validLocation, ...override })

    expect(result.isValid).toBe(false)
    expect(result.errors[field]).toBeTruthy()
  })
})

describe('toPayload', () => {
  it('trims the city, coerces numbers, and normalizes booleans', () => {
    const payload = toPayload({
      ...validLocation,
      city: '  Delhi  ',
      lat: '28.6139',
      lon: '77.209',
      has_purifier: 1,
      cross_ventilation: 0,
      sensitive_group: '',
      outdoor_window: '',
    })

    expect(payload).toEqual({
      city: 'Delhi',
      lat: 28.6139,
      lon: 77.209,
      persona: 'daily_commuter',
      has_purifier: true,
      cooking_fuel: 'lpg',
      cross_ventilation: false,
      sensitive_group: false,
      outdoor_window: null,
    })
  })
})
