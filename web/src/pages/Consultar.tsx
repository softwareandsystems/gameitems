import { useRef, useState, type ReactNode } from 'react'
import { Cargando, ErrorCarga } from '../components/Estado'
import { Direccion } from '../components/Direccion'
import { BarraFiltros, FILTRO_VACIO, filtrar } from '../components/Catalogo'
import { Ficha, Ranura } from '../components/Objeto'
import { hay } from '../config'
import { buscarEventos, itemsLectura, marcaDeTiempo, marketLectura } from '../lib/contracts'
import { eth, fecha, urlTx } from '../lib/format'
import { cargarObjeto, cargarTipos, cargarTodos } from '../lib/items'
import { useCarga } from '../lib/useCarga'
import { useWallet } from '../lib/wallet'

const CERO = '0x0000000000000000000000000000000000000000'

export default function Consultar() {
  const { cuenta } = useWallet()
  const { datos, cargando, error, recargar } = useCarga(cargarTodos, [])
  const [filtro, setFiltro] = useState(FILTRO_VACIO)
  const [sel, setSel] = useState<bigint | null>(null)
  const detalle = useRef<HTMLDivElement>(null)
  const lista = datos ? filtrar(datos, filtro) : []

  function elegir(id: bigint) {
    setSel(id)
    setTimeout(() => detalle.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100)
  }

  return (
    <>
      <div className="barra-herramientas">
        <h2>{datos ? `${datos.length} objeto${datos.length === 1 ? '' : 's'} creado${datos.length === 1 ? '' : 's'}` : 'Objetos'}</h2>
        <button className="btn btn-sec" onClick={recargar} disabled={cargando}>
          Actualizar
        </button>
      </div>

      {cargando && !datos && <Cargando texto="Leyendo objetos…" />}
      {error && <ErrorCarga mensaje={error} alReintentar={recargar} />}
      {datos && datos.length === 0 && <p className="vacio">Aún no se ha creado ningún objeto.</p>}

      {datos && datos.length > 0 && (
        <>
          <BarraFiltros objetos={datos} filtro={filtro} alCambiar={setFiltro} conVenta />
          {lista.length === 0 && <p className="vacio">Ningún objeto coincide con la búsqueda.</p>}
          <div className="rejilla">
            {lista.map((o) => (
              <Ranura key={o.id.toString()} objeto={o} activa={o.id === sel} enVenta={!!o.venta} alElegir={() => elegir(o.id)} />
            ))}
          </div>
        </>
      )}

      <div ref={detalle}>{sel !== null && <Detalle id={sel} yo={cuenta} />}</div>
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
