import { useEffect, useState } from "react"

// Reloj que se actualiza cada segundo (epoch en segundos)
export function useAhora(ms = 1000): number {
  const [t, setT] = useState(() => Date.now() / 1000)
  useEffect(() => {
    const i = setInterval(() => setT(Date.now() / 1000), ms)
    return () => clearInterval(i)
  }, [ms])
  return t
}
