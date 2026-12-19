import { Cargando, ErrorCarga, RequiereWallet } from '../../components/Estado'
import { Direccion } from '../../components/Direccion'
import { CONFIG, hay } from '../../config'
import { buscarEventos, marcaDeTiempo, misionesLectura } from '../../lib/contracts'
import { RAREZAS, fecha, urlTx } from '../../lib/format'
import { MISIONES_DATOS } from '../../lib/misiones'
import { useCarga } from '../../lib/useCarga'

export default function Solicitudes() {
  return <RequiereWallet>{() => <Panel />}</RequiereWallet>
}

interface Entrega {
  jugador: string
  misionId: number
  rareza: number
  nivel: number
  monedas: number
  tx: string
  momento: number
}

/** Historial leído directamente de los eventos del contrato Misiones: no hay servidor que lo guarde. */
async function cargarEntregas(): Promise<Entrega[]> {
  if (!hay.misiones) return []
  const eventos = await buscarEventos(misionesLectura, misionesLectura.filters.MisionReclamada(), CONFIG.misionesBlock)
  const entregas = await Promise.all(
    eventos.map(async (e) => ({
      jugador: e.args.jugador as string,
      misionId: Number(e.args.misionId),
      rareza: Number(e.args.rareza),
      nivel: Number(e.args.nivel),
      monedas: Number(e.args.monedasGanadas),
      tx: e.transactionHash,
      momento: await marcaDeTiempo(e.blockNumber),
    })),
  )
  return entregas.reverse()
}

function Panel() {
  const { datos, cargando, error, recargar } = useCarga(cargarEntregas, [])

  return (
    <>
      <div className="barra-herramientas">
        <span className="tenue">Las misiones las resuelve el contrato Misiones; este registro sale de sus eventos en la cadena.</span>
        <button className="btn btn-sec" onClick={recargar} disabled={cargando}>
          Actualizar
        </button>
      </div>
      {cargando && !datos && <Cargando texto="Leyendo los eventos del contrato…" />}
      {error && <ErrorCarga mensaje={error} alReintentar={recargar} />}
      {datos && datos.length === 0 && <p className="vacio">Todavía nadie ha completado una misión.</p>}
      {datos && datos.length > 0 && (
        <div className="tabla-marco">
          <table className="tabla">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Jugador</th>
                <th>Misión</th>
                <th>Premio</th>
                <th>Monedas</th>
                <th>Transacción</th>
              </tr>
            </thead>
            <tbody>
              {datos.map((s) => {
                const m = MISIONES_DATOS[s.misionId - 1]
                return (
                  <tr key={s.tx + s.misionId}>
                    <td className="tenue">{fecha(s.momento)}</td>
                    <td>
                      <Direccion valor={s.jugador} />
                    </td>
                    <td>
                      {s.misionId}. {m?.nombre ?? 'Misión'}
                    </td>
                    <td>{m?.objeto ? `${m.objeto} · ${RAREZAS[s.rareza]} · nivel ${s.nivel}` : `Objeto sube al nivel ${s.nivel}`}</td>
                    <td>{s.monedas}</td>
                    <td>
                      <a href={urlTx(s.tx)} target="_blank" rel="noreferrer">
                        ver
                      </a>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
