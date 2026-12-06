import { NOMBRE_NORTE, NOMBRE_SUR, type Dir, type Hora } from "@/sim"
import type { CapaId, Capas, Filtro } from "@/types"

const CAPAS: [CapaId, string][] = [
  ["distritos", "Distritos"],
  ["limite", "Límite de Lima"],
  ["carga", "Otras vías"],
]

const SENTIDOS: [Dir, string][] = [
  [0, "Hacia " + NOMBRE_NORTE],
  [1, "Hacia " + NOMBRE_SUR],
]

interface Props {
  hora: Hora
  activo: boolean
  forzar: boolean
  n: Record<Dir, number>
  filtro: Filtro
  setFiltro: (f: Filtro) => void
  capas: Capas
  setCapas: (c: Capas) => void
}

export default function Cabecera({
  hora,
  activo,
  forzar,
  n,
  filtro,
  setFiltro,
  capas,
  setCapas,
}: Props) {
  return (
    <div className="cabecera">
      <div className="fila1">
        <h1 className="marca">Rieles de Lima (dev)</h1>
        <span className={"vivo" + (activo ? "" : " off")}>
          <i />
          <span>
            {hora.enServicio
              ? `Simulación por horario, ${hora.texto} (Lima)`
              : forzar
                ? `Simulación forzada, ${hora.texto} (Lima)`
                : `Fuera de servicio (${hora.texto}). Abre ?demo para simular`}
          </span>
        </span>
      </div>
      <div className="chips" role="group" aria-label="Sentido de los trenes">
        {SENTIDOS.map(([k, nom]) => (
          <button
            key={k}
            className={filtro[k] ? "" : "apagado"}
            onClick={() => setFiltro({ ...filtro, [k]: !filtro[k] })}
          >
            {nom}
            <b>{n[k]}</b>
          </button>
        ))}
      </div>
      <div className="chips capas" role="group" aria-label="Capas del mapa">
        {CAPAS.map(([k, nom]) => (
          <button
            key={k}
            className={capas[k] ? "" : "apagado"}
            onClick={() => setCapas({ ...capas, [k]: !capas[k] })}
          >
            {nom}
          </button>
        ))}
      </div>
    </div>
  )
}
