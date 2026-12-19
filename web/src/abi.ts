// ABIs en formato legible de ethers v6: solo las funciones que usa la web.

const ERRORES = [
  'error OwnableUnauthorizedAccount(address account)',
  'error ERC721InsufficientApproval(address operator, uint256 tokenId)',
  'error ERC721InvalidOwner(address owner)',
  'error ERC721InvalidReceiver(address receiver)',
  'error ERC721InvalidSender(address sender)',
  'error ERC721InvalidOperator(address operator)',
  'error ERC721InvalidApprover(address approver)',
  'error ERC721IncorrectOwner(address sender, uint256 tokenId, address owner)',
  'error ERC721NonexistentToken(uint256 tokenId)',
]

export const ITEMS_ABI = [
  ...ERRORES,
  // ERC-721
  'function ownerOf(uint256 tokenId) view returns (address)',
  'function balanceOf(address owner) view returns (uint256)',
  'function tokenURI(uint256 tokenId) view returns (string)',
  'function getApproved(uint256 tokenId) view returns (address)',
  'function approve(address to, uint256 tokenId)',
  'function safeTransferFrom(address from, address to, uint256 tokenId)',
  // GameItems
  'function nivelMaximo() view returns (uint256)',
  'function owner() view returns (address)',
  'function cuentasJuego(address cuenta) view returns (bool)',
  'function autorizarJuego(address cuenta)',
  'function retirarJuego(address cuenta)',
  'function totalTipos() view returns (uint256)',
  'function tipo(uint256 tipoId) view returns (string nombre, uint256 tope, uint256 creados)',
  'function obtenerAtributos(uint256 tokenId) view returns (uint256 tipoId, string nombre, uint256 nivel, uint256 rareza)',
  'function tokensDe(address propietario) view returns (uint256[])',
  'function crearTipo(string nombre, uint256 tope)',
  'function crearObjeto(address jugador, uint256 tipoId, uint256 nivelInicial, uint256 rareza, string uri)',
  'function asignarURI(uint256 tokenId, string uri)',
  // eventos
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
  'event TipoCreado(uint256 indexed tipoId, string nombre, uint256 tope)',
  'event URIAsignada(uint256 indexed tokenId, string uriIPFS)',
  'event ObjetoCreado(uint256 indexed tokenId, address indexed propietario, uint256 indexed tipoId, uint256 nivel, uint256 rareza)',
  'event JuegoAutorizado(address indexed cuenta)',
  'event JuegoRetirado(address indexed cuenta)',
  'event NivelActualizado(uint256 indexed tokenId, uint256 nivelAnterior, uint256 nivelNuevo)',
]

export const MARKET_ABI = [
  ...ERRORES,
  'function totalIntercambios() view returns (uint256)',
  'function intercambios(uint256 ofertaId) view returns (address oferente, uint256 tokenOfrecido, uint256 tokenDeseado, bool activo)',
  'function ventas(uint256 tokenId) view returns (address vendedor, uint256 precio)',
  'function ofrecerIntercambio(uint256 tokenOfrecido, uint256 tokenDeseado) returns (uint256)',
  'function aceptarIntercambio(uint256 ofertaId)',
  'function cancelarIntercambio(uint256 ofertaId)',
  'function publicarVenta(uint256 tokenId, uint256 precio)',
  'function comprar(uint256 tokenId) payable',
  'function cancelarVenta(uint256 tokenId)',
  'event VentaPublicada(uint256 indexed tokenId, address indexed vendedor, uint256 precio)',
  'event VentaRealizada(uint256 indexed tokenId, address indexed vendedor, address indexed comprador, uint256 precio)',
]

export const ARENA_ABI = [
  ...ERRORES,
  'function tipoRequerido() view returns (uint256)',
  'function nivelMinimo() view returns (uint256)',
  'function haIngresado(address jugador) view returns (bool)',
  'function verificar(address jugador, uint256 tokenId) view returns (bool ok, string motivo)',
  'function entrar(uint256 tokenId)',
  'event IngresoArena(address indexed jugador, uint256 indexed tokenId, uint256 nivel)',
]

export const MISIONES_ABI = [
  'error OwnableUnauthorizedAccount(address account)',
  'function owner() view returns (address)',
  'function items() view returns (address)',
  'function baseURI() view returns (string)',
  'function totalMisiones() view returns (uint256)',
  'function precioPiedra() view returns (uint256)',
  'function nivelesPorPiedra() view returns (uint256)',
  'function misiones(uint256 id) view returns (uint256 tipoId, uint256 numero, uint256 rarezaMinima, uint256 monedas, uint256 duracion, uint256 region)',
  'function monedas(address jugador) view returns (uint256)',
  'function piedras(address jugador) view returns (uint256)',
  'function inicio(address jugador, uint256 id) view returns (uint256)',
  'function completada(address jugador, uint256 id) view returns (bool)',
  'function fijarBaseURI(string base)',
  'function cargarMisiones(uint256[] tipos, uint256[] numeros, uint256[] rarezas, uint256[] monedas, uint256[] duraciones, uint256[] regiones)',
  'function iniciarMision(uint256 id)',
  'function reclamarMision(uint256 id, uint256 tokenId)',
  'function comprarPiedra()',
  'function usarPiedra(uint256 tokenId)',
  'event MisionesCargadas(uint256 cantidad, uint256 total)',
  'event BaseURIFijada(string nuevaBase)',
  'event MisionIniciada(address indexed jugador, uint256 indexed misionId, uint256 reclamableDesde)',
  'event MisionReclamada(address indexed jugador, uint256 indexed misionId, uint256 monedasGanadas, uint256 rareza, uint256 nivel)',
  'event PiedraComprada(address indexed jugador, uint256 monedasRestantes)',
  'event PiedraUsada(address indexed jugador, uint256 indexed tokenId, uint256 nivelNuevo)',
]
