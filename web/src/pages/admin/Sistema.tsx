import type { ReactNode } from 'react'
import { formatEther } from 'ethers'
import { Direccion } from '../../components/Direccion'
import { Cargando } from '../../components/Estado'
import { CONFIG, hay } from '../../config'
import { useRoles } from '../../lib/roles'
import { servidor } from '../../lib/servidor'
import { useCarga } from '../../lib/useCarga'
import { useWallet } from '../../lib/wallet'

function Fila({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <tr>
      <th scope="row">{nombre}</th>
      <td>{children}</td>
    </tr>
  )
}

const Si = ({ ok, si = 'Sí', no = 'No' }: { ok: boolean; si?: string; no?: string }) => <span className={ok ? 'estado-ok' : 'error-campo'}>{ok ? si : no}</span>

export default function Sistema() {
  const { cuenta, redCorrecta } = useWallet()
  const { esAdmin, esJuego } = useRoles()
  const { datos: salud, cargando, error } = useCarga(() => servidor.salud(), [])

  return (
    <>
      <h2>Contratos</h2>
      <div className="tabla-marco">
        <table className="tabla tabla-datos">
          <tbody>
            <Fila nombre="GameItems">{hay.items ? <Direccion valor={CONFIG.items} /> : <Si ok={false} no="Sin configurar" />}</Fila>
            <Fila nombre="Marketplace">{hay.market ? <Direccion valor={CONFIG.market} /> : <Si ok={false} no="Sin configurar" />}</Fila>
            <Fila nombre="Arena">{hay.arena ? <Direccion valor={CONFIG.arena} /> : <Si ok={false} no="Sin configurar" />}</Fila>
            <Fila nombre="Red">
              <Si ok={redCorrecta} si="Sepolia" no="MetaMask no está en Sepolia" />
            </Fila>
          </tbody>
        </table>
      </div>

      <h2>Cuenta conectada</h2>
      <div className="tabla-marco">
        <table className="tabla tabla-datos">
          <tbody>
            <Fila nombre="Dirección">{cuenta ? <Direccion valor={cuenta} /> : '—'}</Fila>
            <Fila nombre="Es administrador">
              <Si ok={esAdmin} />
            </Fila>
            <Fila nombre="Es cuenta de juego">
              <Si ok={esJuego} />
            </Fila>
          </tbody>
        </table>
      </div>

      <h2>Servidor del juego</h2>
      {cargando && !salud && <Cargando />}
      {error && <p className="error-campo">{error}</p>}
      {salud && (
        <div className="tabla-marco">
          <table className="tabla tabla-datos">
            <tbody>
              <Fila nombre="Dirección">{CONFIG.serverUrl}</Fila>
              <Fila nombre="Cuenta del juego">
                <Direccion valor={salud.cuentaJuego} />
              </Fila>
              <Fila nombre="Está autorizada">
                <Si ok={salud.cuentaJuegoTieneRol} />
              </Fila>
              <Fila nombre="Saldo">{Number(formatEther(salud.saldoCuentaJuego)).toFixed(4)} ETH</Fila>
              <Fila nombre="Pinata (IPFS)">
                <Si ok={salud.pinata} si="Activo" no="Sin PINATA_JWT" />
              </Fila>
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
