import { BrowserProvider, type JsonRpcSigner } from 'ethers'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { CHAIN_ID, CHAIN_ID_HEX } from '../config'
import { mensajeError } from './errores'

interface Wallet {
  hayMetaMask: boolean
  cuenta: string | null
  redCorrecta: boolean
  error: string | null
  conectar: () => Promise<void>
  /** Cierra la sesión en la página (MetaMask sigue conectada, pero la web ya no la usa). */
  salir: () => void
  cambiarASepolia: () => Promise<void>
  /** Devuelve el firmante de MetaMask; falla si no hay wallet o si no está en Sepolia. */
  obtenerFirmante: () => Promise<JsonRpcSigner>
}

const SALIO = 'gameitems.salio'
const Contexto = createContext<Wallet | null>(null)

export function WalletProvider({ children }: { children: ReactNode }) {
  const [cuenta, setCuenta] = useState<string | null>(null)
  const [chainId, setChainId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const eth = window.ethereum

  // Al abrir la página: si MetaMask ya estaba autorizada, recupera la cuenta sin pedir permiso de nuevo.
  useEffect(() => {
    if (!eth) return
    if (localStorage.getItem(SALIO) !== '1') {
      eth
        .request({ method: 'eth_accounts' })
        .then((c) => setCuenta((c as string[])[0] ?? null))
        .catch(() => undefined)
    }
    eth
      .request({ method: 'eth_chainId' })
      .then((id) => setChainId(parseInt(id as string, 16)))
      .catch(() => undefined)

    const alCambiarCuentas = (cuentas: string[]) => {
      if (localStorage.getItem(SALIO) !== '1') setCuenta(cuentas[0] ?? null)
    }
    const alCambiarRed = (id: string) => setChainId(parseInt(id, 16))
    eth.on('accountsChanged', alCambiarCuentas)
    eth.on('chainChanged', alCambiarRed)
    return () => {
      eth.removeListener('accountsChanged', alCambiarCuentas)
      eth.removeListener('chainChanged', alCambiarRed)
    }
  }, [eth])

  const conectar = useCallback(async () => {
    if (!eth) {
      setError('MetaMask no está instalado.')
      return
    }
    try {
      setError(null)
      const cuentas = (await eth.request({ method: 'eth_requestAccounts' })) as string[]
      localStorage.removeItem(SALIO)
      setCuenta(cuentas[0] ?? null)
    } catch (e) {
      setError(mensajeError(e))
    }
  }, [eth])

  const salir = useCallback(() => {
    localStorage.setItem(SALIO, '1')
    setCuenta(null)
  }, [])

  const cambiarASepolia = useCallback(async () => {
    if (!eth) return
    try {
      setError(null)
      await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN_ID_HEX }] })
    } catch (e) {
      // 4902: MetaMask no conoce la red; se la agregamos.
      if ((e as { code?: number }).code === 4902) {
        await eth.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: CHAIN_ID_HEX,
              chainName: 'Sepolia',
              nativeCurrency: { name: 'Sepolia ETH', symbol: 'ETH', decimals: 18 },
              rpcUrls: ['https://ethereum-sepolia-rpc.publicnode.com'],
              blockExplorerUrls: ['https://sepolia.etherscan.io'],
            },
          ],
        })
      } else {
        setError(mensajeError(e))
      }
    }
  }, [eth])

  const obtenerFirmante = useCallback(async () => {
    if (!eth) throw new Error('MetaMask no está instalado.')
    if (!cuenta) throw new Error('Primero conecta tu wallet.')
    if (chainId !== CHAIN_ID) throw new Error('Cambia MetaMask a la red Sepolia.')
    return new BrowserProvider(eth).getSigner()
  }, [eth, cuenta, chainId])

  const valor = useMemo<Wallet>(
    () => ({
      hayMetaMask: !!eth,
      cuenta,
      redCorrecta: chainId === CHAIN_ID,
      error,
      conectar,
      salir,
      cambiarASepolia,
      obtenerFirmante,
    }),
    [eth, cuenta, chainId, error, conectar, salir, cambiarASepolia, obtenerFirmante],
  )

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useWallet(): Wallet {
  const c = useContext(Contexto)
  if (!c) throw new Error('useWallet debe usarse dentro de WalletProvider')
  return c
}
