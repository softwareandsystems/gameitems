import { useState, type ReactNode } from 'react'
import { Cargando, ErrorCarga } from '../components/Estado'
import { Direccion } from '../components/Direccion'
import { Ficha } from '../components/Objeto'
import { hay } from '../config'
import { buscarEventos, itemsLectura, marcaDeTiempo, marketLectura } from '../lib/contracts'
import { aId, eth, fecha, urlTx } from '../lib/format'
import { cargarObjeto, cargarTipos } from '../lib/items'
import { useCarga } from '../lib/useCarga'
import { useWallet } from '../lib/wallet'

const CERO = '0x0000000000000000000000000000000000000000'

export default function Consultar() {
  const [texto, setTexto] = useState('')
  const [consulta, setConsulta] = useState<bigint | null>(null)
  const { cuenta } = useWallet()

  return (
    <>
      <form
        className="busqueda"
        onSubmit={(e) => {
          e.preventDefault()
          setConsulta(aId(texto))
        }}
      >
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="ID del objeto" inputMode="numeric" />
        <button className="btn" disabled={aId(texto) === null}>
          Consultar
        </button>
      </form>

      {consulta !== null && <Detalle id={consulta} yo={cuenta} />}
      <Escasez />
    </>
  )
}

function Detalle({ id, yo }: { id: bigint; yo: string | null }) {
  const { datos, cargando, error, recargar } = useCarga(() => cargarObjeto(id), [id.toString()])
  if (cargando && !datos) return <Cargando />
  if (error) return <ErrorCarga mensaje={/no existe|nonexistent/i.test(error) ? `El objeto #${id} no existe.` : error} alReintentar={recargar} />
  if (!datos) return null
  return (
    <div className="bloque">
      <Ficha objeto={datos} yo={yo} />
      <Historial id={id} />
    </div>
  )
}

interface Entrada {
  bloque: number
  indice: number
  hash: string
  texto: ReactNode
  tiempo: number
}

function Historial({ id }: { id: bigint }) {
  const { datos, cargando, error, recargar } = useCarga(async () => {
    const [transferencias, niveles, ventas] = await Promise.all([
      buscarEventos(itemsLectura, itemsLectura.filters.Transfer(null, null, id)),
      buscarEventos(itemsLectura, itemsLectura.filters.NivelActualizado(id)),
      hay.market ? buscarEventos(marketLectura, marketLectura.filters.VentaRealizada(id)) : Promise.resolve([]),
    ])
    const precios = new Map(ventas.map((v) => [v.transactionHash, v.args.precio as bigint]))

    const base = [
      ...transferencias.map((e) => {
        const de: string = e.args.from
        const para: string = e.args.to
        const precio = precios.get(e.transactionHash)
        const texto =
          de === CERO ? (
            <>
              Creado para <Direccion valor={para} />
            </>
          ) : (
            <>
              <Direccion valor={de} /> → <Direccion valor={para} />
              {precio !== undefined && <> · venta {eth(precio)}</>}
            </>
          )
        return { bloque: e.blockNumber, indice: e.index, hash: e.transactionHash, texto }
      }),
      ...niveles.map((e) => ({
        bloque: e.blockNumber,
        indice: e.index,
        hash: e.transactionHash,
        texto: (
          <>
            Nivel {e.args.nivelAnterior.toString()} → {e.args.nivelNuevo.toString()}
          </>
        ),
      })),
    ]
    const entradas: Entrada[] = await Promise.all(base.map(async (b) => ({ ...b, tiempo: await marcaDeTiempo(b.bloque) })))
    return entradas.sort((a, b) => a.bloque - b.bloque || a.indice - b.indice)
  }, [id.toString()])

  return (
    <div className="pie-bloque pie-bloque-col">
      <h2>Historial</h2>
      {cargando && !datos && <Cargando texto="Leyendo eventos…" />}
      {error && <ErrorCarga mensaje={error} alReintentar={recargar} />}
      {datos && datos.length === 0 && <p className="tenue">Sin eventos. Revisa VITE_DEPLOY_BLOCK.</p>}
      {datos && datos.length > 0 && (
        <table className="tabla tabla-plana">
          <tbody>
            {datos.map((e) => (
              <tr key={`${e.hash}-${e.indice}`}>
                <td className="tenue nowrap">{fecha(e.tiempo)}</td>
                <td>{e.texto}</td>
                <td>
                  <a href={urlTx(e.hash)} target="_blank" rel="noreferrer">
                    tx
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function Escasez() {
  const { datos, cargando, error, recargar } = useCarga(cargarTipos, [])
  return (
    <>
      <h2>Unidades por tipo</h2>
      {cargando && !datos && <Cargando />}
      {error && <ErrorCarga mensaje={error} alReintentar={recargar} />}
      {datos && datos.length === 0 && <p className="vacio">Aún no hay tipos creados.</p>}
      {datos && datos.length > 0 && (
        <div className="tabla-marco">
          <table className="tabla">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Creados</th>
                <th>Tope</th>
              </tr>
            </thead>
            <tbody>
              {datos.map((t) => (
                <tr key={t.id.toString()}>
                  <td>{t.nombre}</td>
                  <td>{t.creados.toString()}</td>
                  <td>{t.tope.toString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
