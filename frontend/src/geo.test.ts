import { describe, expect, it } from "vitest"
import { LARGO, caja, camino, cum, estaciones } from "@/geo"

describe("geometría de la Línea 1", () => {
  it("tiene las 26 estaciones, de sur a norte", () => {
    expect(estaciones).toHaveLength(26)
    expect(estaciones[0].n).toBe("Villa El Salvador")
    expect(estaciones[estaciones.length - 1].n).toBe("Bayóvar")
  })

  it("las distancias acumuladas son crecientes", () => {
    expect(cum[0]).toBe(0)
    for (let i = 1; i < cum.length; i++) {
      expect(cum[i]).toBeGreaterThanOrEqual(cum[i - 1])
    }
  })

  it("LARGO coincide con la distancia acumulada final", () => {
    expect(LARGO).toBe(cum[cum.length - 1])
    expect(LARGO).toBeGreaterThan(30000)
  })

  it("las estaciones quedan ordenadas a lo largo del recorrido", () => {
    expect(estaciones[0].d).toBe(0)
    for (let i = 1; i < estaciones.length; i++) {
      expect(estaciones[i].d).toBeGreaterThan(estaciones[i - 1].d)
    }
    expect(estaciones[estaciones.length - 1].d).toBeLessThanOrEqual(LARGO)
  })

  it("la caja contiene todo el camino", () => {
    for (const p of camino) {
      expect(p.x).toBeGreaterThanOrEqual(caja.x0)
      expect(p.x).toBeLessThanOrEqual(caja.x1)
      expect(p.y).toBeGreaterThanOrEqual(caja.y0)
      expect(p.y).toBeLessThanOrEqual(caja.y1)
    }
  })
})
