import type { ReactNode } from 'react'
import { useWallet } from '../lib/wallet'

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return <p className="estado estado-carga">{texto}</p>
}

export function ErrorCarga({ mensaje, alReintentar }: { mensaje: string; alReintentar?: () => void }) {
  return (
    <div className="estado estado-error">
      <span>{mensaje}</span>
      {alReintentar && (
        <button className="btn btn-chico" onClick={alReintentar}>
          Reintentar
        </button>
      )}
    </div>
  )
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="estado estado-vacio">{children}</p>
}

/** Muestra su contenido solo si hay wallet conectada en Sepolia; si no, explica qué falta. */
export function RequiereWallet({ children }: { children: (cuenta: string) => ReactNode }) {
  const { hayMetaMask, cuenta, redCorrecta, conectar, cambiarASepolia } = useWallet()
  if (!hayMetaMask) {
    return <Vacio>Instala MetaMask para continuar.</Vacio>
  }
  if (!cuenta) {
    return (
      <div className="estado estado-vacio">
        <p>Conecta tu billetera para continuar.</p>
        <button className="btn" onClick={conectar}>
          Conectar
        </button>
      </div>
    )
  }
  if (!redCorrecta) {
    return (
      <div className="estado estado-vacio">
        <p>MetaMask no está en Sepolia.</p>
        <button className="btn" onClick={cambiarASepolia}>
          Cambiar a Sepolia
        </button>
      </div>
    )
  }
  return <>{children(cuenta)}</>
}
