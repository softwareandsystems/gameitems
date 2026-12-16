import { itemsLectura, marketLectura } from './contracts'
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
