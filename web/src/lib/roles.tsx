import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { hay } from '../config'
import { itemsLectura } from './contracts'
import { mismaDireccion } from './format'
import { useWallet } from './wallet'

/** Con qué modo se entró: son dos accesos separados. */
export type Vista = 'jugador' | 'admin'

interface Roles {
  /** La cuenta es el administrador (owner) del contrato; no importa quién lo desplegó. */
  esAdmin: boolean
  /** La cuenta está autorizada como cuenta de juego (en el prototipo es el contrato Misiones). */
  esJuego: boolean
  /** Ya se leyeron los permisos de la cuenta conectada. */
  cargado: boolean
  /** Modo elegido al entrar; null si todavía no entró. */
  modo: Vista | null
  /** Vista que se muestra: la de administrador solo si entró como tal y el contrato lo confirma. */
  vista: Vista
  elegirModo: (m: Vista | null) => void
}

const CLAVE = 'gameitems.modo'
const Contexto = createContext<Roles | null>(null)

/**
 * Los permisos se leen del contrato (owner y cuentasJuego) para la cuenta conectada.
 * Se entra como jugador o como administrador; el contrato es quien manda: aunque alguien
 * elija «administrador», sin ser el owner no ve nada de esa área ni puede firmar nada.
 */
export function RolesProvider({ children }: { children: ReactNode }) {
  const { cuenta } = useWallet()
  const [roles, setRoles] = useState({ esAdmin: false, esJuego: false, cargado: false })
  const [modo, setModo] = useState<Vista | null>(() => (localStorage.getItem(CLAVE) as Vista | null) ?? null)

  useEffect(() => {
    if (!cuenta || !hay.items) {
      setRoles({ esAdmin: false, esJuego: false, cargado: false })
      return
    }
    let vigente = true
    setRoles((r) => ({ ...r, cargado: false }))
    Promise.all([itemsLectura.owner() as Promise<string>, itemsLectura.cuentasJuego(cuenta) as Promise<boolean>])
      .then(([admin, esJuego]) => vigente && setRoles({ esAdmin: mismaDireccion(admin, cuenta), esJuego, cargado: true }))
      .catch(() => vigente && setRoles({ esAdmin: false, esJuego: false, cargado: true }))
    return () => {
      vigente = false
    }
  }, [cuenta])

  const elegirModo = useCallback((m: Vista | null) => {
    if (m) localStorage.setItem(CLAVE, m)
    else localStorage.removeItem(CLAVE)
    setModo(m)
  }, [])

  // Si en MetaMask se cambia a otra cuenta con la web abierta, se vuelve a pedir el acceso:
  // así nadie queda dentro de la sesión (jugador o administrador) de la cuenta anterior.
  const anterior = useRef<string | null>(null)
  useEffect(() => {
    if (anterior.current && cuenta && !mismaDireccion(anterior.current, cuenta)) elegirModo(null)
    anterior.current = cuenta
  }, [cuenta, elegirModo])

  const vista: Vista = modo === 'admin' && roles.esAdmin ? 'admin' : 'jugador'
  const valor = useMemo<Roles>(() => ({ ...roles, modo, vista, elegirModo }), [roles, modo, vista, elegirModo])
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useRoles(): Roles {
  const c = useContext(Contexto)
  if (!c) throw new Error('useRoles debe usarse dentro de RolesProvider')
  return c
}
