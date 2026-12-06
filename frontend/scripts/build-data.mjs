// Descarga de OpenStreetMap (Overpass) los distritos de Lima y Callao y el trazado de la Línea 1,
// y genera src/data/lima.json y src/data/linea1.json. Uso: npm run data
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { createHash } from "node:crypto"
import * as turf from "@turf/turf"

const r = (n, d = 5) => +n.toFixed(d)
const ORDEN = [
  "Villa El Salvador",
  "Parque Industrial",
  "Pumacahua",
  "Villa María",
  "María Auxiliadora",
  "San Juan",
  "Atocongo",
  "Jorge Chávez",
  "Ayacucho",
  "Cabitos",
  "Angamos",
  "San Borja Sur",
  "Estacion La Cultura",
  "Arriola",
  "Gamarra",
  "Miguel Grau",
  "El Ángel",
  "Presbítero Maestro",
  "Caja de Agua",
  "Pirámide del Sol",
  "Los Jardines",
  "Los Postes",
  "San Carlos",
  "San Martín",
  "Santa Rosa",
  "Bayóvar",
]

// Relaciones admin_level=8 de la zona que no son de Lima ni Callao (Huarochirí, Canta, Cañete, Yauyos)
const OTROS = new Set([
  "Antioquía",
  "Arahuay",
  "Calango",
  "Callahuanca",
  "Chilca",
  "Huachupampa",
  "Ricardo Palma",
  "San Antonio",
  "San Mateo de Otao",
  "San Pedro de Casta",
  "Santa Cruz de Flores",
  "Santa Eulalia",
  "Santa Rosa de Quives",
  "Santo Domingo de los Olleros",
])
const CALLAO = new Set([
  "Callao",
  "Bellavista",
  "Carmen de La Legua-Reynoso",
  "La Perla",
  "La Punta",
  "Ventanilla",
  "Mi Perú",
])

const overpass = async (q) => {
  const cache = ".cache/" + createHash("md5").update(q).digest("hex") + ".json"
  try {
    return JSON.parse(await readFile(cache, "utf8"))
  } catch {}
  for (let intento = 1; ; intento++) {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "user-agent": "train-view-dev/1.0",
      },
      body: "data=" + encodeURIComponent(q),
    })
    if (res.ok) {
      const j = await res.json()
      await mkdir(".cache", { recursive: true })
      await writeFile(cache, JSON.stringify(j))
      return j
    }
    if (intento === 6) throw new Error("Overpass " + res.status)
    await new Promise((ok) => setTimeout(ok, 5000 * intento))
  }
}

// ---------- Límites distritales ----------
// Une los tramos (ways) de un rol de la relación en anillos cerrados
function unir(ways) {
  const segs = ways.map((w) => w.geometry.map((p) => [p.lon, p.lat])),
    anillos = []
  const igual = (a, b) => a[0] === b[0] && a[1] === b[1]
  while (segs.length) {
    let ring = segs.shift(),
      cambio = true
    while (cambio && !igual(ring[0], ring.at(-1))) {
      cambio = false
      for (let i = 0; i < segs.length; i++) {
        const sg = segs[i]
        if (igual(ring.at(-1), sg[0])) ring = ring.concat(sg.slice(1))
        else if (igual(ring.at(-1), sg.at(-1)))
          ring = ring.concat(sg.slice(0, -1).reverse())
        else continue
        segs.splice(i, 1)
        cambio = true
        break
      }
    }
    if (igual(ring[0], ring.at(-1)) && ring.length > 3) anillos.push(ring)
  }
  return anillos
}
const redondea = (ring) => ring.map(([x, y]) => [r(x, 4), r(y, 4)])
const simplificar = (ring, tol) => {
  const l = turf.simplify(turf.lineString(ring), {
    tolerance: tol,
    highQuality: true,
  }).geometry.coordinates
  return l.length >= 4 ? l : ring
}

const rels = (
  await overpass(
    `[out:json][timeout:180];rel["boundary"="administrative"]["admin_level"="8"](-12.55,-77.2,-11.7,-76.6);out geom;`,
  )
).elements.filter(
  (e) => e.tags.name !== "Santa Rosa de Quives" && !OTROS.has(e.tags.name),
)
const dists = rels.map((e) => {
  const outer = unir(
    e.members.filter(
      (m) => m.type === "way" && m.role === "outer" && m.geometry,
    ),
  )
  const inner = unir(
    e.members.filter(
      (m) => m.type === "way" && m.role === "inner" && m.geometry,
    ),
  )
  return {
    n: e.tags.name.replace("Carmen de La Legua-Reynoso", "Carmen de la Legua"),
    prov: CALLAO.has(e.tags.name) ? "Callao" : "Lima",
    outer,
    inner,
  }
})
console.log("distritos", dists.length)

const TOL = 0.0003
const distritos = dists.map((d) => ({
  n: d.n,
  prov: d.prov,
  rings: [...d.outer, ...d.inner].map((x) => redondea(simplificar(x, TOL))),
}))
const union = (ds) => {
  const polys = ds.flatMap((d) => d.outer.map((o) => turf.polygon([o])))
  return polys.length > 1 ? turf.union(turf.featureCollection(polys)) : polys[0]
}
const anillosDe = (f) =>
  (f.geometry.type === "Polygon"
    ? [f.geometry.coordinates]
    : f.geometry.coordinates
  ).flatMap((p) => p)
