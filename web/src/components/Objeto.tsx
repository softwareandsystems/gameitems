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
  gema: <path d="M20 8H44L58 24 32 58 6 24Z" />,
}

function formaDe(nombre: string) {
  const n = sinTildes(nombre)
  if (n.includes('espada') || n.includes('daga') || n.includes('hacha')) return FORMAS.espada
  if (n.includes('escudo')) return FORMAS.escudo
  if (n.includes('armadura') || n.includes('casco') || n.includes('peto')) return FORMAS.armadura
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
