import { claseRet } from "@/util"
import { NOMBRE_NORTE, NOMBRE_SUR, type Tren } from "@/sim"
import type { Capas } from "@/types"

export function Estado({
  total,
  conRet,
  mediano,
}: {
  total: number
  conRet: number
  mediano: string
}) {
  return (
    <div className="estado">
      <div>
        <b>{total}</b>en el mapa
      </div>
      <div className="g">
        <b>{conRet}</b>con retraso
      </div>
      <div>
        <b>{mediano}</b>retraso mediano
      </div>
    </div>
  )
}

export function Leyenda({ capas }: { capas: Capas }) {
  return (
    <div className="leyenda">
      <span>
        <s className="ok" />
        En hora o menos de 5 min
      </span>
      <span>
        <s className="leve" />5 a 14 min
      </span>
      <span>
        <s className="grave" />
        15 min o más
      </span>
      {capas.limite && (
        <span>
          <s className="l-lima" />
          Límite de Lima
        </span>
      )}
      {capas.limite && (
        <span>
          <s className="l-callao" />
          Límite del Callao
        </span>
      )}
    </div>
  )
}

export function Ficha({
  tren,
  onCerrar,
}: {
  tren?: Tren
  onCerrar: () => void
}) {
  if (!tren) return null
  const min = Math.round(tren.enSeg / 60)
  return (
    <div className="ficha" onClick={(e) => e.stopPropagation()}>
      <button aria-label="Cerrar" onClick={onCerrar}>
        ×
      </button>
      <h3>{tren.id}</h3>
      <p>
        Sentido: <b>hacia {tren.dir ? NOMBRE_SUR : NOMBRE_NORTE}</b>
      </p>
      <p>
        Próxima estación: <b>{tren.prox}</b>
        {min ? ` (~${min} min)` : ""}
      </p>
      <p>
        Estado:{" "}
        <b className={"ret " + claseRet(tren.ret)}>
          {tren.ret < 1 ? "En hora" : `+${tren.ret} min de retraso`}
        </b>
      </p>
    </div>
  )
}
