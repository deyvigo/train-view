import { useMemo, useRef, useState } from "react"
import Mapa from "@/components/Mapa"
import Cabecera from "@/components/Cabecera"
import { Estado, Leyenda, Ficha } from "@/components/Panel"
import { useAhora } from "@/hooks/useAhora"
import { useVista } from "@/hooks/useVista"
import { horaLima, trenes as simular } from "@/sim"
import type { Capas, Filtro } from "@/types"

const forzar = /[?&]demo/.test(location.search)

export default function App() {
  const ref = useRef<SVGSVGElement>(null)
  const v = { ...useVista(ref), ref }
  const ahora = useAhora()
  const [filtro, setFiltro] = useState<Filtro>({ 0: true, 1: true })
  const [capas, setCapas] = useState<Capas>({
    distritos: true,
    limite: true,
    carga: false,
  })
  const [sel, setSel] = useState<string | null>(null)

  const hora = useMemo(() => horaLima(new Date(ahora * 1000)), [ahora])
  const activo = hora.enServicio || forzar
  const todos = useMemo(() => (activo ? simular(ahora) : []), [activo, ahora])
  const n = {
    0: todos.filter((t) => t.dir === 0).length,
    1: todos.filter((t) => t.dir === 1).length,
  }
  const vis = todos.filter((t) => filtro[t.dir]).sort((a, b) => a.ret - b.ret)
  const rets = vis.map((t) => t.ret).sort((a, b) => a - b)

  return (
    <main className="mapa">
      <Mapa v={v} trenes={vis} sel={sel} onSel={setSel} capas={capas} />
      <Cabecera
        hora={hora}
        activo={activo}
        forzar={forzar}
        n={n}
        filtro={filtro}
        setFiltro={setFiltro}
        capas={capas}
        setCapas={setCapas}
      />
      <div className="zoom" role="group" aria-label="Zoom del mapa">
        <button aria-label="Acercar" onClick={() => v.zoom(0.6)}>
          +
        </button>
        <button aria-label="Alejar" onClick={() => v.zoom(1 / 0.6)}>
          −
        </button>
        <button
          aria-label="Ver toda la línea"
          title="Ver toda la línea"
          onClick={v.ajustar}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path
              d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            />
          </svg>
        </button>
      </div>
      <Estado
        total={vis.length}
        conRet={vis.filter((t) => t.ret >= 5).length}
        mediano={rets.length ? rets[rets.length >> 1] + " min" : "–"}
      />
      <Leyenda capas={capas} />
      <Ficha
        tren={vis.find((t) => t.id === sel)}
        onCerrar={() => setSel(null)}
      />
      <p className="aviso">
        Datos simulados por horario: no hay API pública de posiciones del Metro
        de Lima. Trazado y límites de OpenStreetMap.
      </p>
    </main>
  )
}
