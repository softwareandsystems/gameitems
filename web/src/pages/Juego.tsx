import { useState } from 'react'
import { Cargando, ErrorCarga, RequiereWallet } from '../components/Estado'
import { Icono } from '../components/Objeto'
import { NIVEL_MAXIMO, RAREZAS, urlTx } from '../lib/format'
import { objetosDe } from '../lib/items'
import { servidor, type Mision } from '../lib/servidor'
import { useTx } from '../lib/tx'
import { useCarga } from '../lib/useCarga'
import { useWallet } from '../lib/wallet'

export default function Juego() {
  return <RequiereWallet>{(cuenta) => <PanelJuego cuenta={cuenta} />}</RequiereWallet>
}

function PanelJuego({ cuenta }: { cuenta: string }) {
  const { datos, cargando, error, recargar } = useCarga(async () => {
    const [catalogo, estado, solicitudes, objetos] = await Promise.all([servidor.misiones(), servidor.jugador(cuenta), servidor.solicitudes(), objetosDe(cuenta)])
    return { catalogo, estado, objetos, solicitudes: solicitudes.solicitudes.filter((s) => s.jugador.toLowerCase() === cuenta.toLowerCase()) }
  }, [cuenta])
  const { ocupado, envolver, aviso } = useTx()
  const { obtenerFirmante } = useWallet()
  const [tokenMision, setTokenMision] = useState('')
  const [tokenPiedra, setTokenPiedra] = useState('')

  if (cargando && !datos) return <Cargando texto="Conectando con el servidor…" />
  if (error) return <ErrorCarga mensaje={error} alReintentar={recargar} />
  if (!datos) return null
  const { catalogo, estado, objetos, solicitudes } = datos
  const subibles = objetos.filter((o) => o.nivel < NIVEL_MAXIMO)

  /** El servidor comprueba la firma y que el firmante sea el dueño en la cadena. */
  async function firmar(accion: string, tokenId: string) {
    const firmante = await obtenerFirmante()
    const mensaje = `GameItems|${accion}|${tokenId}|${Date.now()}`
    return { mensaje, firma: await firmante.signMessage(mensaje) }
  }

  async function completar(m: Mision) {
    const r = await envolver(m.nombre, async () => {
      if (m.tipo === 'objeto') return servidor.completarMision({ jugador: cuenta, misionId: m.id })
      if (!tokenMision) throw new Error('Elige un objeto.')
      return servidor.completarMision({ jugador: cuenta, misionId: m.id, tokenId: tokenMision, ...(await firmar('mision', tokenMision)) })
    })
    if (r) {
      aviso('ok', m.tipo === 'objeto' ? 'Misión completada. Falta la aprobación del administrador.' : `Misión completada. Nivel ${r.nivelNuevo}.`, r.txHash)
      recargar()
    }
  }

  async function comprarPiedra() {
    if (await envolver('Comprar piedra', () => servidor.comprarPiedra(cuenta))) {
      aviso('ok', 'Piedra comprada.')
      recargar()
    }
  }

  async function usarPiedra() {
    if (!tokenPiedra) return
    const r = await envolver('Usar piedra', async () => servidor.usarPiedra({ jugador: cuenta, tokenId: tokenPiedra, ...(await firmar('piedra', tokenPiedra)) }))
    if (r) {
      aviso('ok', `Nivel ${r.nivelAnterior} → ${r.nivelNuevo}.`, r.txHash)
      recargar()
    }
  }

  const selector = (valor: string, cambiar: (v: string) => void) => (
    <select className="select-s" value={valor} onChange={(e) => cambiar(e.target.value)}>
      <option value="">Elegir objeto…</option>
      {subibles.map((o) => (
        <option key={o.id.toString()} value={o.id.toString()}>
          #{o.id.toString()} {o.nombre} (nv. {o.nivel})
        </option>
      ))}
    </select>
  )

  return (
    <>
      <div className="monedero">
        <span className="moneda">
          <i className="oro" /> {estado.monedas} <small>monedas</small>
        </span>
        <span className="moneda">
          <i className="piedra" /> {estado.piedras} <small>piedras moradas</small>
        </span>
      </div>

      <h2>Tablón de misiones</h2>
      <div className="misiones">
        {catalogo.misiones.map((m) => (
          <article className="mision" key={m.id}>
            <h3>{m.nombre}</h3>
            <div className="mision-premio">
              <Icono nombre={m.tipo === 'objeto' ? (m.objeto ?? '') : 'piedra'} rareza={m.tipo === 'objeto' ? (m.rareza ?? 0) : 2} tam={52} />
              {m.tipo === 'objeto' ? (
                <p>
                  <strong>{m.objeto}</strong>
                  <span className={`rareza r${m.rareza ?? 0}`}>
                    {RAREZAS[m.rareza ?? 0]} · nivel {m.nivelInicial}
                  </span>
                </p>
              ) : (
                <p>
                  <strong>+{m.nivelesQueSube} niveles</strong>
                  {selector(tokenMision, setTokenMision)}
                </p>
              )}
            </div>
            <button className="btn" disabled={ocupado || (m.tipo === 'nivel' && !tokenMision)} onClick={() => completar(m)}>
              Completar misión
            </button>
          </article>
        ))}
      </div>

      <h2>Mercader</h2>
      <div className="misiones">
        <article className="mision">
          <h3>Piedra morada</h3>
          <div className="mision-premio">
            <Icono nombre="piedra" rareza={2} tam={52} />
            <p>
              <strong>+{catalogo.nivelesPorPiedra} niveles</strong>
              <span className="tenue">{catalogo.precioPiedra} monedas</span>
            </p>
          </div>
          <button className="btn" disabled={ocupado || estado.monedas < catalogo.precioPiedra} onClick={comprarPiedra}>
            Comprar
          </button>
        </article>
        <article className="mision">
          <h3>Usar una piedra</h3>
          <div className="mision-premio">
            <Icono nombre="piedra" rareza={2} tam={52} />
            <p>{selector(tokenPiedra, setTokenPiedra)}</p>
          </div>
          <button className="btn" disabled={ocupado || estado.piedras < 1 || !tokenPiedra} onClick={usarPiedra}>
            Usar piedra
          </button>
        </article>
      </div>

      {solicitudes.length > 0 && (
        <>
          <h2>Recompensas en camino</h2>
          <div className="tabla-marco">
            <table className="tabla">
              <tbody>
                {solicitudes.map((s) => (
                  <tr key={s.id}>
                    <td>{s.nombre}</td>
                    <td className="tenue">
                      nivel {s.nivelInicial} · {RAREZAS[s.rareza]}
                    </td>
                    <td>
                      {s.estado === 'pendiente' ? (
                        <span className="estado-pend">Esperando al maestro</span>
                      ) : (
                        <>
                          Entregado #{s.tokenId}{' '}
                          {s.txHash && (
                            <a href={urlTx(s.txHash)} target="_blank" rel="noreferrer">
                              tx
                            </a>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
