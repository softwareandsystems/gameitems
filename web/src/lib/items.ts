import { buscarEventos, itemsLectura, marketLectura } from './contracts'
import { hay } from '../config'

export interface Objeto {
  id: bigint
  tipoId: bigint
  nombre: string
  nivel: number
  rareza: number
  uri: string
  propietario: string
  venta: { vendedor: string; precio: bigint } | null
}

export async function cargarObjeto(id: bigint): Promise<Objeto> {
  const [atributos, uri, propietario, venta] = await Promise.all([
    itemsLectura.obtenerAtributos(id),
    itemsLectura.tokenURI(id) as Promise<string>,
    itemsLectura.ownerOf(id) as Promise<string>,
    hay.market ? marketLectura.ventas(id) : Promise.resolve(null),
  ])
  const hayVenta = venta && venta.vendedor !== '0x0000000000000000000000000000000000000000' && venta.vendedor === propietario
  return {
    id,
    tipoId: atributos.tipoId,
    nombre: atributos.nombre,
    nivel: Number(atributos.nivel),
    rareza: Number(atributos.rareza),
    uri,
    propietario,
    venta: hayVenta ? { vendedor: venta.vendedor, precio: venta.precio } : null,
  }
}

export async function objetosDe(direccion: string): Promise<Objeto[]> {
  const ids: bigint[] = await itemsLectura.tokensDe(direccion)
  return Promise.all(ids.map(cargarObjeto))
}

export interface TipoInfo {
  id: bigint
  nombre: string
  tope: bigint
  creados: bigint
}

export async function cargarTipos(): Promise<TipoInfo[]> {
  const total: bigint = await itemsLectura.totalTipos()
  const tipos: TipoInfo[] = []
  for (let i = 1n; i <= total; i++) {
    const t = await itemsLectura.tipo(i)
    tipos.push({ id: i, nombre: t.nombre, tope: t.tope, creados: t.creados })
  }
  return tipos
}

/**
 * Todos los objetos creados, del más nuevo al más viejo. El contrato numera los objetos 1, 2, 3…
 * sin huecos, así que el total es la suma de lo creado en cada tipo (máximo 200, para no saturar el nodo).
 */
export async function cargarTodos(): Promise<Objeto[]> {
  const tipos = await cargarTipos()
  const total = tipos.reduce((suma, t) => suma + Number(t.creados), 0)
  const ids = Array.from({ length: Math.min(total, 200) }, (_, i) => BigInt(total - i))
  const lista: Objeto[] = []
  for (let i = 0; i < ids.length; i += 10) {
    lista.push(...(await Promise.all(ids.slice(i, i + 10).map(cargarObjeto))))
  }
  return lista
}

/** Objetos que están a la venta ahora: se parte de los eventos de publicación y se confirma en el contrato. */
export async function ventasActivas(): Promise<Objeto[]> {
  const eventos = await buscarEventos(marketLectura, marketLectura.filters.VentaPublicada())
  const ids = [...new Set(eventos.map((e) => (e.args.tokenId as bigint).toString()))]
  const objetos = await Promise.all(ids.map((id) => cargarObjeto(BigInt(id)).catch(() => null)))
  return objetos.filter((o): o is Objeto => !!o && !!o.venta).sort((a, b) => Number(b.id - a.id))
}
