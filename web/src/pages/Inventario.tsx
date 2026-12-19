import { parseEther } from 'ethers'
import { useState } from 'react'
import { Cargando, ErrorCarga, RequiereWallet } from '../components/Estado'
import { Modal } from '../components/Modal'
import { Ficha, Ranura } from '../components/Objeto'
import { SelectorObjeto } from '../components/SelectorObjeto'
import { CONFIG, hay } from '../config'
import { autorizarObjeto } from '../lib/aprobar'
import { itemsCon, marketCon } from '../lib/contracts'
import { corta, direccionONull, mismaDireccion } from '../lib/format'
import { objetosDe, type Objeto } from '../lib/items'
import { useTx } from '../lib/tx'
import { useCarga } from '../lib/useCarga'
import { useWallet } from '../lib/wallet'

export default function Inventario() {
  return <RequiereWallet>{(cuenta) => <InventarioDe cuenta={cuenta} />}</RequiereWallet>
}

type Accion = { tipo: 'transferir' | 'vender' | 'intercambiar'; objeto: Objeto } | null

function InventarioDe({ cuenta }: { cuenta: string }) {
  const { datos, cargando, error, recargar } = useCarga(() => objetosDe(cuenta), [cuenta])
  const [accion, setAccion] = useState<Accion>(null)
  const [sel, setSel] = useState<bigint | null>(null)
  const { ocupado, ejecutar } = useTx()
  const { obtenerFirmante } = useWallet()

  async function cancelarVenta(o: Objeto) {
    const firmante = await obtenerFirmante()
    const hash = await ejecutar(`Cancelar venta #${o.id}`, () => marketCon(firmante).cancelarVenta(o.id))
    if (hash) recargar()
  }

  const cerrar = () => setAccion(null)
  const terminar = () => {
    setAccion(null)
    recargar()
  }

  const elegido = datos?.find((o) => o.id === sel) ?? datos?.[0]
  const enVenta = !!elegido?.venta && mismaDireccion(elegido.venta.vendedor, cuenta)

  return (
    <>
      <div className="barra-herramientas">
        <h2>{datos ? `${datos.length} objeto${datos.length === 1 ? '' : 's'} en la mochila` : 'Mochila'}</h2>
        <button className="btn btn-sec" onClick={recargar} disabled={cargando}>
          Actualizar
        </button>
      </div>

      {cargando && !datos && <Cargando />}
      {error && <ErrorCarga mensaje={error} alReintentar={recargar} />}
      {datos && datos.length === 0 && (
        <p className="vacio">
          Mochila vacía. <a href="#juego">Completa una misión</a> para ganar tu primer objeto.
        </p>
      )}

      {datos && datos.length > 0 && elegido && (
        <div className="mochila">
          <div className="rejilla">
            {datos.map((o) => (
              <Ranura key={o.id.toString()} objeto={o} activa={o.id === elegido.id} enVenta={!!o.venta && mismaDireccion(o.venta.vendedor, cuenta)} alElegir={() => setSel(o.id)} />
            ))}
          </div>
          <aside className="detalle">
            <Ficha objeto={elegido} yo={cuenta} />
            <div className="detalle-acciones">
              <button
                className="btn"
                disabled={ocupado || enVenta}
                title={enVenta ? 'Quítalo de la venta para poder transferirlo' : undefined}
                onClick={() => setAccion({ tipo: 'transferir', objeto: elegido })}
              >
                Transferir
              </button>
              <button
                className="btn"
                disabled={ocupado || !hay.market || enVenta}
                title={enVenta ? 'Quítalo de la venta para poder intercambiarlo' : undefined}
                onClick={() => setAccion({ tipo: 'intercambiar', objeto: elegido })}
              >
                Intercambiar
              </button>
              {enVenta ? (
                <button className="btn btn-sec" disabled={ocupado} onClick={() => cancelarVenta(elegido)}>
                  Quitar de la venta
                </button>
              ) : (
                <button className="btn" disabled={ocupado || !hay.market} onClick={() => setAccion({ tipo: 'vender', objeto: elegido })}>
                  Vender
                </button>
              )}
            </div>
            {enVenta && <p className="tenue">Está en venta. Para transferirlo o intercambiarlo, primero quítalo de la venta.</p>}
          </aside>
        </div>
      )}

      {accion?.tipo === 'transferir' && <Transferir objeto={accion.objeto} cuenta={cuenta} alCerrar={cerrar} alTerminar={terminar} />}
      {accion?.tipo === 'vender' && <Vender objeto={accion.objeto} alCerrar={cerrar} alTerminar={terminar} />}
      {accion?.tipo === 'intercambiar' && <Intercambiar objeto={accion.objeto} cuenta={cuenta} alCerrar={cerrar} alTerminar={terminar} />}
    </>
  )
}

