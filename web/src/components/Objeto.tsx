import { useEffect, useState } from 'react'
import { aHttp, cantidadPuertas, cargarMetadatos, type Metadatos } from '../lib/ipfs'
import { NIVEL_MAXIMO, RAREZAS, eth } from '../lib/format'
import type { Objeto } from '../lib/items'
import { Direccion } from './Direccion'

function useMetadatos(uri: string) {
  const [meta, setMeta] = useState<Metadatos | null>(null)
  useEffect(() => {
    let vigente = true
    cargarMetadatos(uri).then((m) => vigente && setMeta(m))
    return () => {
      vigente = false
    }
  }, [uri])
  return meta
}

const sinTildes = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

const FORMAS = {
  espada: (
    <g transform="rotate(45 32 32)">
      <path d="M30 6 32 0 34 6V40H30Z" />
      <path d="M21 40H43V45H21Z" />
      <path d="M30 45H34V56H30Z" />
      <circle cx="32" cy="59" r="3.5" />
    </g>
  ),
  escudo: <path d="M32 4 54 12V32C54 47 44 56 32 61 20 56 10 47 10 32V12Z" />,
  armadura: <path d="M19 6 26 12H38L45 6 58 16 51 28 46 25V58H18V25L13 28 6 16Z" />,
  casco: <path fillRule="evenodd" d="M12 36C12 18 21 8 32 8S52 18 52 36V44L46 56H18L12 44ZM19 28V34H45V28Z" />,
  botas: <path d="M18 6H38V36L54 42C58 44 60 47 60 51V58H14V6Z" />,
  arco: <path d="M20 4C46 14 46 50 20 60C32 50 32 14 20 4ZM6 30H52V34H6ZM58 32 48 26V38Z" />,
  baston: (
    <g transform="rotate(35 32 32)">
      <rect x="29" y="18" width="6" height="44" />
      <circle cx="32" cy="12" r="9" />
    </g>
  ),
  anillo: <path fillRule="evenodd" d="M32 22a19 19 0 1 0 .001 0ZM32 30a11 11 0 1 1-.001 0ZM32 2 40 10 32 18 24 10Z" />,
  amuleto: <path d="M18 4 32 24 46 4H49L32 30 15 4ZM32 28C17 28 12 38 12 44A20 20 0 0 0 52 44C52 38 47 28 32 28Z" />,
  gema: <path d="M20 8H44L58 24 32 58 6 24Z" />,
}

function formaDe(nombre: string) {
  const n = sinTildes(nombre)
  if (n.includes('espada') || n.includes('daga') || n.includes('hacha')) return FORMAS.espada
  if (n.includes('escudo')) return FORMAS.escudo
  if (n.includes('armadura') || n.includes('peto')) return FORMAS.armadura
  if (n.includes('casco')) return FORMAS.casco
  if (n.includes('bota')) return FORMAS.botas
  if (n.includes('arco')) return FORMAS.arco
  if (n.includes('baston')) return FORMAS.baston
  if (n.includes('anillo')) return FORMAS.anillo
  if (n.includes('amuleto')) return FORMAS.amuleto
  return FORMAS.gema
}

/** Icono según el nombre del objeto; sirve cuando aún no hay imagen en IPFS. */
export function Icono({ nombre, rareza = 0, tam = 48 }: { nombre: string; rareza?: number; tam?: number }) {
  return (
    <span className={`arte r${rareza}`} style={{ width: tam, height: tam }}>
      <svg viewBox="0 0 64 64" width={tam * 0.62} height={tam * 0.62} fill="currentColor" aria-hidden="true">
        {formaDe(nombre)}
      </svg>
    </span>
  )
}

/** Imagen del objeto desde IPFS; si no hay, el icono del tipo. */
export function Miniatura({ objeto, tam = 48 }: { objeto: Objeto; tam?: number }) {
  const meta = useMetadatos(objeto.uri)
  const [intento, setIntento] = useState(0)
  const imagen = meta?.image && intento < cantidadPuertas() ? aHttp(meta.image, intento) : null
  if (!imagen) return <Icono nombre={objeto.nombre} rareza={objeto.rareza} tam={tam} />
  return (
    <span className={`arte r${objeto.rareza}`} style={{ width: tam, height: tam }}>
      <img src={imagen} alt="" onError={() => setIntento((n) => n + 1)} />
    </span>
  )
}

export function Rareza({ valor }: { valor: number }) {
  return <span className={`rareza r${valor}`}>{RAREZAS[valor] ?? 'Común'}</span>
}

/** Barra de nivel, como la de experiencia en un juego. */
export function Nivel({ valor }: { valor: number }) {
  return (
    <span className="nivel" title={`Nivel ${valor} de ${NIVEL_MAXIMO}`}>
      <span className="nivel-num">Nv {valor}</span>
      <span className="nivel-barra">
        <span style={{ width: `${(valor / NIVEL_MAXIMO) * 100}%` }} />
      </span>
    </span>
  )
}

/** Objeto en una línea: miniatura, nombre e identificador. Para listas. */
export function ObjetoCorto({ objeto }: { objeto: Objeto }) {
  return (
    <span className="objeto-corto">
      <Miniatura objeto={objeto} tam={36} />
      <span>
        {objeto.nombre} <span className="tenue">#{objeto.id.toString()}</span>
      </span>
    </span>
  )
}

/** Casilla del inventario. */
export function Ranura({ objeto, activa, enVenta, alElegir }: { objeto: Objeto; activa: boolean; enVenta: boolean; alElegir: () => void }) {
  return (
    <button className={`ranura r${objeto.rareza}${activa ? ' activa' : ''}`} onClick={alElegir} aria-pressed={activa}>
      <Miniatura objeto={objeto} tam={84} />
      <span className="ranura-nivel">{objeto.nivel}</span>
      {enVenta && <span className="ranura-venta">En venta</span>}
      <span className="ranura-nombre">{objeto.nombre}</span>
      <span className="ranura-id">#{objeto.id.toString()}</span>
    </button>
  )
}

/** Carta del objeto con todos sus datos. */
export function Ficha({ objeto, yo }: { objeto: Objeto; yo?: string | null }) {
  const meta = useMetadatos(objeto.uri)
  return (
    <div className={`carta r${objeto.rareza}`}>
      <div className="carta-arte">
        <Miniatura objeto={objeto} tam={112} />
      </div>
      <div className="carta-cuerpo">
        <p className="carta-rareza">
          <Rareza valor={objeto.rareza} /> · #{objeto.id.toString()}
        </p>
        <h3 className="carta-nombre">{objeto.nombre}</h3>
        <Nivel valor={objeto.nivel} />
        {meta?.description && <p className="carta-texto">{meta.description}</p>}
        <dl>
          <dt>Dueño</dt>
          <dd>
            <Direccion valor={objeto.propietario} yo={!!yo && objeto.propietario.toLowerCase() === yo.toLowerCase()} />
          </dd>
          {objeto.venta && (
            <>
              <dt>En venta</dt>
              <dd className="precio">{eth(objeto.venta.precio)}</dd>
            </>
          )}
        </dl>
      </div>
    </div>
  )
}
