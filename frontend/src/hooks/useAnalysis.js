import { useCallback, useEffect, useRef, useState } from 'react'
import { analyzeAirQuality } from '../api/client.js'

export function useAnalysis() {
  const [state, setState] = useState({
    status: 'idle',
    data: null,
    error: null,
  })
  const controllerRef = useRef(null)

  const submit = useCallback(async (payload) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller

    setState({ status: 'loading', data: null, error: null })

    try {
      const data = await analyzeAirQuality(payload, { signal: controller.signal })
      if (controller.signal.aborted) return
      setState({ status: 'success', data, error: null })
    } catch (error) {
      if (controller.signal.aborted) return
      setState({ status: 'error', data: null, error })
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    return () => controllerRef.current?.abort()
  }, [])

  return {
    ...state,
    submit,
    reset: () => setState({ status: 'idle', data: null, error: null }),
  }
}