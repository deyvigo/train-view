import { memo } from "react"
import type { Capas } from "@/types"
import { distritos, limiteLima, limiteCallao, via, carga } from "@/geo"

// Capas que no cambian al mover el mapa: se dibujan una sola vez
export default memo(function CapasFijas({ capas }: { capas: Capas }) {
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      {capas.distritos &&
        distritos.map((d) => (
          <path
            key={d.n}
            d={d.d}
            fillRule="evenodd"
            className={d.prov === "Callao" ? "dist callao" : "dist"}
            vectorEffect="non-scaling-stroke"
          >
            <title>{d.n}</title>
          </path>
        ))}
      {capas.limite && (
        <>
          <path
            d={limiteCallao}
            className="lim-callao"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={limiteLima}
            className="lim-lima"
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
      {capas.carga && (
        <path d={carga} className="carga" vectorEffect="non-scaling-stroke" />
      )}
      <path d={via} className="via" vectorEffect="non-scaling-stroke" />
    </g>
  )
})
