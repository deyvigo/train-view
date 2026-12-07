import { expect, test } from "vitest"

// Falla a propósito para ver el check en rojo. Se revierte después.
test("demo: fails on purpose", () => {
  expect(1 + 1).toBe(3)
})
