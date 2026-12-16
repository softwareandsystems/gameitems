// Convierte los errores de ethers / MetaMask en mensajes claros para el jugador.

const POR_NOMBRE: Record<string, string> = {
  OwnableUnauthorizedAccount: 'Solo la cuenta administradora puede hacer esto.',
  ERC721InsufficientApproval: 'El contrato no está autorizado para mover ese objeto. Autorízalo primero.',
  ERC721IncorrectOwner: 'No eres el propietario de ese objeto.',
  ERC721NonexistentToken: 'Ese objeto no existe.',
  ERC721InvalidReceiver: 'La dirección de destino no puede recibir objetos.',
}

export function mensajeError(e: unknown): string {
  const err = e as {
    code?: string
    reason?: string
    shortMessage?: string
    message?: string
    revert?: { name?: string }
    info?: { error?: { message?: string } }
  }
  if (err?.code === 'ACTION_REJECTED') return 'Rechazaste la operación en MetaMask.'
  if (err?.revert?.name && POR_NOMBRE[err.revert.name]) return POR_NOMBRE[err.revert.name]
  if (err?.reason) return err.reason
  if (err?.code === 'INSUFFICIENT_FUNDS') return 'No tienes ETH de Sepolia suficiente para pagar el gas o el monto.'
  const interno = err?.info?.error?.message
  if (interno) return interno
  return err?.shortMessage || err?.message || 'Ocurrió un error inesperado.'
}
