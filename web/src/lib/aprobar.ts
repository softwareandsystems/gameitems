import type { ContractTransactionResponse, Signer } from 'ethers'
import { itemsCon, itemsLectura } from './contracts'

/**
 * El contrato de intercambios y ventas solo puede mover un objeto si su dueño lo autorizó antes.
 * Si ya está autorizado no se pide otra firma. Devuelve false si el jugador rechazó o falló.
 */
export async function autorizarObjeto(
  ejecutar: (etiqueta: string, accion: () => Promise<ContractTransactionResponse>) => Promise<string | null>,
  firmante: Signer,
  tokenId: bigint,
  operador: string,
): Promise<boolean> {
  const aprobado: string = await itemsLectura.getApproved(tokenId)
  if (aprobado.toLowerCase() === operador.toLowerCase()) return true
  const hash = await ejecutar(`Autorizar el objeto #${tokenId} al contrato`, () => itemsCon(firmante).approve(operador, tokenId))
  return hash !== null
}