const limite = anillosDe(union(dists)).map((x) =>
  redondea(simplificar(x, 0.0006)),
)
const callao = anillosDe(union(dists.filter((d) => d.prov === "Callao"))).map(
  (x) => redondea(simplificar(x, 0.0006)),
)
console.log(
  "vértices distritos:",
  distritos.reduce((a, d) => a + d.rings.reduce((b, x) => b + x.length, 0), 0),
  "límite:",
  limite.reduce((a, x) => a + x.length, 0),
)

// ---------- Línea 1 ----------
const BBOX = "-12.3,-77.2,-11.8,-76.8"
const est = (
  await overpass(
    `[out:json][timeout:90];node["station"="subway"](${BBOX});out body;`,
  )
).elements.filter((e) => /l[ií]nea 1/i.test(e.tags.network || ""))
const vias = (
  await overpass(
    `[out:json][timeout:90];way["railway"~"^(subway|rail)$"](${BBOX});out geom tags;`,
  )
).elements

const principal = vias.filter(
  (w) =>
    w.tags.railway === "subway" &&
    !/L[ií]nea 2/i.test(w.tags.name || "") &&
    !["yard", "siding"].includes(w.tags.service),
)
const k = (p) => p.lon.toFixed(5) + "," + p.lat.toFixed(5)
const dist = (a, b) =>
  Math.hypot((a.lon - b.lon) * 108900, (a.lat - b.lat) * 110574)
const nodos = new Map(),
  ady = new Map()
const arista = (a, b, d) => {
  for (const [x, y] of [
    [a, b],
    [b, a],
  ]) {
    if (!ady.has(x)) ady.set(x, [])
    ady.get(x).push([y, d])
  }
}
for (const w of principal)
  for (let i = 0; i < w.geometry.length; i++) {
    const p = w.geometry[i]
    nodos.set(k(p), p)
    if (i) arista(k(p), k(w.geometry[i - 1]), dist(p, w.geometry[i - 1]))
  }
// Une cabos sueltos cercanos (tramos mal conectados en OSM) con un coste penalizado
const lista = [...nodos.entries()]
for (let i = 0; i < lista.length; i++)
  for (let j = i + 1; j < lista.length; j++) {
    const d = dist(lista[i][1], lista[j][1])
    if (d < 25 && !ady.get(lista[i][0]).some(([n]) => n === lista[j][0]))
      arista(lista[i][0], lista[j][0], d * 3)
  }
const cercano = (s) =>
  lista.reduce(
    (m, [kk, p]) => {
      const d = dist(p, s)
      return d < m.d ? { kk, d } : m
    },
    { d: Infinity },
  )
function dijkstra(a, b) {
  const D = new Map([[a, 0]]),
    prev = new Map(),
    vis = new Set()
  while (true) {
    let u = null,
      du = Infinity
    for (const [n, d] of D)
      if (!vis.has(n) && d < du) {
        u = n
        du = d
      }
    if (u === null) throw new Error("sin ruta")
    if (u === b) break
    vis.add(u)
    for (const [v, w] of ady.get(u) || [])
      if (du + w < (D.get(v) ?? Infinity)) {
        D.set(v, du + w)
        prev.set(v, u)
      }
  }
  const out = []
  for (let n = b; n; n = prev.get(n)) out.unshift(n)
  return out
}
const estaciones = ORDEN.map((nom) => {
  const e = est.find((x) => x.tags.name === nom)
  if (!e) throw new Error("falta " + nom)
  return { name: nom.replace("Estacion ", ""), ...cercano(e) }
})
const ruta = [],
  idx = [0]
for (let i = 1; i < estaciones.length; i++) {
  const seg = dijkstra(estaciones[i - 1].kk, estaciones[i].kk)
  ruta.push(...(i > 1 ? seg.slice(1) : seg))
  idx.push(ruta.length - 1)
}
if (!idx[0] && ruta.length) idx[0] = 0
const camino = ruta.map((kk) => nodos.get(kk))
const largo = camino.reduce(
  (s, p, i) => s + (i ? dist(p, camino[i - 1]) : 0),
  0,
)

const lineas = (fs) =>
  fs.map((w) => w.geometry.map((p) => [r(p.lon), r(p.lat)]))
const data1 = {
  estaciones: estaciones.map((e, i) => ({
    n: e.name,
    lon: r(nodos.get(e.kk).lon),
    lat: r(nodos.get(e.kk).lat),
    i: idx[i],
  })),
  camino: camino.map((p) => [r(p.lon), r(p.lat)]),
  via: lineas(principal),
  carga: lineas(
    vias.filter((w) => w.tags.railway === "rail" && w.tags.usage === "main"),
  ),
}
console.log(
  "estaciones",
  data1.estaciones.length,
  "puntos",
  camino.length,
  "largo km",
  (largo / 1000).toFixed(1),
)
for (let i = 1; i < estaciones.length; i++) {
  let L = 0
  for (let j = idx[i - 1] + 1; j <= idx[i]; j++)
    L += dist(camino[j], camino[j - 1])
  const o = est.find((x) => x.tags.name === ORDEN[i - 1]),
    t = est.find((x) => x.tags.name === ORDEN[i])
  const recta = dist({ lon: o.lon, lat: o.lat }, { lon: t.lon, lat: t.lat })
  if (L > recta * 1.6)
    console.log(
      "  ⚠ tramo largo:",
      ORDEN[i - 1],
      "→",
      ORDEN[i],
      (L / 1000).toFixed(2),
      "km vs",
      (recta / 1000).toFixed(2),
    )
}

await writeFile(
  "src/data/lima.json",
  JSON.stringify({ distritos, limite, callao }),
)
await writeFile("src/data/linea1.json", JSON.stringify(data1))
