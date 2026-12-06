import {
  useRef,
  type PointerEvent,
  type RefObject,
  type WheelEvent,
  type MouseEvent,
} from "react"
import CapasFijas from "@/components/CapasFijas"
import { distritos, estaciones } from "@/geo"
import { claseRet } from "@/util"
import type { Tren } from "@/sim"
import type { Capas } from "@/types"
import type { useVista } from "@/hooks/useVista"

type Vista = ReturnType<typeof useVista> & {
  ref: RefObject<SVGSVGElement | null>
}

interface Arrastre {
  x: number
  y: number
  cx: number
  cy: number
  mov: boolean
}

interface Props {
  v: Vista
  trenes: Tren[]
  sel: string | null
  onSel: (id: string | null) => void
  capas: Capas
}

export default function Mapa({ v, trenes, sel, onSel, capas }: Props) {
  const ref = v.ref
  const arr = useRef<Arrastre | null>(null)
  const { vb, s } = v
  const px = (n: number) => n * s

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    if (!v.vista) return
    arr.current = {
      x: e.clientX,
      y: e.clientY,
      cx: v.vista.cx,
      cy: v.vista.cy,
      mov: false,
    }
  }
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const a = arr.current
    if (!a) return
    const dx = e.clientX - a.x,
      dy = e.clientY - a.y
    if (!a.mov && Math.hypot(dx, dy) > 4) {
      a.mov = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (a.mov) v.mover(a.cx - dx * s, a.cy - dy * s)
  }
  const onUp = () => {
    setTimeout(() => (arr.current = null), 0)
  }
  const onWheel = (e: WheelEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const dy = Math.max(
      -120,
      Math.min(120, e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY),
    ) // ratón: 100 por muesca; trackpad: valores pequeños
    v.zoom(
      Math.exp(dy * 0.0022),
      (e.clientX - r.left) / r.width,
      (e.clientY - r.top) / r.height,
    )
  }
  const clic = (id: string) => (e: MouseEvent) => {
    e.stopPropagation()
    if (!arr.current?.mov) onSel(id)
  }

  const etiquetasDist =
    capas.distritos && s < 140
      ? distritos.filter(
          (d) =>
            vb &&
            d.c[0] > vb.x &&
            d.c[0] < vb.x + vb.w &&
            d.c[1] > vb.y &&
            d.c[1] < vb.y + vb.h,
        )
      : []
  const paso = s > 45 ? 3 : s > 25 ? 2 : 1

  return (
    <svg
      ref={ref}
      className={"svg"}
      viewBox={vb ? `${vb.x} ${vb.y} ${vb.w} ${vb.h}` : "0 0 1 1"}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Mapa de la Línea 1 del Metro de Lima sobre los distritos de Lima y Callao"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onWheel={onWheel}
      onClick={() => !arr.current?.mov && onSel(null)}
    >
      {vb && (
        <>
          <CapasFijas capas={capas} />

          <g className="nombres-dist" fontSize={px(11.5)} textAnchor="middle">
            {etiquetasDist.map((d) => (
              <text key={d.n} x={d.c[0]} y={d.c[1]}>
                {d.n}
              </text>
            ))}
          </g>

          <g>
            {estaciones.map((e, i) => {
              const term = i === 0 || i === estaciones.length - 1,
                r = px(term ? 5.5 : 3.8)
              return (
                <g key={e.n}>
                  <rect
                    x={e.x - r}
                    y={e.y - r}
                    width={2 * r}
                    height={2 * r}
                    className="estacion"
                  />
                  {(term || i % paso === 0) && (
                    <text
                      x={e.x + px(10)}
                      y={e.y + px(4)}
                      fontSize={px(12)}
                      className="nombre-est"
                    >
                      {e.n}
                    </text>
                  )}
                </g>
              )
            })}
          </g>

          <g>
            {trenes.map((t) => (
              <circle
                key={t.id + t.dir}
                cx={t.x}
                cy={t.y}
                r={px(sel === t.id ? 8 : 6)}
                className={
                  "tren " + claseRet(t.ret) + (sel === t.id ? " sel" : "")
                }
                strokeWidth={px(sel === t.id ? 2 : 1.5)}
                onClick={clic(t.id)}
              />
            ))}
          </g>
          <g>
            {trenes.map((t) => {
              const txt = t.id + (t.ret > 0 ? ` +${t.ret}` : ""),
                w = px(txt.length * 7.6 + 16),
                h = px(22)
              const x = t.x + px(t.dir ? -12 : 12) - (t.dir ? w : 0),
                y = t.y - h - px(8)
              return (
                <g
                  key={t.id + t.dir}
                  className={"eti " + claseRet(t.ret)}
                  onClick={clic(t.id)}
                >
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={px(3)}
                    strokeWidth={px(1.6)}
                  />
                  <text x={x + px(8)} y={y + px(15.5)} fontSize={px(13)}>
                    {txt}
                  </text>
                </g>
              )
            })}
          </g>
        </>
      )}
    </svg>
  )
}
