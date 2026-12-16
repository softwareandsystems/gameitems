// Datos y estado del juego simulado. Todo esto vive en memoria y fuera de la cadena:
// el contrato no puede verificarlo, por eso el informe lo trata como "confianza en el servidor".

export interface Mision {
  id: number;
  nombre: string;
  descripcion: string;
  tipo: "objeto" | "nivel";
  /** Solo misiones de tipo "objeto": nombre del tipo de objeto que se entrega. */
  objeto?: string;
  nivelInicial?: number;
  /** 0 Comun, 1 Raro, 2 Epico, 3 Legendario */
  rareza?: number;
  /** Archivo de la carpeta metadata/imagenes que se sube a IPFS. */
  imagen?: string;
  /** Descripcion que se guarda en los metadatos del objeto (IPFS). */
  descripcionObjeto?: string;
  /** Solo misiones de tipo "nivel": cuantos niveles sube al objeto elegido. */
  nivelesQueSube?: number;
  monedas: number;
}

export const MISIONES: Mision[] = [
  {
    id: 1,
    nombre: "Cueva del Dragón",
    descripcion: "Derrota al dragón y reclama su espada.",
    tipo: "objeto",
    objeto: "Espada del Dragón",
    nivelInicial: 10,
    rareza: 3,
    imagen: "espada-del-dragon.svg",
    descripcionObjeto: "Espada forjada en la Cueva del Dragón.",
    monedas: 10,
  },
  {
    id: 2,
    nombre: "Glaciar Eterno",
    descripcion: "Cruza la tormenta de nieve y recupera un escudo de hielo.",
    tipo: "objeto",
    objeto: "Escudo de Hielo",
    nivelInicial: 5,
    rareza: 2,
    imagen: "escudo-de-hielo.svg",
    descripcionObjeto: "Escudo helado del Glaciar Eterno.",
    monedas: 10,
  },
  {
    id: 3,
    nombre: "Fortaleza Dorada",
    descripcion: "Asalta la fortaleza y toma la armadura del rey.",
    tipo: "objeto",
    objeto: "Armadura Dorada",
    nivelInicial: 8,
    rareza: 2,
    imagen: "armadura-dorada.svg",
    descripcionObjeto: "Armadura del rey de la Fortaleza Dorada.",
    monedas: 10,
  },
  {
    id: 4,
    nombre: "Jefe de la Mazmorra",
    descripcion: "Vence al jefe final: uno de tus objetos sube 3 niveles.",
    tipo: "nivel",
    nivelesQueSube: 3,
    monedas: 15,
  },
];

export const PRECIO_PIEDRA = 20;
export const NIVELES_POR_PIEDRA = 5;
const MONEDAS_INICIALES = 50;

export interface Jugador {
  monedas: number;
  piedras: number;
}

const jugadores = new Map<string, Jugador>();

export function jugador(direccion: string): Jugador {
  const clave = direccion.toLowerCase();
  let j = jugadores.get(clave);
  if (!j) {
    j = { monedas: MONEDAS_INICIALES, piedras: 0 };
    jugadores.set(clave, j);
  }
  return j;
}

export interface Solicitud {
  id: number;
  jugador: string;
  misionId: number;
  tipoId: string;
  nombre: string;
  nivelInicial: number;
  rareza: number;
  uri: string;
  estado: "pendiente" | "creada";
  tokenId?: string;
  txHash?: string;
  fecha: number;
}

export const solicitudes: Solicitud[] = [];
export function nuevaSolicitud(datos: Omit<Solicitud, "id" | "estado" | "fecha">): Solicitud {
  const s: Solicitud = { ...datos, id: solicitudes.length + 1, estado: "pendiente", fecha: Date.now() };
  solicitudes.push(s);
  return s;
}
