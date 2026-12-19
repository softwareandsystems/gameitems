import type { ReactNode } from 'react'
import { Direccion } from '../../components/Direccion'
import { CONFIG, hay } from '../../config'
import { useRoles } from '../../lib/roles'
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

  return (
    <>
      <h2>Contratos</h2>
      <div className="tabla-marco">
        <table className="tabla tabla-datos">
          <tbody>
            <Fila nombre="GameItems">{hay.items ? <Direccion valor={CONFIG.items} /> : <Si ok={false} no="Sin configurar" />}</Fila>
            <Fila nombre="Marketplace">{hay.market ? <Direccion valor={CONFIG.market} /> : <Si ok={false} no="Sin configurar" />}</Fila>
            <Fila nombre="Misiones (el juego)">{hay.misiones ? <Direccion valor={CONFIG.misiones} /> : <Si ok={false} no="Sin configurar" />}</Fila>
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
    </>
  )
}
