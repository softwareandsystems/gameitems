import { Cargando, ErrorCarga, RequiereWallet } from '../../components/Estado'
import { Direccion } from '../../components/Direccion'
import { itemsCon } from '../../lib/contracts'
import { RAREZAS, urlTx } from '../../lib/format'
import { aHttp } from '../../lib/ipfs'
import { useRoles } from '../../lib/roles'
import { servidor, type Solicitud } from '../../lib/servidor'
import { useTx } from '../../lib/tx'
import { useCarga } from '../../lib/useCarga'
import { useWallet } from '../../lib/wallet'

export default function Solicitudes() {
  return <RequiereWallet>{() => <Panel />}</RequiereWallet>
}

function Panel() {
  const { esAdmin } = useRoles()
  const { datos, cargando, error, recargar } = useCarga(() => servidor.solicitudes(), [])
  const { ocupado, ejecutar, envolver, aviso } = useTx()
  const { obtenerFirmante } = useWallet()

  async function aprobar(s: Solicitud) {
    const firmante = await obtenerFirmante()
    const hash = await ejecutar(`Crear ${s.nombre}`, () => itemsCon(firmante).crearObjeto(s.jugador, BigInt(s.tipoId), s.nivelInicial, s.rareza, s.uri))
    if (!hash) return
    // El servidor comprueba la transacción en la cadena antes de dar la solicitud por atendida.
    const r = await envolver('Avisar al servidor', () => servidor.confirmarSolicitud(s.id, hash))
    if (r) aviso('ok', `Objeto #${r.solicitud.tokenId} entregado.`)
    recargar()
  }

  const pendientes = datos?.solicitudes.filter((s) => s.estado === 'pendiente') ?? []
  const atendidas = datos?.solicitudes.filter((s) => s.estado === 'creada') ?? []

  return (
    <>
      <div className="barra-herramientas">
        <span className="tenue">Pedidos del servidor del juego para crear objetos.</span>
        <button className="btn btn-sec" onClick={recargar} disabled={cargando}>
          Actualizar
        </button>
      </div>
      {!esAdmin && <p className="error-campo">Esta cuenta no es la administradora del contrato.</p>}
      {cargando && !datos && <Cargando texto="Consultando al servidor…" />}
      {error && <ErrorCarga mensaje={error} alReintentar={recargar} />}

      <h2>Pendientes</h2>
      {datos && pendientes.length === 0 && <p className="vacio">No hay solicitudes pendientes.</p>}
      {pendientes.length > 0 && (
        <div className="tabla-marco">
          <table className="tabla">
            <thead>
              <tr>
                <th>N.º</th>
                <th>Jugador</th>
                <th>Objeto</th>
                <th>Nivel</th>
                <th>Rareza</th>
                <th>IPFS</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pendientes.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td>
                    <Direccion valor={s.jugador} />
                  </td>
                  <td>{s.nombre}</td>
                  <td>{s.nivelInicial}</td>
                  <td>{RAREZAS[s.rareza]}</td>
                  <td>
                    {s.uri ? (
                      <a href={aHttp(s.uri)} target="_blank" rel="noreferrer" title={s.uri}>
                        {s.uri.slice(7, 17)}…
                      </a>
                    ) : (
                      <span className="tenue">sin IPFS</span>
                    )}
                  </td>
                  <td className="acciones">
                    <button className="btn btn-s" disabled={!esAdmin || ocupado} onClick={() => aprobar(s)}>
                      Firmar y crear
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {atendidas.length > 0 && (
        <>
          <h2>Atendidas</h2>
          <div className="tabla-marco">
            <table className="tabla">
              <tbody>
                {atendidas.map((s) => (
                  <tr key={s.id}>
                    <td>{s.id}</td>
                    <td>
                      <Direccion valor={s.jugador} />
                    </td>
                    <td>{s.nombre}</td>
                    <td>Objeto #{s.tokenId}</td>
                    <td>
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
