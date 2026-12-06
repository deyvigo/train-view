import { useCallback, useEffect, useRef, useState, type RefObject } from "react"
import { caja } from "@/geo"

const VACIA: Vista = { cx: 0, cy: 0, w: 1 }
const TAU = 110 // ms: constante de tiempo de la animación de zoom (menor = más rápido)

export interface Vista {
  cx: number
  cy: number
  w: number
}

export interface ViewBox {
  x: number
  y: number
  w: number
  h: number
}

// Vista del mapa: centro y ancho visible en metros, con zoom animado y arrastre
export function useVista(ref: RefObject<SVGSVGElement | null>) {
  const [tam, setTam] = useState({ W: 1, H: 1 })
  const [vista, setVista] = useState<Vista | null>(null)
  const actual = useRef<Vista>(VACIA) // vista que se está dibujando
  const meta = useRef<Vista>(VACIA) // vista a la que se anima
  const lim = useRef({ min: 400, max: 1e6 })
  const raf = useRef(0)
  const tamRef = useRef(tam)
  tamRef.current = tam

  const publicar = (v: Vista) => {
    actual.current = v
    setVista(v)
  }

  const paso = useCallback((t0: number) => {
    let ultimo = t0
    const tick = (t: number) => {
      const a = actual.current,
        m = meta.current
      const k = 1 - Math.exp(-(t - ultimo) / TAU)
      ultimo = t
      const w = Math.exp(Math.log(a.w) + (Math.log(m.w) - Math.log(a.w)) * k) // el ancho se interpola en escala logarítmica
      const fin =
        Math.abs(Math.log(m.w / w)) < 0.001 &&
        Math.hypot(m.cx - a.cx, m.cy - a.cy) < w / 3000
      publicar(
        fin
          ? { ...m }
          : { cx: a.cx + (m.cx - a.cx) * k, cy: a.cy + (m.cy - a.cy) * k, w },
      )
      raf.current = fin ? 0 : requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }, [])

  const animar = useCallback(() => {
    if (!raf.current) paso(performance.now())
  }, [paso])

  const encuadre = useCallback((W: number, H: number) => {
    const pad = 1.2,
      w = (caja.x1 - caja.x0) * pad,
      h = (caja.y1 - caja.y0) * pad
    const ancho = Math.max(w, (h * W) / H)
    lim.current.max = ancho * 6
    return {
      cx: (caja.x0 + caja.x1) / 2,
      cy: (caja.y0 + caja.y1) / 2,
      w: ancho * 1.08,
    }
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const medir = () => {
      const r = el.getBoundingClientRect()
      setTam({ W: r.width || 1, H: r.height || 1 })
      return r
    }
    const r = medir()
    meta.current = encuadre(r.width || 1, r.height || 1)
    publicar({ ...meta.current })
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf.current)
      raf.current = 0
    }
  }, [ref, encuadre])

  const vb = vista && {
    x: vista.cx - vista.w / 2,
    y: vista.cy - (vista.w * tam.H) / tam.W / 2,
    w: vista.w,
    h: (vista.w * tam.H) / tam.W,
  }
  const s = vista ? vista.w / tam.W : 1 // metros por píxel

  // Acerca o aleja un factor f manteniendo fijo el punto bajo (fx, fy), en fracciones de pantalla (0 a 1)
  const zoom = useCallback(
    (f: number, fx = 0.5, fy = 0.5) => {
      const m = meta.current,
        { W, H } = tamRef.current
      const w = Math.min(lim.current.max, Math.max(lim.current.min, m.w * f))
      const px = m.cx + (fx - 0.5) * m.w,
        py = m.cy + ((fy - 0.5) * (m.w * H)) / W // punto del mapa bajo el cursor
      meta.current = {
        cx: px - (fx - 0.5) * w,
        cy: py - ((fy - 0.5) * (w * H)) / W,
        w,
      }
      animar()
    },
    [animar],
  )

  const mover = useCallback((cx: number, cy: number) => {
    cancelAnimationFrame(raf.current)
    raf.current = 0
    meta.current = { ...actual.current, cx, cy }
    publicar({ ...meta.current })
  }, [])

  const ajustar = useCallback(() => {
    meta.current = encuadre(tamRef.current.W, tamRef.current.H)
    animar()
  }, [encuadre, animar])

  return { vista, vb, s, tam, zoom, mover, ajustar }
}
