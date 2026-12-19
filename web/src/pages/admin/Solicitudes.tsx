import { Cargando, ErrorCarga, RequiereWallet } from '../../components/Estado'
import { Direccion } from '../../components/Direccion'
import { RAREZAS, urlTx } from '../../lib/format'
import { aHttp } from '../../lib/ipfs'
import { servidor } from '../../lib/servidor'
import { useCarga } from '../../lib/useCarga'

export default function Solicitudes() {
  return <RequiereWallet>{() => <Panel />}</RequiereWallet>
}

/** Historial de objetos que el juego entregó solo, con la cuenta de juego autorizada. */
function Panel() {
  const { datos, cargando, error, recargar } = useCarga(() => servidor.solicitudes(), [])
  const entregas = datos?.solicitudes ?? []

  return (
    <>
      <div className="barra-herramientas">
        <span className="tenue">El juego entrega los objetos de las misiones con su cuenta autorizada; aquí queda el registro.</span>
        <button className="btn btn-sec" onClick={recargar} disabled={cargando}>
          Actualizar
        </button>
      </div>
      {cargando && !datos && <Cargando texto="Consultando al servidor…" />}
      {error && <ErrorCarga mensaje={error} alReintentar={recargar} />}
      {datos && entregas.length === 0 && <p className="vacio">Todavía no se ha entregado ningún objeto.</p>}
      {entregas.length > 0 && (
        <div className="tabla-marco">
          <table className="tabla">
            <thead>
              <tr>
                <th>Objeto</th>
                <th>Jugador</th>
                <th>Tipo</th>
                <th>Nivel</th>
                <th>Rareza</th>
                <th>IPFS</th>
                <th>Transacción</th>
              </tr>
            </thead>
            <tbody>
              {entregas.map((s) => (
                <tr key={s.id}>
                  <td>#{s.tokenId}</td>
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
                  <td>
                    <a href={urlTx(s.txHash)} target="_blank" rel="noreferrer">
                      ver
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
