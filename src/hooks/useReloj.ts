import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * A simulation clock over [inicio, fin]: play, pause, scrub and playback
 * speed (simulated seconds per real second). It stops by itself at the end;
 * playing again from there starts over. If the interval changes, the time
 * shown is clamped into it.
 */
export function useReloj(inicio: number, fin: number) {
  const [t, setT] = useState(inicio)
  const [reproduciendo, setReproduciendo] = useState(false)
  const [velocidad, setVelocidad] = useState(1)
  const limites = useRef({ inicio, fin })
  const tRef = useRef(t)
  useEffect(() => {
    limites.current = { inicio, fin }
  }, [inicio, fin])

  const fijar = useCallback((valor: number) => {
    tRef.current = valor
    setT(valor)
  }, [])

  useEffect(() => {
    if (!reproduciendo) return
    let anterior = performance.now()
    let id = requestAnimationFrame(function cuadro(ahora) {
      const { inicio: a, fin: b } = limites.current
      const paso = ((ahora - anterior) / 1000) * velocidad
      anterior = ahora
      const siguiente = Math.min(b, Math.max(a, tRef.current) + paso)
      fijar(siguiente)
      if (siguiente >= b) {
        setReproduciendo(false)
        return
      }
      id = requestAnimationFrame(cuadro)
    })
    return () => cancelAnimationFrame(id)
  }, [reproduciendo, velocidad, fijar])

  const tMostrado = Math.min(fin, Math.max(inicio, t))

  function alternar() {
    if (reproduciendo) {
      setReproduciendo(false)
      return
    }
    if (tMostrado >= fin) fijar(inicio)
    setReproduciendo(true)
  }

  function irA(valor: number) {
    setReproduciendo(false)
    fijar(Math.min(fin, Math.max(inicio, valor)))
  }

  return { t: tMostrado, reproduciendo, alternar, irA, velocidad, setVelocidad }
}