function Transferir({ objeto, cuenta, alCerrar, alTerminar }: { objeto: Objeto; cuenta: string; alCerrar: () => void; alTerminar: () => void }) {
  const [texto, setTexto] = useState('')
  const [confirmado, setConfirmado] = useState(false)
  const { ocupado, ejecutar } = useTx()
  const { obtenerFirmante } = useWallet()

  const destino = direccionONull(texto)
  const problema = texto.trim() === '' ? null : !destino ? 'Dirección inválida.' : mismaDireccion(destino, cuenta) ? 'Es tu propia dirección.' : null

  async function enviar() {
    if (!destino) return
    const firmante = await obtenerFirmante()
    const hash = await ejecutar(`Transferir #${objeto.id}`, () => itemsCon(firmante).safeTransferFrom(cuenta, destino, objeto.id))
    if (hash) alTerminar()
  }

  return (
    <Modal titulo={`Transferir ${objeto.nombre} #${objeto.id}`} alCerrar={alCerrar}>
      <label className="campo">
        Dirección de destino
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="0x…" spellCheck={false} autoFocus />
      </label>
      {problema && <p className="error-campo">{problema}</p>}
      {destino && !problema && <p className="tenue">Recibe: {corta(destino)}</p>}
      <label className="casilla">
        <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} />
        La dirección es correcta. No se puede revertir.
      </label>
      <div className="modal-pie">
        <button className="btn btn-sec" onClick={alCerrar}>
          Cancelar
        </button>
        <button className="btn" disabled={!destino || !!problema || !confirmado || ocupado} onClick={enviar}>
          Transferir
        </button>
      </div>
    </Modal>
  )
}

function Vender({ objeto, alCerrar, alTerminar }: { objeto: Objeto; alCerrar: () => void; alTerminar: () => void }) {
  const [texto, setTexto] = useState('')
  const { ocupado, ejecutar } = useTx()
  const { obtenerFirmante } = useWallet()

  let precio: bigint | null = null
  try {
    precio = texto.trim() ? parseEther(texto.trim()) : null
  } catch {
    precio = null
  }
  const invalido = texto.trim() !== '' && (precio === null || precio <= 0n)

  async function publicar() {
    if (!precio || precio <= 0n) return
    const firmante = await obtenerFirmante()
    if (!(await autorizarObjeto(ejecutar, firmante, objeto.id, CONFIG.market))) return
    const hash = await ejecutar(`Publicar venta #${objeto.id}`, () => marketCon(firmante).publicarVenta(objeto.id, precio))
    if (hash) alTerminar()
  }

  return (
    <Modal titulo={`Vender ${objeto.nombre} #${objeto.id}`} alCerrar={alCerrar}>
      <label className="campo">
        Precio (ETH de prueba)
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="0.05" inputMode="decimal" autoFocus />
      </label>
      {invalido && <p className="error-campo">Monto inválido.</p>}
      <p className="tenue">Se piden dos firmas: autorizar y publicar.</p>
      <div className="modal-pie">
        <button className="btn btn-sec" onClick={alCerrar}>
          Cancelar
        </button>
        <button className="btn" disabled={!precio || invalido || ocupado} onClick={publicar}>
          Publicar venta
        </button>
      </div>
    </Modal>
  )
}

function Intercambiar({ objeto, cuenta, alCerrar, alTerminar }: { objeto: Objeto; cuenta: string; alCerrar: () => void; alTerminar: () => void }) {
  const [deseado, setDeseado] = useState<Objeto | null>(null)
  const { ocupado, ejecutar } = useTx()
  const { obtenerFirmante } = useWallet()

  async function ofrecer() {
    if (!deseado) return
    const firmante = await obtenerFirmante()
    if (!(await autorizarObjeto(ejecutar, firmante, objeto.id, CONFIG.market))) return
    const hash = await ejecutar('Ofrecer intercambio', () => marketCon(firmante).ofrecerIntercambio(objeto.id, deseado.id))
    if (hash) alTerminar()
  }

  return (
    <Modal titulo={`Intercambiar ${objeto.nombre} #${objeto.id}`} alCerrar={alCerrar}>
      <p className="tenue">Elige el objeto que quieres a cambio:</p>
      <SelectorObjeto cuenta={cuenta} elegido={deseado} alElegir={setDeseado} />
      {deseado && <Ficha objeto={deseado} yo={cuenta} />}
      <p className="tenue">Se piden dos firmas: autorizar y ofrecer.</p>
      <div className="modal-pie">
        <button className="btn btn-sec" onClick={alCerrar}>
          Cancelar
        </button>
        <button className="btn" disabled={!deseado || ocupado} onClick={ofrecer}>
          Ofrecer intercambio
        </button>
      </div>
    </Modal>
  )
}
