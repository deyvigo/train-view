import lima from "@/data/lima.json"
import l1 from "@/data/linea1.json"

interface Distrito {
  n: string
  prov: string
  rings: Anillo[]
}

// Proyección plana en metros (suficiente para el área de Lima)
const LAT0 = -12.05
const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180)
const KY = 110574
export type Punto = [number, number]
type Anillo = Punto[]

const proj = ([lon, lat]: Punto): Punto => [(lon + 77) * KX, -lat * KY]

const trazo = (pts: Anillo, cerrar: boolean) =>
  pts
    .map((p, i) => {
      const [x, y] = proj(p)
      return (i ? "L" : "M") + x.toFixed(0) + " " + y.toFixed(0)
    })
    .join("") + (cerrar ? "Z" : "")
const anillos = (rings: Anillo[]) => rings.map((r) => trazo(r, true)).join("")

const centro = (rings: Anillo[]) => {
  const r = rings.reduce((a, b) => (b.length > a.length ? b : a))
  const xs = r.map((p) => p[0]),
    ys = r.map((p) => p[1])
  return proj([
    (Math.min(...xs) + Math.max(...xs)) / 2,
    (Math.min(...ys) + Math.max(...ys)) / 2,
  ])
}

export const distritos = (lima.distritos as Distrito[]).map((d) => ({
  n: d.n,
  prov: d.prov,
  d: anillos(d.rings),
  c: centro(d.rings),
}))
export const limiteLima = anillos(lima.limite as Anillo[])
export const limiteCallao = anillos(lima.callao as Anillo[])

export const via = (l1.via as Anillo[]).map((l) => trazo(l, false)).join("")
export const carga = (l1.carga as Anillo[]).map((l) => trazo(l, false)).join("")

export const camino = (l1.camino as Punto[])
  .map(proj)
  .map(([x, y]) => ({ x, y }))
export const cum = camino.reduce(
  (a, p, i) => (
    a.push(
      i
        ? a[i - 1] + Math.hypot(p.x - camino[i - 1].x, p.y - camino[i - 1].y)
        : 0,
    ),
    a
  ),
  [] as number[],
)
export const LARGO = cum[cum.length - 1]
export const estaciones = l1.estaciones.map((e) => {
  const [x, y] = proj([e.lon, e.lat])
  return { n: e.n, x, y, d: cum[e.i] }
})

// Caja que ocupa la Línea 1, para el encuadre inicial
export const caja = (() => {
  const xs = camino.map((p) => p.x),
    ys = camino.map((p) => p.y)
  return {
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    y0: Math.min(...ys),
    y1: Math.max(...ys),
  }
})()
