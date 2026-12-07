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
  "| File | Passed | Failed | Skipped | Duration |",
  "| --- | ---: | ---: | ---: | ---: |",
  ...rows,
]

const unescape = (text) =>
  text
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&")

// Nombre y traza de cada test fallido.
const failures = [
  ...xml.matchAll(/<testcase\s([^>]*)>([\s\S]*?)<\/testcase>/g),
].flatMap(([, attrs, body]) => {
  const trace = body.match(/<(failure|error)\b[^>]*>([\s\S]*?)<\/\1>/)?.[2]
  if (trace === undefined) return []
  const get = (key) =>
    unescape(attrs.match(new RegExp(`\\b${key}="([^"]*)"`))?.[1] ?? "")
  return [
    `#### ❌ ${get("classname")} › ${get("name")}`,
    "```",
    unescape(trace).trim(),
    "```",
  ]
})

if (failures.length) table.push("", "### Failures", ...failures)

writeFileSync(output, table.join("\n") + "\n")
