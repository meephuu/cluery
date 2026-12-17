import { useLayoutEffect, useState } from 'react'
import { SCENE } from './layout'

function measureFit() {
  const width = typeof window === 'undefined' ? SCENE.width : window.innerWidth
  const height = typeof window === 'undefined' ? SCENE.height : window.innerHeight
  return { width, height, scale: Math.min(width / SCENE.width, height / SCENE.height) }
}

/**
 * The window's size and the scale that fits the whole scene in it (extra space shows more desk). Things
 * drawn over the whole window use the same scale, so they match the scene.
 */
export function useFit() {
  const [fit, setFit] = useState(measureFit)
  useLayoutEffect(() => {
    const update = () => setFit(measureFit())
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return fit
}
