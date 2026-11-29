export const PERSONAS = [
  { value: 'daily_commuter', label: 'Daily Commuter' },
  { value: 'work_from_home', label: 'Work From Home / Indoors Mostly' },
  { value: 'family_with_kids_or_elderly', label: 'Family with Kids or Elderly' },
  { value: 'outdoor_worker_runner', label: 'Outdoor Worker / Runner' },
]

export const COOKING_FUELS = [
  { value: 'lpg', label: 'LPG / Gas' },
  { value: 'electric', label: 'Induction / Electric' },
  { value: 'biomass', label: 'Solid fuel / Biomass' },
]

export const OUTDOOR_WINDOWS = [
  { value: 'morning', label: 'Morning (6-10 AM)' },
  { value: 'afternoon', label: 'Afternoon (12-4 PM)' },
  { value: 'evening', label: 'Evening (5-9 PM)' },
  { value: 'flexible', label: 'Flexible' },
]

export const CITY_LOOKUP = [
  { name: 'Delhi', lat: 28.6139, lon: 77.209 },
  { name: 'Mumbai', lat: 19.076, lon: 72.8777 },
  { name: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
  { name: 'Kolkata', lat: 22.5726, lon: 88.3639 },
  { name: 'Chennai', lat: 13.0827, lon: 80.2707 },
  { name: 'Pune', lat: 18.5204, lon: 73.8567 },
  { name: 'Hyderabad', lat: 17.385, lon: 78.4867 },
  { name: 'Ahmedabad', lat: 23.0225, lon: 72.5714 },
]

export const PRESETS = {
  puneCommuter: {
    city: 'Pune',
    lat: '18.5204',
    lon: '73.8567',
    persona: 'daily_commuter',
    outdoor_window: 'morning',
    has_purifier: false,
    cooking_fuel: 'lpg',
    cross_ventilation: true,
    sensitive_group: false,
  },
  delhiFamily: {
    city: 'Delhi',
    lat: '28.6139',
    lon: '77.2090',
    persona: 'family_with_kids_or_elderly',
    outdoor_window: 'flexible',
    has_purifier: true,
    cooking_fuel: 'lpg',
    cross_ventilation: false,
    sensitive_group: true,
  },
}

export const defaultValues = {
  city: '',
  lat: '',
  lon: '',
  persona: 'daily_commuter',
  outdoor_window: 'morning',
  has_purifier: false,
  cooking_fuel: 'lpg',
  cross_ventilation: false,
  sensitive_group: false,
}

export function validateLocation(values) {
  const errors = {}

  if (!values.city.trim()) {
    errors.city = 'City is required.'
  }

  const lat = Number(values.lat)
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    errors.lat = 'Latitude must be between -90 and 90.'
  }

  const lon = Number(values.lon)
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    errors.lon = 'Longitude must be between -180 and 180.'
  }

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
  }
}

export function validateIntake(values) {
  const { errors } = validateLocation(values)

  if (!PERSONAS.some((item) => item.value === values.persona)) {
    errors.persona = 'Choose a lifestyle persona.'
  }

  if (!COOKING_FUELS.some((item) => item.value === values.cooking_fuel)) {
    errors.cooking_fuel = 'Choose a cooking fuel.'
  }

  if (!OUTDOOR_WINDOWS.some((item) => item.value === values.outdoor_window)) {
    errors.outdoor_window = 'Choose an outdoor window.'
  }

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
  }
}

export function toPayload(values) {
  return {
    city: values.city.trim(),
    lat: Number(values.lat),
    lon: Number(values.lon),
    persona: values.persona,
    has_purifier: Boolean(values.has_purifier),
    cooking_fuel: values.cooking_fuel,
    cross_ventilation: Boolean(values.cross_ventilation),
    sensitive_group: Boolean(values.sensitive_group),
    outdoor_window: values.outdoor_window || null,
  }
}