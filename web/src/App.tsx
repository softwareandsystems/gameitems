import { useEffect, useState, type ReactNode } from 'react'
import { CONFIG, hay } from './config'
import { corta, urlDireccion } from './lib/format'
import Demo from './Demo'
import { useRoles } from './lib/roles'
import { useWallet } from './lib/wallet'
import Arena from './pages/Arena'
import Comprar from './pages/Comprar'
import Consultar from './pages/Consultar'
import Intercambios from './pages/Intercambios'
import Inventario from './pages/Inventario'
import Juego from './pages/Juego'
import Juegos from './pages/admin/Juegos'
import Misiones from './pages/admin/Misiones'
import Sistema from './pages/admin/Sistema'
import Solicitudes from './pages/admin/Solicitudes'
import Tipos from './pages/admin/Tipos'

const GLIFOS: Record<string, string> = {
  inventario: 'M6 7V5a4 4 0 0 1 8 0v2M4 7h12l1 11H3Z',
  intercambios: 'M3 7h13l-3-3M17 13H4l3 3',
  comprar: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM10 6v8M8 8.5h3a1.5 1.5 0 0 1 0 3H8',
  consultar: 'M9 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM13.5 13.5 18 18',
  juego: 'M5 3h10v14H5ZM8 7h4M8 10h4M8 13h3',
  arena: 'M4 16 14 4M16 16 6 4M3 14l3 3M17 14l-3 3',
  solicitudes: 'M5 2h10v16H5ZM8 6h4M8 9h4M9 14a2 2 0 1 0 2 0',
  misiones: 'M3 16 8 5l4 7 2-3 3 7ZM3 16h14',
  tipos: 'M3 8h11l3 3H3ZM6 8V5h8v3M7 11v5M13 11v5',
  juegos: 'M3 7h14v8H3ZM7 11h2M6 10v2M13 10h.01M15 12h.01',
  sistema: 'M10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM10 2v3M10 15v3M2 10h3M15 10h3M4.5 4.5l2 2M13.5 13.5l2 2M4.5 15.5l2-2M13.5 6.5l2-2',
}

function Glifo({ id }: { id: string }) {
  return (
    <svg className="glifo" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={GLIFOS[id]} />
    </svg>
  )
}

interface Pagina {
  id: string
  etiqueta: string
  titulo: string
  vista: ReactNode
  /** Disponible sin billetera conectada. */
  publica?: boolean
}

interface Grupo {
  nombre: string
  paginas: Pagina[]
}

const JUGADOR: Grupo[] = [
  {
    nombre: 'Aventurero',
    paginas: [
      { id: 'inventario', etiqueta: 'Mochila', titulo: 'Mochila', vista: <Inventario /> },
      { id: 'intercambios', etiqueta: 'Intercambios', titulo: 'Intercambios', vista: <Intercambios /> },
      { id: 'comprar', etiqueta: 'Mercado', titulo: 'Mercado de objetos', vista: <Comprar /> },
    ],
  },
  {
    nombre: 'Explorar',
    paginas: [{ id: 'consultar', etiqueta: 'Explorar objetos', titulo: 'Objetos del reino', vista: <Consultar />, publica: true }],
  },
  {
    nombre: 'Mundo',
    paginas: [
      { id: 'juego', etiqueta: 'Misiones', titulo: 'Misiones y mercader', vista: <Juego /> },
      { id: 'arena', etiqueta: 'Arena', titulo: 'La Arena', vista: <Arena /> },
    ],
  },
]

const ADMIN: Grupo[] = [
  {
    nombre: 'Sala del Maestro',
    paginas: [
      { id: 'solicitudes', etiqueta: 'Entregas', titulo: 'Premios entregados por el contrato', vista: <Solicitudes /> },
      { id: 'misiones', etiqueta: 'Misiones', titulo: 'Puesta a punto del juego', vista: <Misiones /> },
      { id: 'tipos', etiqueta: 'Forja', titulo: 'Forja de objetos', vista: <Tipos /> },
      { id: 'juegos', etiqueta: 'Juegos', titulo: 'Cuentas de juego', vista: <Juegos /> },
      { id: 'sistema', etiqueta: 'Sistema', titulo: 'Estado del sistema', vista: <Sistema /> },
    ],
  },
]

const hashActual = () => window.location.hash.replace('#', '')

