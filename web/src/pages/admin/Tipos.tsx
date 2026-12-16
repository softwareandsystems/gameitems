import { useState } from 'react'
import { Cargando, ErrorCarga, RequiereWallet } from '../../components/Estado'
import { itemsCon } from '../../lib/contracts'
import { RAREZAS, aId, direccionONull } from '../../lib/format'
import { cargarTipos, type TipoInfo } from '../../lib/items'
import { useRoles } from '../../lib/roles'
import { useTx } from '../../lib/tx'
import { useCarga } from '../../lib/useCarga'
import { useWallet } from '../../lib/wallet'

const TIPOS_DEL_JUEGO = [
  { nombre: 'Espada del Dragón', tope: 100 },
  { nombre: 'Escudo de Hielo', tope: 100 },
  { nombre: 'Armadura Dorada', tope: 100 },
]

const sinTildes = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()

export default function Tipos() {
  return <RequiereWallet>{(cuenta) => <Panel cuenta={cuenta} />}</RequiereWallet>
}

function Panel({ cuenta }: { cuenta: string }) {
  const { esAdmin } = useRoles()
  const { datos, cargando, error, recargar } = useCarga(cargarTipos, [])
  if (cargando && !datos) return <Cargando />
  if (error) return <ErrorCarga mensaje={error} alReintentar={recargar} />
  const tipos = datos ?? []

  return (
    <>
      {!esAdmin && <p className="error-campo">Esta cuenta no es la administradora del contrato.</p>}
      <NuevoTipo tipos={tipos} esAdmin={esAdmin} alTerminar={recargar} />
      <CrearObjeto cuenta={cuenta} tipos={tipos} esAdmin={esAdmin} alTerminar={recargar} />
    </>
  )
}

function NuevoTipo({ tipos, esAdmin, alTerminar }: { tipos: TipoInfo[]; esAdmin: boolean; alTerminar: () => void }) {
  const [nombre, setNombre] = useState('')
  const [tope, setTope] = useState('100')
  const { ocupado, ejecutar } = useTx()
  const { obtenerFirmante } = useWallet()
  const topeN = aId(tope)
  const valido = !!nombre.trim() && !!topeN && topeN > 0n

  async function crear() {
    if (!valido || !topeN) return
    const firmante = await obtenerFirmante()
    if (await ejecutar(`Crear tipo ${nombre.trim()}`, () => itemsCon(firmante).crearTipo(nombre.trim(), topeN))) {
      setNombre('')
      alTerminar()
    }
  }

  async function cargarDelJuego() {
    const firmante = await obtenerFirmante()
    const existentes = new Set(tipos.map((t) => sinTildes(t.nombre)))
    for (const t of TIPOS_DEL_JUEGO) {
      if (existentes.has(sinTildes(t.nombre))) continue
      if (!(await ejecutar(`Crear tipo ${t.nombre}`, () => itemsCon(firmante).crearTipo(t.nombre, t.tope)))) break
    }
    alTerminar()
  }

  return (
    <>
      <div className="barra-herramientas">
        <h2>Tipos de objeto</h2>
        <button className="btn btn-sec" disabled={!esAdmin || ocupado} onClick={cargarDelJuego}>
          Crear los tipos del juego
        </button>
      </div>
      {tipos.length === 0 ? (
        <p className="vacio">Aún no hay tipos. Las misiones necesitan que existan.</p>
      ) : (
        <div className="tabla-marco">
          <table className="tabla">
            <thead>
              <tr>
                <th>ID</th>
                <th>Nombre</th>
                <th>Creados</th>
                <th>Tope</th>
              </tr>
            </thead>
            <tbody>
              {tipos.map((t) => (
                <tr key={t.id.toString()}>
                  <td>{t.id.toString()}</td>
                  <td>{t.nombre}</td>
                  <td>{t.creados.toString()}</td>
                  <td>{t.tope.toString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="formulario">
        <label className="campo">
          Nuevo tipo
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre" />
        </label>
        <label className="campo campo-s">
          Tope
          <input value={tope} onChange={(e) => setTope(e.target.value)} inputMode="numeric" />
        </label>
        <button className="btn" disabled={!esAdmin || ocupado || !valido} onClick={crear}>
          Crear tipo
        </button>
      </div>
    </>
  )
}

function CrearObjeto({ cuenta, tipos, esAdmin, alTerminar }: { cuenta: string; tipos: TipoInfo[]; esAdmin: boolean; alTerminar: () => void }) {
  const [jugador, setJugador] = useState('')
  const [tipoId, setTipoId] = useState('')
  const [nivel, setNivel] = useState('1')
  const [rareza, setRareza] = useState('0')
  const [uri, setUri] = useState('')
  const { ocupado, ejecutar } = useTx()
  const { obtenerFirmante } = useWallet()

  const destino = direccionONull(jugador)
  const nivelN = aId(nivel)
  const valido = !!destino && !!tipoId && !!nivelN && nivelN >= 1n && nivelN <= 50n

  async function crear() {
    if (!destino || !nivelN) return
    const firmante = await obtenerFirmante()
    if (await ejecutar('Crear objeto', () => itemsCon(firmante).crearObjeto(destino, BigInt(tipoId), nivelN, Number(rareza), uri.trim()))) alTerminar()
  }

  return (
    <>
      <h2>Crear objeto sin misión</h2>
      <div className="formulario">
        <label className="campo campo-ancho">
          Jugador
          <input value={jugador} onChange={(e) => setJugador(e.target.value)} placeholder="0x…" spellCheck={false} />
        </label>
        <button className="btn btn-sec" onClick={() => setJugador(cuenta)}>
          Mi cuenta
        </button>
      </div>
      <div className="formulario">
        <label className="campo">
          Tipo
          <select value={tipoId} onChange={(e) => setTipoId(e.target.value)}>
            <option value="">Elegir…</option>
            {tipos.map((t) => (
              <option key={t.id.toString()} value={t.id.toString()}>
                {t.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="campo campo-s">
          Nivel
          <input value={nivel} onChange={(e) => setNivel(e.target.value)} inputMode="numeric" />
        </label>
        <label className="campo">
          Rareza
          <select value={rareza} onChange={(e) => setRareza(e.target.value)}>
            {RAREZAS.map((r, i) => (
              <option key={r} value={i}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label className="campo campo-ancho">
          URI IPFS (opcional)
          <input value={uri} onChange={(e) => setUri(e.target.value)} placeholder="ipfs://…" spellCheck={false} />
        </label>
        <button className="btn" disabled={!esAdmin || !valido || ocupado} onClick={crear}>
          Firmar y crear
        </button>
      </div>
    </>
  )
}
