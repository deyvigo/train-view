// Convierte el reporte JUnit en una tabla Markdown para el check de GitHub.
// Uso: node scripts/test-summary.mjs <test-results.xml> <summary.md>
import { readFileSync, writeFileSync } from "node:fs"

const [input, output] = process.argv.slice(2)
const xml = readFileSync(input, "utf8")

const rows = [...xml.matchAll(/<testsuite\s([^>]*)>/g)].map(([, attrs]) => {
  const get = (key) => attrs.match(new RegExp(`\\b${key}="([^"]*)"`))?.[1]
  const failed = Number(get("failures")) + Number(get("errors"))
  const skipped = Number(get("skipped"))
  const passed = Number(get("tests")) - failed - skipped
  const ms = (Number(get("time")) * 1000).toFixed(0)
  const icon = failed ? "❌" : "✅"
  return `| ${icon} \`${get("name")}\` | ${passed} | ${failed} | ${skipped} | ${ms} ms |`
})

const table = [
  "| Archivo | Pasaron | Fallaron | Omitidos | Duración |",
  "| --- | ---: | ---: | ---: | ---: |",
  ...rows,
]

writeFileSync(output, table.join("\n") + "\n")
