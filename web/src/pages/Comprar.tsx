import { useState } from 'react'
import { Cargando, ErrorCarga, RequiereWallet } from '../components/Estado'
import { Ficha } from '../components/Objeto'
import { hay } from '../config'
import { marketCon } from '../lib/contracts'
import { aId, eth, mismaDireccion } from '../lib/format'
import { cargarObjeto } from '../lib/items'
import { useTx } from '../lib/tx'
import { useCarga } from '../lib/useCarga'
import { useWallet } from '../lib/wallet'

export default function Comprar() {
  if (!hay.market) return <p className="vacio">Falta VITE_MARKET_ADDRESS en web/.env.</p>
  return <RequiereWallet>{(cuenta) => <Buscador cuenta={cuenta} />}</RequiereWallet>
}

function Buscador({ cuenta }: { cuenta: string }) {
  const [texto, setTexto] = useState('')
  const [consulta, setConsulta] = useState<bigint | null>(null)
  return (
    <>
      <form
        className="busqueda"
        onSubmit={(e) => {
          e.preventDefault()
          setConsulta(aId(texto))
        }}
      >
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="ID del objeto en venta" inputMode="numeric" />
        <button className="btn" disabled={aId(texto) === null}>
          Ver
        </button>
      </form>
      {consulta !== null && <Venta id={consulta} cuenta={cuenta} />}
    </>
  )
}

function Venta({ id, cuenta }: { id: bigint; cuenta: string }) {
  const { datos, cargando, error, recargar } = useCarga(() => cargarObjeto(id), [id.toString()])
  const { ocupado, ejecutar } = useTx()
  const { obtenerFirmante } = useWallet()

  if (cargando && !datos) return <Cargando />
  if (error) return <ErrorCarga mensaje={`No se pudo leer el objeto #${id}.`} alReintentar={recargar} />
  if (!datos) return null

  const venta = datos.venta
  const esMio = !!venta && mismaDireccion(venta.vendedor, cuenta)

  async function comprar() {
    if (!venta) return
    const firmante = await obtenerFirmante()
    const hash = await ejecutar(`Comprar #${id}`, () => marketCon(firmante).comprar(id, { value: venta.precio }))
    if (hash) recargar()
  }

  return (
    <div className="bloque">
      <Ficha objeto={datos} yo={cuenta} />
      <div className="pie-bloque">
        {!venta && <span className="tenue">No está en venta.</span>}
        {venta && esMio && <span className="tenue">Es tu venta. Puedes quitarla desde el inventario.</span>}
        {venta && !esMio && (
          <>
            <span>
              Precio: <strong>{eth(venta.precio)}</strong> <span className="tenue">+ gas</span>
            </span>
            <button className="btn" disabled={ocupado} onClick={comprar}>
              Comprar
            </button>
          </>
        )}
      </div>
    </div>
  )
}
