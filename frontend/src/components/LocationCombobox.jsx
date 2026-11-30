import React, { useEffect, useRef, useState } from 'react'
import { searchLocations } from '../api/client.js'

export default function LocationCombobox({ id, value, onChange, onSelect, disabled, error }) {
  const [suggestions, setSuggestions] = useState([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const skipFetchForRef = useRef(null)
  const listboxId = `${id}-listbox`
  const queryActive = value.trim().length >= 2

  useEffect(() => {
    if (skipFetchForRef.current !== null) {
      const skippedValue = skipFetchForRef.current
      skipFetchForRef.current = null
      if (value === skippedValue) return
    }

    const query = value.trim()
    if (query.length < 2) return

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setLoading(true)
      try {
        const results = await searchLocations(query, { signal: controller.signal })
        if (!controller.signal.aborted) {
          setSuggestions(results)
          setOpen(results.length > 0)
          setActiveIndex(results.length > 0 ? 0 : -1)
        }
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([])
          setOpen(false)
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }, 300)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [value])

  function selectSuggestion(suggestion) {
    skipFetchForRef.current = suggestion.city || suggestion.label || value
    setSuggestions([])
    setOpen(false)
    setActiveIndex(-1)
    onSelect(suggestion)
  }

  function handleKeyDown(event) {
    if (!open || suggestions.length === 0) {
      if (event.key === 'ArrowDown' && suggestions.length === 0 && value.trim().length >= 2) {
        setOpen(true)
      }
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => Math.min(index + 1, suggestions.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault()
      selectSuggestion(suggestions[activeIndex])
    } else if (event.key === 'Escape') {
      setOpen(false)
      setActiveIndex(-1)
    }
  }

  return (
    <div className="relative space-y-2">
      <input
        id={id}
        name="city"
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={
          open && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined
        }
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value
          onChange(next)
          if (next.trim().length < 2) {
            setSuggestions([])
            setOpen(false)
            setActiveIndex(-1)
            setLoading(false)
          } else {
            setOpen(true)
          }
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => window.setTimeout(() => setOpen(false), 100)}
        className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
        autoComplete="off"
      />
      {loading && queryActive && (
        <p className="text-xs text-slate-500" aria-live="polite">
          Searching locations...
        </p>
      )}
      {open && queryActive && suggestions.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {suggestions.map((suggestion, index) => (
            <li key={`${suggestion.name}-${suggestion.lat}-${suggestion.lon}`} role="option">
              <button
                id={`${id}-option-${index}`}
                type="button"
                aria-selected={index === activeIndex}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm ${
                  index === activeIndex
                    ? 'bg-blue-50 text-blue-900'
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectSuggestion(suggestion)}
              >
                <span>{suggestion.label || suggestion.city}</span>
                <span className="text-xs text-slate-500">
                  {suggestion.city}
                  {suggestion.state ? `, ${suggestion.state}` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && queryActive && !loading && suggestions.length === 0 && (
        <p className="text-xs text-slate-500" role="status">
          No matching locations. Enter city and coordinates manually.
        </p>
      )}
      {error && (
        <p className="text-sm font-medium text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
