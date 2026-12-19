import { Interface, type ContractTransactionResponse } from 'ethers'
import { useEffect, useState } from 'react'
import { Cargando, ErrorCarga, RequiereWallet } from '../components/Estado'
import { Modal } from '../components/Modal'
import { Icono } from '../components/Objeto'
import { CONFIG, hay } from '../config'
import { MISIONES_ABI } from '../abi'
import { ITEMS_ABI } from '../abi'
import { lectura, misionesCon, misionesLectura } from '../lib/contracts'
import { NIVEL_MAXIMO, RAREZAS } from '../lib/format'
import { objetosDe } from '../lib/items'
import { MISIONES_DATOS, REGIONES, type DatosMision } from '../lib/misiones'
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

const interfazMisiones = new Interface(MISIONES_ABI)
const interfazItems = new Interface(ITEMS_ABI)

interface EstadoMision {
  completada: boolean
  /** Momento (segundos de la cadena) en que el jugador la inició; 0 si no la ha iniciado. */
  inicio: number
  /** Segundos de espera que fija el contrato. */
  duracion: number
}

export default function Juego() {
  return <RequiereWallet>{(cuenta) => (hay.misiones ? <PanelJuego cuenta={cuenta} /> : <p className="error-campo">Falta configurar la dirección del contrato Misiones (VITE_MISIONES_ADDRESS).</p>)}</RequiereWallet>
}

/** Lo que pasó al reclamar: se lee de los eventos de la propia transacción. */
function resumenReclamo(mision: DatosMision, logs: readonly { topics: readonly string[]; data: string }[]): string {
  let rareza = 0
  let nivel = 0
  let tokenId = ''
  for (const log of logs) {
    try {
      const p = interfazMisiones.parseLog({ topics: [...log.topics], data: log.data })
      if (p?.name === 'MisionReclamada') {
        rareza = Number(p.args.rareza)
        nivel = Number(p.args.nivel)
      }
    } catch {
      /* no es un evento de Misiones */
    }
    try {
      const p = interfazItems.parseLog({ topics: [...log.topics], data: log.data })
      if (p?.name === 'ObjetoCreado') tokenId = p.args.tokenId.toString()
    } catch {
      /* no es un evento de GameItems */
    }
  }
  if (mision.objeto) return `¡Misión completada: ${mision.nombre}! Recibiste ${mision.objeto} #${tokenId} · ${RAREZAS[rareza]} · nivel ${nivel}. +${mision.monedas} monedas.`
  return `¡Misión completada: ${mision.nombre}! Tu objeto subió al nivel ${nivel}. +${mision.monedas} monedas.`
}

