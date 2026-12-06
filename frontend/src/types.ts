import type { Dir } from "@/sim"

export type Filtro = Record<Dir, boolean>

export interface Capas {
  distritos: boolean
  limite: boolean
  carga: boolean
}

export type CapaId = keyof Capas
