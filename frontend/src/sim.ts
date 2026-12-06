import { camino, cum, LARGO, estaciones } from "@/geo"

// No hay API pública con las posiciones del Metro de Lima: los trenes se simulan por horario.
export const NOMBRE_SUR = estaciones[0].n
export const NOMBRE_NORTE = estaciones[estaciones.length - 1].n
const VEL = 15 // m/s de crucero
const PARADA = 30 // s en cada estación
const INTERVALO = 480 // s entre trenes, por sentido
export const SERVICIO = [5.5, 22.5] as const // horas de Lima

// Llegada (A) y salida (S) a cada estación en un viaje sur → norte
const A = [0],
  S = [0]
for (let i = 1; i < estaciones.length; i++) {
  A.push(S[i - 1] + (estaciones[i].d - estaciones[i - 1].d) / VEL)
  S.push(A[i] + (i === estaciones.length - 1 ? 0 : PARADA))
}
const DURACION = A[A.length - 1]

const suave = (t: number) => t * t * (3 - 2 * t)
function avance(tau: number) {
  for (let i = 0; i < estaciones.length - 1; i++) {
    if (tau < A[i + 1]) {
      if (tau < S[i]) return { d: estaciones[i].d, sig: i + 1 }
      const f = (tau - S[i]) / (A[i + 1] - S[i])
      return {
        d: estaciones[i].d + suave(f) * (estaciones[i + 1].d - estaciones[i].d),
        sig: i + 1,
      }
    }
  }
  return { d: LARGO, sig: estaciones.length - 1 }
}

function punto(d: number) {
  let lo = 1,
    hi = cum.length - 1
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (cum[m] < d) lo = m + 1
    else hi = m
  }
  const f = (d - cum[lo - 1]) / (cum[lo] - cum[lo - 1] || 1)
  return {
    x: camino[lo - 1].x + f * (camino[lo].x - camino[lo - 1].x),
    y: camino[lo - 1].y + f * (camino[lo].y - camino[lo - 1].y),
  }
}

const hash = (n: number) => {
  n = Math.imul(n ^ (n >>> 15), 2246822507)
  n = Math.imul(n ^ (n >>> 13), 3266489909)
  return (n ^ (n >>> 16)) >>> 0
}

export interface Hora {
  h: number
  m: number
  texto: string
  enServicio: boolean
}

export function horaLima(fecha = new Date()): Hora {
  const f = new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(fecha)
  const g = (t: string) => Number(f.find((p) => p.type === t)?.value)
  const h = g("hour") % 24,
    m = g("minute")
  return {
    h,
    m,
    texto: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
    enServicio: h + m / 60 >= SERVICIO[0] && h + m / 60 < SERVICIO[1],
  }
}

// dir 0 = hacia Bayóvar (norte), dir 1 = hacia Villa El Salvador (sur)
export type Dir = 0 | 1

export interface Tren {
  id: string
  dir: Dir
  ret: number
  x: number
  y: number
  prox: string
  enSeg: number
}

export function trenes(ahora: number): Tren[] {
  const out: Tren[] = []
  for (const dir of [0, 1] as const) {
    const off = dir ? INTERVALO / 2 : 0
    const kMax = Math.floor((ahora - off) / INTERVALO)
    const kMin = Math.floor((ahora - off - DURACION - 3000) / INTERVALO)
    for (let k = kMin; k <= kMax; k++) {
      const h = hash(k * 2 + dir + 7),
        r = h % 100
      const ret =
        r < 55
          ? (h >>> 8) % 5
          : r < 85
            ? 5 + ((h >>> 8) % 10)
            : 15 + ((h >>> 8) % 26)
      const tau = ahora - (k * INTERVALO + off) - ret * 60
      if (tau < 0 || tau > DURACION) continue
      const { d, sig } = avance(tau)
      const p = punto(dir ? LARGO - d : d)
      out.push({
        id: "L1-" + String(100 + (h % 900)),
        dir,
        ret,
        x: p.x,
        y: p.y,
        prox: estaciones[dir ? estaciones.length - 1 - sig : sig].n,
        enSeg: Math.max(0, A[sig] - tau),
      })
    }
  }
  return out
}
