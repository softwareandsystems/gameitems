import { useState } from 'react'
import { Cargando, ErrorCarga, RequiereWallet } from '../components/Estado'
import { Modal } from '../components/Modal'
import { Icono } from '../components/Objeto'
import { NIVEL_MAXIMO, RAREZAS, urlTx } from '../lib/format'
import { objetosDe } from '../lib/items'
import { servidor, type Mision } from '../lib/servidor'
import { useTx } from '../lib/tx'
import { useCarga } from '../lib/useCarga'
import { useWallet } from '../lib/wallet'

/** Posiciones (en %) de las 6 misiones de cada región: un sendero que serpentea. */
const POS: [number, number][] = [
  [13, 68],
  [28, 28],
  [43, 66],
  [58, 28],
  [73, 66],
  [87, 28],
]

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
  const [idAbierta, setAbierta] = useState<number | null>(null)

  if (cargando && !datos) return <Cargando texto="Conectando con el servidor…" />
  if (error) return <ErrorCarga mensaje={error} alReintentar={recargar} />
  if (!datos) return null
  const { catalogo, estado, objetos, solicitudes } = datos
  const subibles = objetos.filter((o) => o.nivel < NIVEL_MAXIMO)
  const hechasIds = estado.completadas
  const hechas = catalogo.misiones.filter((m) => hechasIds.includes(m.id)).length
  const siguiente = catalogo.misiones.find((m) => !hechasIds.includes(m.id) && (!m.requiere || hechasIds.includes(m.requiere)))
  const regiones = catalogo.misiones.reduce<{ nombre: string; misiones: Mision[] }[]>((lista, m) => {
    const r = lista.find((x) => x.nombre === m.region)
    if (r) r.misiones.push(m)
    else lista.push({ nombre: m.region, misiones: [m] })
    return lista
  }, [])
  const abierta = catalogo.misiones.find((m) => m.id === idAbierta) ?? null
  const previaAbierta = abierta?.requiere ? catalogo.misiones.find((m) => m.id === abierta.requiere) : undefined
  const estadoAbierta = !abierta ? null : hechasIds.includes(abierta.id) ? 'hecha' : !abierta.requiere || hechasIds.includes(abierta.requiere) ? 'libre' : 'bloqueada'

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
      setAbierta(null)
      setTokenMision('')
      aviso('ok', m.tipo === 'objeto' ? r.mensaje.replace('Mision', 'Misión') : `Misión completada. Nivel ${r.nivelNuevo}.`, r.txHash ?? r.entrega?.txHash)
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

      <div className="progreso-mapa">
        <div>
          <h2>Mapa de misiones</h2>
          <p className="tenue">
            {hechas} de {catalogo.misiones.length} completadas · se desbloquean en orden y cada una paga más que la anterior
          </p>
        </div>
        {siguiente ? (
          <button className="btn" onClick={() => setAbierta(siguiente.id)}>
            Siguiente: {siguiente.nombre}
          </button>
        ) : (
          <span className="estado-ok">¡Completaste todo el mapa!</span>
        )}
      </div>
      <div className="barra-progreso" aria-hidden="true">
        <i style={{ width: `${(hechas / catalogo.misiones.length) * 100}%` }} />
      </div>

      {regiones.map((r, ri) => {
        const hechasRegion = r.misiones.filter((m) => estado.completadas.includes(m.id)).length
        return (
          <section className="region" key={r.nombre}>
            <header className="region-cabecera">
              <h3>
                {ri + 1}. {r.nombre}
              </h3>
              <span className="tenue">
                {hechasRegion}/{r.misiones.length}
              </span>
            </header>
            <div className="region-mapa">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <polyline points={r.misiones.map((_, i) => `${POS[i % POS.length][0]},${POS[i % POS.length][1]}`).join(' ')} />
              </svg>
              {r.misiones.map((m, i) => {
                const hecha = estado.completadas.includes(m.id)
                const libre = !hecha && (!m.requiere || estado.completadas.includes(m.requiere))
                const [x, y] = POS[i % POS.length]
                return (
                  <button
                    key={m.id}
                    className={`nodo ${hecha ? 'nodo-hecho' : libre ? 'nodo-libre' : 'nodo-bloq'}${m.tipo === 'nivel' ? ' nodo-nivel' : ''}`}
                    style={{ left: `${x}%`, top: `${y}%` }}
                    onClick={() => setAbierta(m.id)}
                    title={m.nombre}
                  >
                    <span className="nodo-disco">{hecha ? '✓' : m.id}</span>
                    <span className="nodo-nombre">{m.nombre}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}

      {abierta && (
        <Modal titulo={abierta.nombre} alCerrar={() => setAbierta(null)}>
          <p className="tenue">{abierta.region}</p>
          <p>{abierta.descripcion}</p>
          <div className="mision-premio">
            <Icono nombre={abierta.tipo === 'objeto' ? (abierta.objeto ?? '') : 'piedra'} rareza={abierta.tipo === 'objeto' ? (abierta.rareza ?? 0) : 2} tam={52} />
            {abierta.tipo === 'objeto' ? (
              <p>
                <strong>{abierta.objeto}</strong>
                <span className="tenue">Rareza al azar · nivel desde {abierta.nivelInicial}</span>
              </p>
            ) : (
              <p>
                <strong>+{abierta.nivelesQueSube} niveles</strong>
                <span className="tenue">a un objeto tuyo</span>
              </p>
            )}
          </div>
          <p className="moneda moneda-premio">
            <i className="oro" /> +{abierta.monedas} <small>monedas</small>
          </p>
          {abierta.tipo === 'nivel' && estadoAbierta === 'libre' && <p>{selector(tokenMision, setTokenMision)}</p>}
          {estadoAbierta === 'hecha' && <p className="estado-ok">Misión completada.</p>}
          {estadoAbierta === 'bloqueada' && <p className="error-campo">Primero completa «{previaAbierta?.nombre}».</p>}
          {abierta.tipo === 'nivel' && estadoAbierta === 'libre' && subibles.length === 0 && <p className="error-campo">Necesitas un objeto que pueda subir de nivel.</p>}
          <div className="modal-pie">
            <button className="btn btn-sec" onClick={() => setAbierta(null)}>
              Cerrar
            </button>
            <button className="btn" disabled={estadoAbierta !== 'libre' || ocupado || (abierta.tipo === 'nivel' && !tokenMision)} onClick={() => completar(abierta)}>
              Completar misión
            </button>
          </div>
        </Modal>
      )}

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
          <h2>Objetos recibidos</h2>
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
                      Recibido #{s.tokenId}{' '}
                      {s.txHash && (
                        <a href={urlTx(s.txHash)} target="_blank" rel="noreferrer">
                          tx
                        </a>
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
