import { formatEther, getAddress, isAddress } from 'ethers'
import { EXPLORADOR } from '../config'

export const RAREZAS = ['Común', 'Raro', 'Épico', 'Legendario'] as const

export function corta(direccion: string): string {
  return direccion.length > 12 ? `${direccion.slice(0, 6)}…${direccion.slice(-4)}` : direccion
}

export function mismaDireccion(a?: string | null, b?: string | null): boolean {
  return !!a && !!b && a.toLowerCase() === b.toLowerCase()
}

/** Devuelve la dirección en formato checksum o null si no es válida. */
export function direccionONull(texto: string): string | null {
  const t = texto.trim()
  return isAddress(t) ? getAddress(t) : null
}

export function eth(wei: bigint): string {
  return `${formatEther(wei)} ETH`
}

export function urlTx(hash: string): string {
  return `${EXPLORADOR}/tx/${hash}`
}

export function urlDireccion(direccion: string): string {
  return `${EXPLORADOR}/address/${direccion}`
}

export function fecha(segundos: number): string {
  return new Date(segundos * 1000).toLocaleString('es-PE')
}

/** Ícono por defecto cuando el objeto no tiene imagen en IPFS. */
export function icono(nombre: string): string {
  const n = nombre
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
  if (n.includes('espada')) return '🗡️'
  if (n.includes('escudo')) return '🛡️'
  if (n.includes('armadura')) return '🥋'
  if (n.includes('casco')) return '⛑️'
  if (n.includes('anillo')) return '💍'
  return '🎁'
}
export const NIVEL_MAXIMO = 50

/** Convierte "7" en 7n; devuelve null si el texto no es un número entero válido. */
export function aId(texto: string): bigint | null {
  const t = texto.trim().replace(/^#/, '')
  return /^\d{1,30}$/.test(t) ? BigInt(t) : null
}
