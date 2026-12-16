/// <reference types="vite/client" />

interface ProveedorEthereum {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>
  on(evento: string, manejador: (...args: any[]) => void): void
  removeListener(evento: string, manejador: (...args: any[]) => void): void
}

interface Window {
  ethereum?: ProveedorEthereum
}
