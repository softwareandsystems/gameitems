import { CONFIG } from '../config'

export interface Metadatos {
  name?: string
  description?: string
  image?: string
}

/** Puertas de enlace a IPFS en orden de prueba: la configurada (por ejemplo la de Pinata) y dos abiertas de respaldo. */
const PUERTAS = [...new Set([CONFIG.ipfsGateway, 'https://gateway.pinata.cloud/ipfs/', 'https://ipfs.io/ipfs/'])]

export function cantidadPuertas(): number {
  return PUERTAS.length
}

/** Convierte ipfs://... en una URL que el navegador pueda abrir, usando la puerta número `intento`. */
export function aHttp(uri: string, intento = 0): string {
  if (uri.startsWith('ipfs://')) return PUERTAS[Math.min(intento, PUERTAS.length - 1)] + uri.slice('ipfs://'.length)
  return uri
}

const cache = new Map<string, Promise<Metadatos | null>>()

async function descargar(url: string): Promise<Metadatos | null> {
  const control = new AbortController()
  const limite = setTimeout(() => control.abort(), 6000)
  try {
    const r = await fetch(url, { signal: control.signal })
    return r.ok ? ((await r.json()) as Metadatos) : null
  } catch {
    return null
  } finally {
    clearTimeout(limite)
  }
}

/** Lee el JSON del objeto desde IPFS. Si ninguna puerta responde devuelve null: el contrato no depende de esto. */
export function cargarMetadatos(uri: string): Promise<Metadatos | null> {
  if (!uri) return Promise.resolve(null)
  let promesa = cache.get(uri)
  if (!promesa) {
    promesa = (async () => {
      for (let i = 0; i < PUERTAS.length; i++) {
        const m = await descargar(aHttp(uri, i))
        if (m) return m
      }
      return null
    })()
    cache.set(uri, promesa)
  }
  return promesa
}
