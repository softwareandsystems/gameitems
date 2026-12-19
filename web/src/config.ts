import { ZeroAddress, isAddress } from 'ethers'

const env = import.meta.env

function direccion(valor: string | undefined): string {
  return valor && isAddress(valor) ? valor : ZeroAddress
}

export const CHAIN_ID = 11155111 // Sepolia
export const CHAIN_ID_HEX = '0xaa36a7'
export const EXPLORADOR = 'https://sepolia.etherscan.io'

export const CONFIG = {
  items: direccion(env.VITE_ITEMS_ADDRESS),
  market: direccion(env.VITE_MARKET_ADDRESS),
  arena: direccion(env.VITE_ARENA_ADDRESS),
  serverUrl: (env.VITE_SERVER_URL || 'http://localhost:3001').replace(/\/+$/, ''),
  rpcUrls: (((env.VITE_RPC_URLS as string | undefined) || 'https://ethereum-sepolia-rpc.publicnode.com').split(',') as string[])
    .map((u) => u.trim())
    .filter(Boolean),
  /** Bloque en que se desplegó GameItems: desde ahí se buscan los eventos. */
  deployBlock: Number(env.VITE_DEPLOY_BLOCK || 0),
  ipfsGateway: (env.VITE_IPFS_GATEWAY || 'https://gateway.pinata.cloud/ipfs/').replace(/\/?$/, '/'),
}

export const hay = {
  items: CONFIG.items !== ZeroAddress,
  market: CONFIG.market !== ZeroAddress,
  arena: CONFIG.arena !== ZeroAddress,
}
