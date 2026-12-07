import { expect, test } from "vitest"

// Falla a propósito para ver el check en rojo. Se revierte después.
test("demo: second failure on purpose", () => {
  expect("Villa El Salvador").toBe("Bayóvar")
})
