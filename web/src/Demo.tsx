import { useState } from 'react'
import { Direccion } from './components/Direccion'
import { Ficha, Icono, Ranura } from './components/Objeto'
import { RAREZAS } from './lib/format'
import type { Objeto } from './lib/items'

/** Pantalla de demostración con datos inventados: no usa MetaMask ni contratos. */

const YO = '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC'
const OTRO = '0x90F79bf6EB2c4f870365E785982E1f101E93b906'

const objeto = (id: number, nombre: string, nivel: number, rareza: number, venta = false): Objeto => ({
  id: BigInt(id),
  tipoId: 1n,
  nombre,
  nivel,
  rareza,
  uri: '',
  propietario: YO,
  venta: venta ? { vendedor: YO, precio: 50000000000000000n } : null,
})

const OBJETOS = [
  objeto(1, 'Espada del Dragón', 10, 3),
  objeto(2, 'Escudo de Hielo', 5, 2),
  objeto(3, 'Armadura Dorada', 8, 2, true),
  objeto(4, 'Espada del Dragón', 3, 0),
  objeto(5, 'Escudo de Hielo', 20, 1),
]

const MISIONES = [
  { nombre: 'Cueva del Dragón', objeto: 'Espada del Dragón', rareza: 3, nivel: 10 },
  { nombre: 'Glaciar Eterno', objeto: 'Escudo de Hielo', rareza: 2, nivel: 5 },
  { nombre: 'Fortaleza Dorada', objeto: 'Armadura Dorada', rareza: 2, nivel: 8 },
]

type Pagina = 'mochila' | 'misiones' | 'arena' | 'solicitudes'

const MENU_JUGADOR: { id: Pagina; etiqueta: string }[] = [
  { id: 'mochila', etiqueta: 'Mochila' },
  { id: 'misiones', etiqueta: 'Misiones' },
  { id: 'arena', etiqueta: 'Arena' },
]

export default function Demo() {
  const [admin, setAdmin] = useState(false)
  const [pagina, setPagina] = useState<Pagina>('mochila')
  const [sel, setSel] = useState(1n)
  const elegido = OBJETOS.find((o) => o.id === sel) ?? OBJETOS[0]

  function cambiarVista(a: boolean) {
    setAdmin(a)
    setPagina(a ? 'solicitudes' : 'mochila')
  }

  const menu = admin ? [{ id: 'solicitudes' as Pagina, etiqueta: 'Solicitudes' }] : MENU_JUGADOR
  const titulo = { mochila: 'Mochila', misiones: 'Misiones y mercader', arena: 'La Arena', solicitudes: 'Recompensas por entregar' }[pagina]

  return (
    <div className={`app ${admin ? 'app-admin' : 'app-jugador'}`}>
      <aside className="lateral">
        <div className="marca">
          <strong>GameItems</strong>
          <span>{admin ? 'Sala del Maestro' : 'Reino de Sepolia'}</span>
        </div>
        <nav aria-label="Secciones">
          <div className="grupo">
            <p>{admin ? 'Sala del Maestro' : 'Aventurero'}</p>
            {menu.map((m) => (
              <a key={m.id} href="#demo" className={m.id === pagina ? 'activo' : ''} onClick={() => setPagina(m.id)}>
                {m.etiqueta}
              </a>
            ))}
          </div>
        </nav>
        <div className="lateral-pie">
          <span>Datos de ejemplo</span>
        </div>
      </aside>

      <div className="principal">
        <header className="barra">
          <h1>{titulo}</h1>
          <div className="barra-der">
            <div className="selector" role="group" aria-label="Vista">
              <button className={!admin ? 'on' : ''} onClick={() => cambiarVista(false)}>
                Jugador
              </button>
              <button className={admin ? 'on' : ''} onClick={() => cambiarVista(true)}>
                Administrador
              </button>
            </div>
            <span className="cuenta">
              0x3C44…93BC<em>demo</em>
            </span>
          </div>
        </header>
        <main>
          {pagina === 'mochila' && (
            <>
              <div className="barra-herramientas">
                <h2>{OBJETOS.length} objetos en la mochila</h2>
              </div>
              <div className="mochila">
                <div className="rejilla">
                  {OBJETOS.map((o) => (
                    <Ranura key={o.id.toString()} objeto={o} activa={o.id === elegido.id} enVenta={!!o.venta} alElegir={() => setSel(o.id)} />
                  ))}
                </div>
                <aside className="detalle">
                  <Ficha objeto={elegido} yo={YO} />
                  <div className="detalle-acciones">
                    <button className="btn">Transferir</button>
                    <button className="btn">Intercambiar</button>
                    <button className="btn">Vender</button>
                  </div>
                </aside>
              </div>
            </>
          )}

          {pagina === 'misiones' && (
            <>
              <div className="monedero">
                <span className="moneda">
                  <i className="oro" /> 50 <small>monedas</small>
                </span>
                <span className="moneda">
                  <i className="piedra" /> 1 <small>piedras moradas</small>
                </span>
              </div>
              <h2>Tablón de misiones</h2>
              <div className="misiones">
                {MISIONES.map((m) => (
                  <article className="mision" key={m.nombre}>
                    <h3>{m.nombre}</h3>
                    <div className="mision-premio">
                      <Icono nombre={m.objeto} rareza={m.rareza} tam={52} />
                      <p>
                        <strong>{m.objeto}</strong>
                        <span className={`rareza r${m.rareza}`}>
                          {RAREZAS[m.rareza]} · nivel {m.nivel}
                        </span>
                      </p>
                    </div>
                    <button className="btn">Completar misión</button>
                  </article>
                ))}
              </div>
            </>
          )}

          {pagina === 'arena' && (
            <div className="portal">
              <Icono nombre="Espada del Dragón" rareza={3} tam={64} />
              <div>
                <p className="tenue">Para cruzar el portal necesitas</p>
                <p className="portal-req">Espada del Dragón · nivel 12+</p>
              </div>
            </div>
          )}

          {pagina === 'solicitudes' && (
            <>
              <h2>Pendientes</h2>
              <div className="tabla-marco">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>N.º</th>
                      <th>Jugador</th>
                      <th>Objeto</th>
                      <th>Nivel</th>
                      <th>Rareza</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>1</td>
                      <td>
                        <Direccion valor={YO} />
                      </td>
                      <td>Escudo de Hielo</td>
                      <td>5</td>
                      <td>Épico</td>
                      <td className="acciones">
                        <button className="btn btn-s">Firmar y crear</button>
                      </td>
                    </tr>
                    <tr>
                      <td>2</td>
                      <td>
                        <Direccion valor={OTRO} />
                      </td>
                      <td>Espada del Dragón</td>
                      <td>10</td>
                      <td>Legendario</td>
                      <td className="acciones">
                        <button className="btn btn-s">Firmar y crear</button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  )
}
