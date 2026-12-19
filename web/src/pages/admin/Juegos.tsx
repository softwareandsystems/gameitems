import { useState } from 'react'
import { Direccion } from '../../components/Direccion'
import { Cargando, ErrorCarga, RequiereWallet } from '../../components/Estado'
import { buscarEventos, itemsCon, itemsLectura } from '../../lib/contracts'
import { direccionONull, mismaDireccion } from '../../lib/format'
import { useRoles } from '../../lib/roles'
import { useTx } from '../../lib/tx'
import { useCarga } from '../../lib/useCarga'
import { useWallet } from '../../lib/wallet'

/** Cuentas de juego vigentes: se arma con los eventos de autorizar y retirar, y se confirma en el contrato. */
async function cuentasVigentes(): Promise<string[]> {
  const [altas, bajas] = await Promise.all([
    buscarEventos(itemsLectura, itemsLectura.filters.JuegoAutorizado()),
    buscarEventos(itemsLectura, itemsLectura.filters.JuegoRetirado()),
  ])
  const todas = [...altas, ...bajas].sort((a, b) => a.blockNumber - b.blockNumber || a.index - b.index)
  const candidatas: string[] = []
  for (const e of todas) {
    const cuenta: string = e.args.cuenta
    if (!candidatas.some((c) => mismaDireccion(c, cuenta))) candidatas.push(cuenta)
  }
  const activas = await Promise.all(candidatas.map((c) => itemsLectura.cuentasJuego(c) as Promise<boolean>))
  return candidatas.filter((_, i) => activas[i])
}

export default function Juegos() {
  return <RequiereWallet>{() => <Panel />}</RequiereWallet>
}

function Panel() {
  const { esAdmin } = useRoles()
  const { datos, cargando, error, recargar } = useCarga(cuentasVigentes, [])
  const [texto, setTexto] = useState('')
  const { ocupado, ejecutar } = useTx()
  const { obtenerFirmante } = useWallet()
  const nueva = direccionONull(texto)

  async function autorizar() {
    if (!nueva) return
    const firmante = await obtenerFirmante()
    if (await ejecutar('Autorizar cuenta de juego', () => itemsCon(firmante).autorizarJuego(nueva))) {
      setTexto('')
      recargar()
    }
  }

  async function retirar(cuenta: string) {
    const firmante = await obtenerFirmante()
    if (await ejecutar('Retirar cuenta de juego', () => itemsCon(firmante).retirarJuego(cuenta))) recargar()
  }

  return (
    <>
      {!esAdmin && <p className="error-campo">Esta cuenta no es la administradora del contrato.</p>}
      <p className="tenue">Una cuenta de juego puede entregar objetos (dentro del tope de cada tipo) y subir su nivel. Aquí la cuenta de juego es el contrato Misiones: ninguna persona guarda su clave. Si retiras una cuenta, el juego deja de entregar.</p>

      <h2>Cuentas autorizadas</h2>
      {cargando && !datos && <Cargando />}
      {error && <ErrorCarga mensaje={error} alReintentar={recargar} />}
      {datos && datos.length === 0 && <p className="vacio">No hay cuentas de juego.</p>}
      {datos && datos.length > 0 && (
        <div className="tabla-marco">
          <table className="tabla">
            <tbody>
              {datos.map((c) => (
                <tr key={c}>
                  <td>
                    <Direccion valor={c} />
                  </td>
                  <td className="acciones">
                    <button className="btn btn-sec btn-s" disabled={!esAdmin || ocupado} onClick={() => retirar(c)}>
                      Retirar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="formulario">
        <label className="campo campo-ancho">
          Nueva cuenta de juego
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="0x…" spellCheck={false} />
        </label>
        <button className="btn" disabled={!esAdmin || ocupado || !nueva} onClick={autorizar}>
          Autorizar
        </button>
      </div>
      {texto.trim() !== '' && !nueva && <p className="error-campo">Dirección inválida.</p>}
    </>
  )
}
