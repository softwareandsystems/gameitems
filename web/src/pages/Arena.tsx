import { useState } from 'react'
import { Cargando, ErrorCarga, RequiereWallet } from '../components/Estado'
import { Direccion } from '../components/Direccion'
import { Icono } from '../components/Objeto'
import { hay } from '../config'
import { arenaCon, arenaLectura, buscarEventos, itemsLectura } from '../lib/contracts'
import { aId, mismaDireccion } from '../lib/format'
import { objetosDe } from '../lib/items'
import { useTx } from '../lib/tx'
import { useCarga } from '../lib/useCarga'
import { useWallet } from '../lib/wallet'

export default function Arena() {
  if (!hay.arena) return <p className="vacio">Falta VITE_ARENA_ADDRESS en web/.env.</p>
  return <RequiereWallet>{(cuenta) => <PanelArena cuenta={cuenta} />}</RequiereWallet>
}

function PanelArena({ cuenta }: { cuenta: string }) {
  const { datos, cargando, error, recargar } = useCarga(async () => {
    const [tipoId, nivelMinimo, yaEntro, objetos] = await Promise.all([
      arenaLectura.tipoRequerido() as Promise<bigint>,
      arenaLectura.nivelMinimo() as Promise<bigint>,
      arenaLectura.haIngresado(cuenta) as Promise<boolean>,
      objetosDe(cuenta),
    ])
    const tipo = await itemsLectura.tipo(tipoId).catch(() => null)
    const ingresos = await buscarEventos(arenaLectura, arenaLectura.filters.IngresoArena())
    return { tipoId, nivelMinimo, yaEntro, objetos, nombreTipo: (tipo?.nombre as string | undefined) ?? `tipo ${tipoId}`, ingresos: ingresos.reverse() }
  }, [cuenta])

  const [texto, setTexto] = useState('')
  const id = aId(texto)
  const { datos: veredicto } = useCarga(
    async () => (id === null ? null : ((await arenaLectura.verificar(cuenta, id)) as { ok: boolean; motivo: string })),
    [cuenta, id?.toString() ?? ''],
  )
  const { ocupado, ejecutar } = useTx()
  const { obtenerFirmante } = useWallet()

  if (cargando && !datos) return <Cargando />
  if (error) return <ErrorCarga mensaje={error} alReintentar={recargar} />
  if (!datos) return null

  async function entrar() {
    if (id === null) return
    const firmante = await obtenerFirmante()
    if (await ejecutar('Entrar a Arena', () => arenaCon(firmante).entrar(id))) recargar()
  }

  const candidatos = datos.objetos.filter((o) => o.tipoId === datos.tipoId)

  return (
    <>
      <div className="portal">
        <Icono nombre={datos.nombreTipo} rareza={3} tam={64} />
        <div>
          <p className="tenue">Para cruzar el portal necesitas</p>
          <p className="portal-req">
            {datos.nombreTipo} · nivel {datos.nivelMinimo.toString()}+
          </p>
          {datos.yaEntro && <p className="estado-ok">Ya cruzaste el portal.</p>}
        </div>
      </div>
      <div className="formulario">
        <label className="campo">
          Objeto
          <select value={texto} onChange={(e) => setTexto(e.target.value)}>
            <option value="">Elegir…</option>
            {candidatos.map((o) => (
              <option key={o.id.toString()} value={o.id.toString()}>
                #{o.id.toString()} {o.nombre} (nv. {o.nivel})
              </option>
            ))}
          </select>
        </label>
        <label className="campo campo-s">
          o ID
          <input value={texto} onChange={(e) => setTexto(e.target.value)} inputMode="numeric" />
        </label>
        <button className="btn" disabled={ocupado || id === null || !veredicto?.ok} onClick={entrar}>
          Entrar a la Arena
        </button>
      </div>
      {veredicto && (veredicto.ok ? <p className="estado-ok">Puedes entrar.</p> : <p className="error-campo">{veredicto.motivo}.</p>)}

      <h2>Salón de entrada</h2>
      {datos.ingresos.length === 0 ? (
        <p className="vacio">Nadie ha cruzado todavía.</p>
      ) : (
        <div className="tabla-marco">
          <table className="tabla">
            <thead>
              <tr>
                <th>Jugador</th>
                <th>Objeto</th>
                <th>Nivel</th>
              </tr>
            </thead>
            <tbody>
              {datos.ingresos.slice(0, 15).map((e) => (
                <tr key={`${e.transactionHash}-${e.index}`}>
                  <td>
                    <Direccion valor={e.args.jugador} yo={mismaDireccion(e.args.jugador, cuenta)} />
                  </td>
                  <td>#{e.args.tokenId.toString()}</td>
                  <td>{e.args.nivel.toString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