function PanelJuego({ cuenta }: { cuenta: string }) {
  const { datos, cargando, error, recargar } = useCarga(async () => {
    const [total, monedas, piedras, precio, porPiedra, objetos, bloque] = await Promise.all([
      misionesLectura.totalMisiones() as Promise<bigint>,
      misionesLectura.monedas(cuenta) as Promise<bigint>,
      misionesLectura.piedras(cuenta) as Promise<bigint>,
      misionesLectura.precioPiedra() as Promise<bigint>,
      misionesLectura.nivelesPorPiedra() as Promise<bigint>,
      objetosDe(cuenta),
      lectura.getBlock('latest'),
    ])
    const cantidad = Math.min(Number(total), MISIONES_DATOS.length)
    const ids = Array.from({ length: cantidad }, (_, i) => i + 1)
    const estados = await Promise.all(
      ids.map(async (id): Promise<EstadoMision> => {
        const [completada, inicio, m] = await Promise.all([misionesLectura.completada(cuenta, id), misionesLectura.inicio(cuenta, id), misionesLectura.misiones(id)])
        return { completada: completada as boolean, inicio: Number(inicio), duracion: Number(m.duracion) }
      }),
    )
    // diferencia entre el reloj de la cadena y el de este equipo, para la cuenta regresiva
    const desfase = (bloque?.timestamp ?? Math.floor(Date.now() / 1000)) - Math.floor(Date.now() / 1000)
    return { cantidad, estados, monedas: Number(monedas), piedras: Number(piedras), precio: Number(precio), porPiedra: Number(porPiedra), objetos, desfase }
  }, [cuenta])
  const { ocupado, ejecutar, aviso } = useTx()
  const { obtenerFirmante } = useWallet()
  const [tokenMision, setTokenMision] = useState('')
  const [tokenPiedra, setTokenPiedra] = useState('')
  const [idAbierta, setAbierta] = useState<number | null>(null)
  const [ahora, setAhora] = useState(() => Math.floor(Date.now() / 1000))

  useEffect(() => {
    const t = setInterval(() => setAhora(Math.floor(Date.now() / 1000)), 1000)
    return () => clearInterval(t)
  }, [])

  if (cargando && !datos) return <Cargando texto="Leyendo el contrato Misiones…" />
  if (error) return <ErrorCarga mensaje={error} alReintentar={recargar} />
  if (!datos) return null
  const { cantidad, estados, objetos, desfase } = datos
  const monedas = datos.monedas
  const piedras = datos.piedras
  if (cantidad === 0) return <p className="vacio">El administrador todavía no ha cargado las misiones en el contrato.</p>

  const misiones = MISIONES_DATOS.slice(0, cantidad)
  const estadoDe = (id: number) => estados[id - 1]
  const horaCadena = ahora + desfase
  const subibles = objetos.filter((o) => o.nivel < NIVEL_MAXIMO)
  const hechas = estados.filter((e) => e.completada).length
  const esLibre = (id: number) => !estadoDe(id).completada && (id === 1 || estadoDe(id - 1).completada)
  const siguiente = misiones.find((m) => esLibre(m.id))
  const regiones = REGIONES.map((nombre, i) => ({ nombre, misiones: misiones.filter((m) => m.region === i) })).filter((r) => r.misiones.length > 0)
  const abierta = misiones.find((m) => m.id === idAbierta) ?? null
  const previaAbierta = abierta ? misiones.find((m) => m.id === abierta.id - 1) : undefined
  const eAbierta = abierta ? estadoDe(abierta.id) : null
  const situacion = !abierta || !eAbierta ? null : eAbierta.completada ? 'hecha' : !esLibre(abierta.id) ? 'bloqueada' : eAbierta.inicio === 0 ? 'libre' : 'en-curso'
  const faltan = eAbierta && eAbierta.inicio > 0 ? Math.max(0, eAbierta.inicio + eAbierta.duracion - horaCadena) : 0

  async function enviar<T extends ContractTransactionResponse>(etiqueta: string, accion: () => Promise<T>) {
    const caja: { tx?: T } = {}
    const hash = await ejecutar(etiqueta, async () => {
      caja.tx = await accion()
      return caja.tx
    })
    return hash && caja.tx ? await caja.tx.wait() : null
  }

  async function iniciar(m: DatosMision) {
    const firmante = await obtenerFirmante()
    if (await enviar(`Iniciar ${m.nombre}`, () => misionesCon(firmante).iniciarMision(m.id))) {
      aviso('ok', `${m.nombre} en marcha: vuelve en ${estadoDe(m.id).duracion} s a reclamar el premio.`)
      recargar()
    }
  }

  async function reclamar(m: DatosMision) {
    if (!m.objeto && !tokenMision) return
    const firmante = await obtenerFirmante()
    const recibo = await enviar(`Reclamar ${m.nombre}`, () => misionesCon(firmante).reclamarMision(m.id, m.objeto ? 0 : tokenMision))
    if (recibo) {
      setAbierta(null)
      setTokenMision('')
      aviso('ok', resumenReclamo(m, recibo.logs), recibo.hash)
      recargar()
    }
  }

  async function comprarPiedra() {
    const firmante = await obtenerFirmante()
    if (await enviar('Comprar piedra', () => misionesCon(firmante).comprarPiedra())) {
      aviso('ok', 'Piedra comprada.')
      recargar()
    }
  }

  async function usarPiedra() {
    if (!tokenPiedra) return
    const firmante = await obtenerFirmante()
    const recibo = await enviar('Usar piedra', () => misionesCon(firmante).usarPiedra(tokenPiedra))
    if (recibo) {
      setTokenPiedra('')
      aviso('ok', `La piedra subió tu objeto #${tokenPiedra}.`, recibo.hash)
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
          <i className="oro" /> {monedas} <small>monedas</small>
        </span>
        <span className="moneda">
          <i className="piedra" /> {piedras} <small>piedras moradas</small>
        </span>
      </div>

      <div className="progreso-mapa">
        <div>
          <h2>Mapa de misiones</h2>
          <p className="tenue">
            {hechas} de {misiones.length} completadas · se desbloquean en orden y cada una paga más que la anterior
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
        <i style={{ width: `${(hechas / misiones.length) * 100}%` }} />
      </div>

      {regiones.map((r, ri) => {
        const hechasRegion = r.misiones.filter((m) => estadoDe(m.id).completada).length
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
                const e = estadoDe(m.id)
                const libre = esLibre(m.id)
                const [x, y] = POS[i % POS.length]
                return (
                  <button
                    key={m.id}
                    className={`nodo ${e.completada ? 'nodo-hecho' : libre ? 'nodo-libre' : 'nodo-bloq'}${m.objeto ? '' : ' nodo-nivel'}`}
                    style={{ left: `${x}%`, top: `${y}%` }}
                    onClick={() => setAbierta(m.id)}
                    title={m.nombre}
                  >
                    <span className="nodo-disco">{e.completada ? '✓' : m.id}</span>
                    <span className="nodo-nombre">{m.nombre}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}

      {abierta && eAbierta && (
        <Modal titulo={abierta.nombre} alCerrar={() => setAbierta(null)}>
          <p className="tenue">{REGIONES[abierta.region]}</p>
          <p>{abierta.descripcion}</p>
          <div className="mision-premio">
            <Icono nombre={abierta.objeto ?? 'piedra'} rareza={abierta.objeto ? abierta.rarezaMinima : 2} tam={52} />
            {abierta.objeto ? (
              <p>
                <strong>{abierta.objeto}</strong>
                <span className="tenue">Rareza al azar · nivel desde {abierta.numero}</span>
              </p>
            ) : (
              <p>
                <strong>+{abierta.numero} niveles</strong>
                <span className="tenue">a un objeto tuyo</span>
              </p>
            )}
          </div>
          <p className="moneda moneda-premio">
            <i className="oro" /> +{abierta.monedas} <small>monedas</small>
          </p>
          <p className="tenue">Tiempo de la misión: {eAbierta.duracion} s</p>
          {!abierta.objeto && (situacion === 'libre' || situacion === 'en-curso') && <p>{selector(tokenMision, setTokenMision)}</p>}
          {situacion === 'hecha' && <p className="estado-ok">Misión completada.</p>}
          {situacion === 'bloqueada' && <p className="error-campo">Primero completa «{previaAbierta?.nombre}».</p>}
          {situacion === 'en-curso' && faltan > 0 && <p className="tenue">En marcha… faltan {faltan} s para reclamar el premio.</p>}
          {situacion === 'en-curso' && faltan === 0 && <p className="estado-ok">¡Terminó! Ya puedes reclamar el premio.</p>}
          {!abierta.objeto && situacion !== 'hecha' && situacion !== 'bloqueada' && subibles.length === 0 && <p className="error-campo">Necesitas un objeto que pueda subir de nivel.</p>}
          <div className="modal-pie">
            <button className="btn btn-sec" onClick={() => setAbierta(null)}>
              Cerrar
            </button>
            {situacion === 'en-curso' ? (
              <button className="btn" disabled={ocupado || faltan > 0 || (!abierta.objeto && !tokenMision)} onClick={() => reclamar(abierta)}>
                {faltan > 0 ? `Reclamar (${faltan} s)` : 'Reclamar premio'}
              </button>
            ) : (
              <button className="btn" disabled={situacion !== 'libre' || ocupado} onClick={() => iniciar(abierta)}>
                Iniciar misión
              </button>
            )}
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
              <strong>+{datos.porPiedra} niveles</strong>
              <span className="tenue">{datos.precio} monedas</span>
            </p>
          </div>
          <button className="btn" disabled={ocupado || monedas < datos.precio} onClick={comprarPiedra}>
            Comprar
          </button>
        </article>
        <article className="mision">
          <h3>Usar una piedra</h3>
          <div className="mision-premio">
            <Icono nombre="piedra" rareza={2} tam={52} />
            <p>{selector(tokenPiedra, setTokenPiedra)}</p>
          </div>
          <button className="btn" disabled={ocupado || piedras < 1 || !tokenPiedra} onClick={usarPiedra}>
            Usar piedra
          </button>
        </article>
      </div>
      <p className="tenue">
        Todo ocurre en el contrato Misiones ({CONFIG.misiones.slice(0, 6)}…{CONFIG.misiones.slice(-4)}): las monedas, las piedras y el sorteo del premio. Cada paso es una transacción tuya.
      </p>
    </>
  )
}
