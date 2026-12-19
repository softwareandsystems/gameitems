import { Contract, JsonRpcProvider, Network, Wallet } from "ethers";

export const ITEMS_ABI = [
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function obtenerAtributos(uint256 tokenId) view returns (uint256 tipoId, string nombre, uint256 nivel, uint256 rareza)",
  "function totalTipos() view returns (uint256)",
  "function tipo(uint256 tipoId) view returns (string nombre, uint256 tope, uint256 creados)",
  "function subirNivel(uint256 tokenId, uint256 nivelNuevo)",
  "function crearObjeto(address jugador, uint256 tipoId, uint256 nivelInicial, uint256 rareza, string uri)",
  "function cuentasJuego(address cuenta) view returns (bool)",
  "event ObjetoCreado(uint256 indexed tokenId, address indexed propietario, uint256 indexed tipoId, uint256 nivel, uint256 rareza)",
];

export const NIVEL_MAXIMO = 50;

function requerido(nombre: string): string {
  const v = process.env[nombre];
  if (!v || v.includes("...")) {
    throw new Error(`Falta ${nombre} en server/.env (copia .env.example como .env y completalo).`);
  }
  return v;
}

const sepolia = Network.from(11155111);

export const config = {
  rpcUrl: process.env.RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com",
  itemsAddress: requerido("ITEMS_ADDRESS"),
  gameKey: requerido("GAME_PRIVATE_KEY"),
  port: Number(process.env.PORT || 3001),
  // Direcciones de la web permitidas, separadas por coma (sin barra final).
  webOrigenes: (process.env.WEB_ORIGIN || "http://localhost:5173").split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean),
};

export const provider = new JsonRpcProvider(config.rpcUrl, sepolia, { staticNetwork: sepolia, cacheTimeout: -1 });
export const cuentaJuego = new Wallet(config.gameKey, provider);
export const itemsLectura = new Contract(config.itemsAddress, ITEMS_ABI, provider);
export const itemsJuego = new Contract(config.itemsAddress, ITEMS_ABI, cuentaJuego);

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();
}

/** Busca en el contrato el identificador de un tipo de objeto por su nombre (sin importar tildes ni mayusculas). */
export async function buscarTipoId(nombre: string): Promise<bigint | null> {
  const total: bigint = await itemsLectura.totalTipos();
  const buscado = normalizar(nombre);
  for (let i = 1n; i <= total; i++) {
    const [nombreTipo] = await itemsLectura.tipo(i);
    if (normalizar(nombreTipo) === buscado) return i;
  }
  return null;
}

// Las transacciones de la cuenta del juego se envian de una en una para no repetir el nonce.
let cola: Promise<unknown> = Promise.resolve();
export function enCola<T>(tarea: () => Promise<T>): Promise<T> {
  const siguiente = cola.then(tarea, tarea);
  cola = siguiente.catch(() => undefined);
  return siguiente;
}
