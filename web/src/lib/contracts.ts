import { Contract, FallbackProvider, JsonRpcProvider, Network, type ContractRunner, type EventLog, type Provider } from 'ethers'
import { ARENA_ABI, ITEMS_ABI, MARKET_ABI, MISIONES_ABI } from '../abi'
import { CHAIN_ID, CONFIG } from '../config'

const red = Network.from(CHAIN_ID)

/**
 * Proveedor de solo lectura. Si hay varias URLs en VITE_RPC_URLS se usa un FallbackProvider,
 * de modo que la web no dependa de un único nodo.
 */
function crearProveedor(): Provider {
  const proveedores = CONFIG.rpcUrls.map((url) => new JsonRpcProvider(url, red, { staticNetwork: red }))
  if (proveedores.length === 1) return proveedores[0]
  return new FallbackProvider(proveedores, red, { quorum: 1 })
}

export const lectura = crearProveedor()

export const itemsLectura = new Contract(CONFIG.items, ITEMS_ABI, lectura)
export const marketLectura = new Contract(CONFIG.market, MARKET_ABI, lectura)
export const arenaLectura = new Contract(CONFIG.arena, ARENA_ABI, lectura)
export const misionesLectura = new Contract(CONFIG.misiones, MISIONES_ABI, lectura)

export const itemsCon = (runner: ContractRunner) => new Contract(CONFIG.items, ITEMS_ABI, runner)
export const marketCon = (runner: ContractRunner) => new Contract(CONFIG.market, MARKET_ABI, runner)
export const arenaCon = (runner: ContractRunner) => new Contract(CONFIG.arena, ARENA_ABI, runner)
export const misionesCon = (runner: ContractRunner) => new Contract(CONFIG.misiones, MISIONES_ABI, runner)

/**
 * Busca eventos por tramos para no exceder el límite de bloques de los nodos públicos.
 * Parte del bloque de despliegue (VITE_DEPLOY_BLOCK); si no está configurado, mira los últimos 200 000 bloques.
 */
export async function buscarEventos(contrato: Contract, filtro: Parameters<Contract['queryFilter']>[0], bloqueInicial = CONFIG.deployBlock): Promise<EventLog[]> {
  const ultimo = await lectura.getBlockNumber()
  let desde = bloqueInicial || Math.max(0, ultimo - 200_000)
  let paso = 20_000
  const resultado: EventLog[] = []
  while (desde <= ultimo) {
    const hasta = Math.min(desde + paso - 1, ultimo)
    try {
      const eventos = await contrato.queryFilter(filtro, desde, hasta)
      for (const e of eventos) if ('args' in e) resultado.push(e as EventLog)
      desde = hasta + 1
    } catch (error) {
      if (paso <= 500) throw error
      paso = Math.floor(paso / 2) // el nodo rechazó el rango: reintenta con uno más chico
    }
  }
  return resultado
}

const bloques = new Map<number, number>()
export async function marcaDeTiempo(bloque: number): Promise<number> {
  const guardado = bloques.get(bloque)
  if (guardado) return guardado
  const b = await lectura.getBlock(bloque)
  const t = b?.timestamp ?? 0
  bloques.set(bloque, t)
  return t
}
