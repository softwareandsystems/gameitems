import { CONFIG } from '../config'

// Cliente del servidor del juego simulado (carpeta /server).

export interface Mision {
  id: number
  nombre: string
  descripcion: string
  tipo: 'objeto' | 'nivel'
  objeto?: string
  nivelInicial?: number
  rareza?: number
  nivelesQueSube?: number
  monedas: number
}

export interface Solicitud {
  id: number
  jugador: string
  misionId: number
  tipoId: string
  nombre: string
  nivelInicial: number
  rareza: number
  uri: string
  estado: 'pendiente' | 'creada'
  tokenId?: string
  txHash?: string
}

export interface EstadoJugador {
  monedas: number
  piedras: number
}

export interface Salud {
  ok: boolean
  items: string
  cuentaJuego: string
  cuentaJuegoTieneRol: boolean
  saldoCuentaJuego: string
  pinata: boolean
}

async function llamar<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(CONFIG.serverUrl + ruta, {
      method: cuerpo === undefined ? 'GET' : 'POST',
      headers: cuerpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    })
  } catch {
    throw new Error('No se pudo contactar al servidor del juego. ¿Está encendido? (server: npm run dev)')
  }
  const datos = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error((datos as { error?: string }).error || `Error ${r.status} del servidor`)
  return datos as T
}

export const servidor = {
  salud: () => llamar<Salud>('/api/salud'),
  misiones: () => llamar<{ misiones: Mision[]; precioPiedra: number; nivelesPorPiedra: number }>('/api/misiones'),
  jugador: (direccion: string) => llamar<EstadoJugador>(`/api/jugador/${direccion}`),
  solicitudes: () => llamar<{ solicitudes: Solicitud[] }>('/api/solicitudes'),
  completarMision: (cuerpo: Record<string, unknown>) =>
    llamar<{ mensaje: string; solicitud?: Solicitud; txHash?: string; nivelNuevo?: number }>('/api/misiones/completar', cuerpo),
  confirmarSolicitud: (id: number, txHash: string) => llamar<{ solicitud: Solicitud }>(`/api/solicitudes/${id}/confirmar`, { txHash }),
  comprarPiedra: (jugador: string) => llamar<{ mensaje: string }>('/api/tienda/comprar-piedra', { jugador }),
  usarPiedra: (cuerpo: Record<string, unknown>) =>
    llamar<{ mensaje: string; txHash: string; nivelAnterior: number; nivelNuevo: number }>('/api/piedras/usar', cuerpo),
}
