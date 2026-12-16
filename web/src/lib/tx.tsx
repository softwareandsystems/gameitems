import type { ContractTransactionResponse } from 'ethers'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { mensajeError } from './errores'
import { urlTx } from './format'

interface Aviso {
  id: number
  tipo: 'info' | 'ok' | 'error'
  texto: string
  hash?: string
}

interface Tx {
  /** Hay una operación en curso: los botones se deshabilitan para evitar firmas dobles. */
  ocupado: boolean
  /** Ejecuta una transacción mostrando los pasos al usuario. Devuelve el hash, o null si falló o se rechazó. */
  ejecutar: (etiqueta: string, accion: () => Promise<ContractTransactionResponse>) => Promise<string | null>
  /** Para operaciones que no son transacciones (firmar mensajes, llamar al servidor). */
  envolver: <T>(etiqueta: string, accion: () => Promise<T>) => Promise<T | null>
  aviso: (tipo: Aviso['tipo'], texto: string, hash?: string) => void
}

const Contexto = createContext<Tx | null>(null)

export function TxProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const [enCurso, setEnCurso] = useState(0)
  const contador = useRef(0)

  const quitar = useCallback((id: number) => setAvisos((a) => a.filter((x) => x.id !== id)), [])

  const poner = useCallback(
    (tipo: Aviso['tipo'], texto: string, hash?: string, id?: number): number => {
      const nuevoId = id ?? ++contador.current
      setAvisos((a) => {
        const actual: Aviso = { id: nuevoId, tipo, texto, hash }
        return a.some((x) => x.id === nuevoId) ? a.map((x) => (x.id === nuevoId ? actual : x)) : [...a, actual]
      })
      if (tipo === 'ok') setTimeout(() => quitar(nuevoId), 9000)
      return nuevoId
    },
    [quitar],
  )

  const ejecutar = useCallback<Tx['ejecutar']>(
    async (etiqueta, accion) => {
      setEnCurso((n) => n + 1)
      const id = poner('info', `${etiqueta}: firma en MetaMask`)
      try {
        const tx = await accion()
        poner('info', `${etiqueta}: en proceso`, tx.hash, id)
        await tx.wait()
        poner('ok', `${etiqueta}: confirmado`, tx.hash, id)
        return tx.hash
      } catch (e) {
        console.error(e)
        poner('error', `${etiqueta}: ${mensajeError(e)}`, undefined, id)
        return null
      } finally {
        setEnCurso((n) => n - 1)
      }
    },
    [poner],
  )

  const envolver = useCallback<Tx['envolver']>(
    async (etiqueta, accion) => {
      setEnCurso((n) => n + 1)
      const id = poner('info', `${etiqueta}…`)
      try {
        const r = await accion()
        quitar(id)
        return r
      } catch (e) {
        console.error(e)
        poner('error', `${etiqueta}: ${mensajeError(e)}`, undefined, id)
        return null
      } finally {
        setEnCurso((n) => n - 1)
      }
    },
    [poner, quitar],
  )

  const aviso = useCallback<Tx['aviso']>((tipo, texto, hash) => void poner(tipo, texto, hash), [poner])

  const valor = useMemo<Tx>(() => ({ ocupado: enCurso > 0, ejecutar, envolver, aviso }), [enCurso, ejecutar, envolver, aviso])

  return (
    <Contexto.Provider value={valor}>
      {children}
      <div className="avisos" role="status" aria-live="polite">
        {avisos.map((a) => (
          <div key={a.id} className={`aviso aviso-${a.tipo}`}>
            <span>{a.texto}</span>
            {a.hash && (
              <a href={urlTx(a.hash)} target="_blank" rel="noreferrer">
                Etherscan
              </a>
            )}
            {a.tipo !== 'info' && (
              <button className="aviso-cerrar" onClick={() => quitar(a.id)} aria-label="Cerrar aviso">
                ×
              </button>
            )}
          </div>
        ))}
      </div>
    </Contexto.Provider>
  )
}

export function useTx(): Tx {
  const c = useContext(Contexto)
  if (!c) throw new Error('useTx debe usarse dentro de TxProvider')
  return c
}