export default function App() {
  const { cuenta, redCorrecta, salir, cambiarASepolia, error } = useWallet()
  const { esAdmin, esJuego, cargado, modo, vista, elegirModo } = useRoles()
  const [ruta, setRuta] = useState(hashActual)

  useEffect(() => {
    const alCambiar = () => setRuta(hashActual())
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])

  const grupos = vista === 'admin' ? ADMIN : JUGADOR
  const todas = grupos.flatMap((g) => g.paginas)
  const paginaPorDefecto = vista === 'admin' ? todas[0] : (todas.find((p) => p.publica && !cuenta) ?? todas[0])
  const pagina = todas.find((p) => p.id === ruta) ?? paginaPorDefecto

  function cerrarSesion() {
    salir()
    elegirModo(null)
    window.location.hash = ''
  }

  if (!hay.items) return ruta === 'demo' ? <Demo /> : <Inicio />

  // Sin sesión: pantalla de entrada (solo «Explorar objetos» es público).
  const publica = ruta === 'consultar'
  if (!cuenta || !modo) return publica ? <Explorar /> : <Entrada />
  if (cuenta && modo === 'admin' && cargado && !esAdmin) return <Denegado cuenta={cuenta} />

  return (
    <div className={`app app-${vista}`}>
      <aside className="lateral">
        <div className="marca">
          <strong>GameItems</strong>
          <span>{vista === 'admin' ? 'Sala del Maestro' : 'Reino de Sepolia'}</span>
        </div>
        <nav aria-label="Secciones">
          {grupos.map((g) => (
            <div className="grupo" key={g.nombre}>
              <p>{g.nombre}</p>
              {g.paginas.map((p) => (
                <a key={p.id} href={`#${p.id}`} className={p.id === pagina.id ? 'activo' : ''}>
                  <Glifo id={p.id} />
                  {p.etiqueta}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="lateral-pie">
          {hay.items ? (
            <a href={urlDireccion(CONFIG.items)} target="_blank" rel="noreferrer">
              Contrato {corta(CONFIG.items)}
            </a>
          ) : (
            <span>Contrato sin configurar</span>
          )}
        </div>
      </aside>

      <div className="principal">
        <header className="barra">
          <h1>{pagina.titulo}</h1>
          <div className="barra-der">
            {cuenta && !redCorrecta && (
              <button className="btn btn-aviso" onClick={cambiarASepolia}>
                Cambiar a Sepolia
              </button>
            )}
            {cuenta ? (
              <>
                <span className="cuenta" title={cuenta}>
                  {corta(cuenta)}
                  {vista === 'admin' && <em>administrador</em>}
                  {vista === 'jugador' && esJuego && <em>cuenta de juego</em>}
                </span>
                <button className="btn btn-sec btn-s" onClick={cerrarSesion}>
                  Salir
                </button>
              </>
            ) : (
              <button className="btn" onClick={cerrarSesion}>
                Entrar
              </button>
            )}
          </div>
        </header>
        {error && <p className="franja-error">{error}</p>}
        <main>{pagina.vista}</main>
      </div>
    </div>
  )
}

/** Exploración pública: solo los objetos, sin menú lateral. */
function Explorar() {
  return (
    <div className="publico">
      <header className="barra">
        <h1>Objetos del reino</h1>
        <a className="btn" href="#">
          Entrar
        </a>
      </header>
      <main>
        <Consultar />
      </main>
    </div>
  )
}

/** Lo que ve cualquier persona si el proyecto aún no está conectado a los contratos. */
function Inicio() {
  return (
    <div className="inicio">
      <h1>GameItems</h1>
      <p>Todavía no está conectado a la red de pruebas.</p>
      <p className="tenue">Falta que el equipo despliegue los contratos y complete la configuración.</p>
      <a className="btn" href="#demo">
        Ver una demostración
      </a>
    </div>
  )
}

/** Pantalla de entrada: se elige el acceso y se conecta la billetera. */
function Entrada() {
  const { hayMetaMask, conectar, error } = useWallet()
  const { elegirModo } = useRoles()

  async function entrar(m: 'jugador' | 'admin') {
    elegirModo(m)
    await conectar()
  }

  return (
    <div className="inicio">
      <h1>GameItems</h1>
      <p className="tenue">Entra con tu billetera de MetaMask.</p>
      <div className="puertas">
        <button className="puerta" disabled={!hayMetaMask} onClick={() => entrar('jugador')}>
          <strong>Jugador</strong>
          <span>Tu mochila, misiones, Arena e intercambios.</span>
        </button>
        <button className="puerta puerta-admin" disabled={!hayMetaMask} onClick={() => entrar('admin')}>
          <strong>Administrador</strong>
          <span>Solo la cuenta administradora del contrato.</span>
        </button>
      </div>
      {!hayMetaMask && <p className="error-campo">Instala MetaMask para entrar.</p>}
      {error && <p className="error-campo">{error}</p>}
      <a href="#consultar">Explorar los objetos sin entrar</a>
    </div>
  )
}

/** Alguien eligió «Administrador» con una cuenta que no lo es. */
function Denegado({ cuenta }: { cuenta: string }) {
  const { salir } = useWallet()
  const { elegirModo } = useRoles()
  return (
    <div className="inicio">
      <h1>Acceso denegado</h1>
      <p>La cuenta {corta(cuenta)} no es la administradora del contrato.</p>
      <div className="puertas">
        <button className="btn" onClick={() => elegirModo('jugador')}>
          Entrar como jugador
        </button>
        <button
          className="btn btn-sec"
          onClick={() => {
            salir()
            elegirModo(null)
          }}
        >
          Cambiar de cuenta
        </button>
      </div>
    </div>
  )
}
