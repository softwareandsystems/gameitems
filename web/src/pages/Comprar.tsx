import { useState } from 'react'
import { BarraFiltros, FILTRO_VACIO, filtrar } from '../components/Catalogo'
import { Cargando, ErrorCarga, RequiereWallet } from '../components/Estado'
import { Miniatura, Nivel, Rareza } from '../components/Objeto'
import { hay } from '../config'
import { marketCon } from '../lib/contracts'
import { eth, mismaDireccion } from '../lib/format'
import { ventasActivas, type Objeto } from '../lib/items'
import { useTx } from '../lib/tx'
import { useCarga } from '../lib/useCarga'
import { useWallet } from '../lib/wallet'

export default function Comprar() {
  if (!hay.market) return <p className="vacio">Falta VITE_MARKET_ADDRESS en web/.env.</p>
  return <RequiereWallet>{(cuenta) => <Mercado cuenta={cuenta} />}</RequiereWallet>
}

type Orden = 'nuevo' | 'barato' | 'caro'

function Mercado({ cuenta }: { cuenta: string }) {
  const { datos, cargando, error, recargar } = useCarga(ventasActivas, [cuenta])
  const [filtro, setFiltro] = useState(FILTRO_VACIO)
  const [orden, setOrden] = useState<Orden>('nuevo')
  const { ocupado, ejecutar } = useTx()
  const { obtenerFirmante } = useWallet()

  async function comprar(o: Objeto) {
    if (!o.venta) return
    const precio = o.venta.precio
    const firmante = await obtenerFirmante()
    const hash = await ejecutar(`Comprar ${o.nombre} #${o.id}`, () => marketCon(firmante).comprar(o.id, { value: precio }))
    if (hash) recargar()
  }

  const lista = filtrar(datos ?? [], filtro).sort((a, b) => {
    if (orden === 'nuevo') return Number(b.id - a.id)
    const dif = a.venta!.precio - b.venta!.precio
    const signo = dif < 0n ? -1 : dif > 0n ? 1 : 0
    return orden === 'barato' ? signo : -signo
  })

  return (
    <>
      <div className="barra-herramientas">
        <h2>{datos ? `${datos.length} objeto${datos.length === 1 ? '' : 's'} en venta` : 'Mercado'}</h2>
        <button className="btn btn-sec" onClick={recargar} disabled={cargando}>
          Actualizar
        </button>
      </div>

      {cargando && !datos && <Cargando texto="Buscando ventas…" />}
      {error && <ErrorCarga mensaje={error} alReintentar={recargar} />}
      {datos && datos.length === 0 && <p className="vacio">Nadie está vendiendo nada ahora.</p>}

      {datos && datos.length > 0 && (
        <>
          <div className="filtros">
            <div style={{ flex: '1 1 100%' }}>
              <BarraFiltros objetos={datos} filtro={filtro} alCambiar={setFiltro} />
            </div>
            <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)} aria-label="Orden">
              <option value="nuevo">Más recientes</option>
              <option value="barato">Precio: menor a mayor</option>
              <option value="caro">Precio: mayor a menor</option>
            </select>
          </div>
          {lista.length === 0 && <p className="vacio">Ninguna venta coincide.</p>}
          <div className="ofertas">
            {lista.map((o) => {
              const mio = mismaDireccion(o.venta!.vendedor, cuenta)
              return (
                <article className={`oferta r${o.rareza}`} key={o.id.toString()}>
                  <Miniatura objeto={o} tam={84} />
                  <h3>{o.nombre}</h3>
                  <Rareza valor={o.rareza} />
                  <Nivel valor={o.nivel} />
                  <p className="precio">{eth(o.venta!.precio)}</p>
                  {mio ? (
                    <span className="tenue">Es tu venta</span>
                  ) : (
                    <button className="btn" disabled={ocupado} onClick={() => comprar(o)}>
                      Comprar
                    </button>
                  )}
                </article>
              )
            })}
          </div>
        </>
      )}
    </>
  )
}
