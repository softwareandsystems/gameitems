import type { ReactNode } from 'react'
import { Cargando, ErrorCarga, RequiereWallet } from '../components/Estado'
import { Direccion } from '../components/Direccion'
import { ObjetoCorto } from '../components/Objeto'
import { CONFIG, hay } from '../config'
import { autorizarObjeto } from '../lib/aprobar'
import { marketCon, marketLectura } from '../lib/contracts'
import { mismaDireccion } from '../lib/format'
import { cargarObjeto, type Objeto } from '../lib/items'
import { useTx } from '../lib/tx'
import { useCarga } from '../lib/useCarga'
import { useWallet } from '../lib/wallet'

export default function Intercambios() {
  if (!hay.market) return <p className="vacio">Falta VITE_MARKET_ADDRESS en web/.env.</p>
  return <RequiereWallet>{(cuenta) => <IntercambiosDe cuenta={cuenta} />}</RequiereWallet>
}

interface Oferta {
  id: bigint
  oferente: string
  ofrecido: Objeto
  deseado: Objeto
}

async function cargarOfertas(): Promise<Oferta[]> {
  const total = Number(await marketLectura.totalIntercambios())
  const ids: number[] = []
  for (let i = Math.max(1, total - 49); i <= total; i++) ids.push(i)
  const lista = await Promise.all(
    ids.map(async (id) => {
      const o = await marketLectura.intercambios(id)
      if (!o.activo) return null
      try {
        const [ofrecido, deseado] = await Promise.all([cargarObjeto(o.tokenOfrecido), cargarObjeto(o.tokenDeseado)])
        return { id: BigInt(id), oferente: o.oferente as string, ofrecido, deseado }
      } catch {
        return null
      }
    }),
  )
  return lista.filter((o): o is Oferta => o !== null).reverse()
}

function IntercambiosDe({ cuenta }: { cuenta: string }) {
  const { datos, cargando, error, recargar } = useCarga(cargarOfertas, [cuenta])
  const { ocupado, ejecutar } = useTx()
  const { obtenerFirmante } = useWallet()

  const recibidas = datos?.filter((o) => !mismaDireccion(o.oferente, cuenta) && mismaDireccion(o.deseado.propietario, cuenta)) ?? []
  const enviadas = datos?.filter((o) => mismaDireccion(o.oferente, cuenta)) ?? []

  async function aceptar(o: Oferta) {
    const firmante = await obtenerFirmante()
    if (!(await autorizarObjeto(ejecutar, firmante, o.deseado.id, CONFIG.market))) return
    const hash = await ejecutar(`Aceptar intercambio #${o.id}`, () => marketCon(firmante).aceptarIntercambio(o.id))
    if (hash) recargar()
  }

  async function cancelar(o: Oferta) {
    const firmante = await obtenerFirmante()
    const hash = await ejecutar(`Cancelar intercambio #${o.id}`, () => marketCon(firmante).cancelarIntercambio(o.id))
    if (hash) recargar()
  }

  const vigente = (o: Oferta) => mismaDireccion(o.ofrecido.propietario, o.oferente)

  return (
    <>
      <div className="barra-herramientas">
        <span className="tenue">Para ofrecer uno, usa «Intercambiar» en tu inventario.</span>
        <button className="btn btn-sec" onClick={recargar} disabled={cargando}>
          Actualizar
        </button>
      </div>
      {cargando && !datos && <Cargando />}
      {error && <ErrorCarga mensaje={error} alReintentar={recargar} />}

      <h2>Recibidas</h2>
      <Tabla vacio="Sin ofertas para tus objetos." filas={recibidas} columnaOferente>
        {(o) => (
          <button className="btn btn-s" disabled={ocupado || !vigente(o)} onClick={() => aceptar(o)}>
            Aceptar
          </button>
        )}
      </Tabla>

      <h2>Enviadas</h2>
      <Tabla vacio="No tienes ofertas activas." filas={enviadas}>
        {(o) => (
          <button className="btn btn-sec btn-s" disabled={ocupado} onClick={() => cancelar(o)}>
            Cancelar
          </button>
        )}
      </Tabla>
    </>
  )
}

function Tabla({
  filas,
  vacio,
  columnaOferente,
  children,
}: {
  filas: Oferta[]
  vacio: string
  columnaOferente?: boolean
  children: (o: Oferta) => ReactNode
}) {
  if (filas.length === 0) return <p className="vacio">{vacio}</p>
  return (
    <div className="tabla-marco">
      <table className="tabla">
        <thead>
          <tr>
            <th>N.º</th>
            {columnaOferente && <th>De</th>}
            <th>Ofrece</th>
            <th>A cambio de</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {filas.map((o) => (
            <tr key={o.id.toString()}>
              <td>{o.id.toString()}</td>
              {columnaOferente && (
                <td>
                  <Direccion valor={o.oferente} />
                </td>
              )}
              <td>
                <ObjetoCorto objeto={o.ofrecido} />
                {!mismaDireccion(o.ofrecido.propietario, o.oferente) && <div className="error-campo">Ya no lo posee</div>}
              </td>
              <td>
                <ObjetoCorto objeto={o.deseado} />
              </td>
              <td className="acciones">{children(o)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
