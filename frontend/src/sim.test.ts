import { describe, expect, it } from "vitest"
import { NOMBRE_NORTE, NOMBRE_SUR, horaLima, trenes } from "@/sim"

// Lima está en UTC-5 todo el año, sin horario de verano
const epoch = (iso: string) => new Date(iso).getTime() / 1000

describe("horaLima", () => {
  it("convierte a la hora de Lima", () => {
    const h = horaLima(new Date("2026-01-01T15:00:00Z"))
    expect(h.texto).toBe("10:00")
    expect(h.enServicio).toBe(true)
  })

  it("está en servicio desde las 5:30", () => {
    expect(horaLima(new Date("2026-01-01T10:29:00Z")).enServicio).toBe(false)
    expect(horaLima(new Date("2026-01-01T10:30:00Z")).enServicio).toBe(true)
  })

  it("deja de estar en servicio a las 22:30", () => {
    expect(horaLima(new Date("2026-01-02T03:29:00Z")).enServicio).toBe(true)
    expect(horaLima(new Date("2026-01-02T03:30:00Z")).enServicio).toBe(false)
  })

  it("de madrugada está fuera de servicio", () => {
    expect(horaLima(new Date("2026-01-01T09:00:00Z")).enServicio).toBe(false)
  })
})

describe("terminales", () => {
  it("el sur es Villa El Salvador y el norte Bayóvar", () => {
    expect(NOMBRE_SUR).toBe("Villa El Salvador")
    expect(NOMBRE_NORTE).toBe("Bayóvar")
  })
})

describe("trenes", () => {
  const ahora = epoch("2026-01-01T15:00:00Z")
  const lista = trenes(ahora)

  it("hay trenes en ambos sentidos", () => {
    expect(lista.length).toBeGreaterThan(0)
    expect(lista.some((t) => t.dir === 0)).toBe(true)
    expect(lista.some((t) => t.dir === 1)).toBe(true)
  })

  it("es determinista para el mismo instante", () => {
    expect(trenes(ahora)).toEqual(lista)
  })

  it("cada tren tiene datos válidos", () => {
    for (const t of lista) {
      expect(t.id).toMatch(/^L1-\d{3}$/)
      expect([0, 1]).toContain(t.dir)
      expect(t.ret).toBeGreaterThanOrEqual(0)
      expect(t.ret).toBeLessThanOrEqual(40)
      expect(Number.isFinite(t.x)).toBe(true)
      expect(Number.isFinite(t.y)).toBe(true)
      expect(t.enSeg).toBeGreaterThanOrEqual(0)
      expect(t.prox.length).toBeGreaterThan(0)
    }
  })

  it("las posiciones cambian con el tiempo", () => {
    const despues = trenes(ahora + 60)
    expect(despues).not.toEqual(lista)
  })
})
