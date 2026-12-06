import { describe, expect, it } from "vitest"
import { claseRet } from "@/util"

describe("claseRet", () => {
  it("clasifica como ok si el retraso es menor a 5 min", () => {
    expect(claseRet(0)).toBe("ok")
    expect(claseRet(4)).toBe("ok")
  })

  it("clasifica como leve de 5 a 14 min", () => {
    expect(claseRet(5)).toBe("leve")
    expect(claseRet(14)).toBe("leve")
  })

  it("clasifica como grave desde 15 min", () => {
    expect(claseRet(15)).toBe("grave")
    expect(claseRet(40)).toBe("grave")
  })
})
