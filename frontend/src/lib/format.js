const CATEGORY_TONES = {
  Good: {
    badge: 'bg-emerald-600 text-white',
    label: 'Good air quality',
  },
  Satisfactory: {
    badge: 'bg-lime-500 text-slate-950',
    label: 'Satisfactory air quality',
  },
  Moderate: {
    badge: 'bg-amber-500 text-slate-950',
    label: 'Moderate air quality',
  },
  Poor: {
    badge: 'bg-orange-600 text-white',
    label: 'Poor air quality',
  },
  'Very Poor': {
    badge: 'bg-red-700 text-white',
    label: 'Very poor air quality',
  },
  Severe: {
    badge: 'bg-rose-900 text-white',
    label: 'Severe air quality',
  },
}

export function aqiCategoryTone(category) {
  return (
    CATEGORY_TONES[category] || {
      badge: 'bg-slate-700 text-white',
      label: `${category} air quality`,
    }
  )
}

export function formatObservedAt(timestamp) {
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return timestamp

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}