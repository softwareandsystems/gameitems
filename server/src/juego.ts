import { randomInt } from "node:crypto";
import { leerEstado, escribirEstado } from "./almacen.js";

// Datos y estado del juego simulado. Vive fuera de la cadena (se guarda en Upstash o en un archivo, ver almacen.ts):
// el contrato no puede verificarlo, por eso el informe lo trata como "confianza en el servidor".

export interface Mision {
  id: number;
  nombre: string;
  descripcion: string;
  tipo: "objeto" | "nivel";
  /** Solo misiones de tipo "objeto": nombre del tipo de objeto que se entrega. */
  objeto?: string;
  /** Nivel base del objeto entregado; el sorteo puede sumarle. */
  nivelInicial?: number;
  /** Rareza MINIMA garantizada (0 Comun, 1 Raro, 2 Epico, 3 Legendario); el sorteo puede mejorarla. */
  rareza?: number;
  /** Archivo de la carpeta metadata/imagenes que se sube a IPFS. */
  imagen?: string;
  /** Descripcion que se guarda en los metadatos del objeto (IPFS). */
  descripcionObjeto?: string;
  /** Solo misiones de tipo "nivel": cuantos niveles sube al objeto elegido. */
  nivelesQueSube?: number;
  monedas: number;
  /** Region del mapa a la que pertenece. */
  region: string;
  /** Id de la mision que hay que completar antes (el mapa se desbloquea en orden). */
  requiere?: number;
}

// El mapa tiene 5 regiones de 6 misiones. Se desbloquean en orden y los premios suben a medida que avanzan.
// Formato: [region, nombre, descripcion, objeto o null, nivel base o niveles que sube, rareza MINIMA, monedas]
// Las misiones de objeto sortean la rareza y el nivel al entregarlo (ver sortearPremio).
const IMAGENES: Record<string, string> = {
  "Espada del Dragón": "espada-del-dragon.svg",
  "Escudo de Hielo": "escudo-de-hielo.svg",
  "Armadura Dorada": "armadura-dorada.svg",
  "Casco de Hierro": "casco-de-hierro.svg",
  "Botas Aladas": "botas-aladas.svg",
  "Arco Élfico": "arco-elfico.svg",
  "Bastón del Mago": "baston-del-mago.svg",
  "Anillo de Fuego": "anillo-de-fuego.svg",
  "Amuleto Lunar": "amuleto-lunar.svg",
};

type Fila = [string, string, string, string | null, number, number, number];

const FILAS: Fila[] = [
  // --- Bosque Susurrante ---
  ["Bosque Susurrante", "Campamento Bandido", "Registra el campamento y recupera el casco que dejaron los bandidos.", "Casco de Hierro", 2, 0, 10],
  ["Bosque Susurrante", "Claro de los Lobos", "Ahuyenta a la manada y recupera las botas de un mensajero caído.", "Botas Aladas", 3, 0, 15],
  ["Bosque Susurrante", "Guarida de los Goblins", "Expulsa a los goblins y toma su espada.", "Espada del Dragón", 3, 0, 20],
  ["Bosque Susurrante", "Torre del Mago", "Resuelve los acertijos del mago: uno de tus objetos sube de nivel.", null, 2, 0, 25],
  ["Bosque Susurrante", "Sendero del Cazador", "Sigue el rastro hasta el refugio del cazador furtivo y toma su arco.", "Arco Élfico", 4, 0, 30],
  ["Bosque Susurrante", "Cabaña del Ermitaño", "El ermitaño te entrega su bastón a cambio de un favor.", "Bastón del Mago", 3, 0, 40],
  // --- Montañas Heladas ---
  ["Montañas Heladas", "Lago Congelado", "Cruza el hielo fino y rescata un escudo del fondo del lago.", "Escudo de Hielo", 4, 0, 50],
  ["Montañas Heladas", "Paso Nevado", "Atraviesa la ventisca y recupera la armadura de un explorador.", "Armadura Dorada", 5, 0, 60],
  ["Montañas Heladas", "Mina Abandonada", "Despeja los túneles: uno de tus objetos sube de nivel.", null, 2, 0, 75],
  ["Montañas Heladas", "Glaciar Eterno", "Cruza la tormenta de nieve y recupera un escudo de hielo.", "Escudo de Hielo", 5, 0, 90],
  ["Montañas Heladas", "Fortaleza de Escarcha", "Asalta la fortaleza y toma la armadura del capitán.", "Armadura Dorada", 6, 0, 100],
  ["Montañas Heladas", "Cueva del Yeti", "Derrota al yeti: uno de tus objetos sube de nivel.", null, 3, 0, 110],
  // --- Desierto Ardiente ---
  ["Desierto Ardiente", "Oasis Perdido", "Encuentra el oasis y el anillo que un viajero olvidó.", "Anillo de Fuego", 6, 0, 125],
  ["Desierto Ardiente", "Ruinas del Sol", "Explora las ruinas y recupera un amuleto antiguo.", "Amuleto Lunar", 6, 0, 135],
  ["Desierto Ardiente", "Tormenta de Arena", "Sobrevive a la tormenta: uno de tus objetos sube de nivel.", null, 3, 0, 150],
  ["Desierto Ardiente", "Templo del Faraón", "Burla las trampas del templo y toma la armadura del faraón.", "Armadura Dorada", 8, 0, 160],
  ["Desierto Ardiente", "Cañón de los Bandidos", "Vence a la banda del cañón y quédate con su espada.", "Espada del Dragón", 8, 0, 175],
  ["Desierto Ardiente", "Guardián de las Dunas", "Vence al guardián: uno de tus objetos sube de nivel.", null, 4, 0, 190],
  // --- Mazmorra Profunda ---
  ["Mazmorra Profunda", "Catacumbas", "Baja a las catacumbas y recupera el casco de un caído.", "Casco de Hierro", 9, 1, 200],
  ["Mazmorra Profunda", "Sala de los Espejos", "Encuentra la salida verdadera: uno de tus objetos sube de nivel.", null, 3, 0, 215],
  ["Mazmorra Profunda", "Fortaleza Dorada", "Asalta la fortaleza y toma la armadura del rey.", "Armadura Dorada", 10, 1, 230],
  ["Mazmorra Profunda", "Jefe de la Mazmorra", "Vence al jefe de la mazmorra: uno de tus objetos sube de nivel.", null, 4, 0, 250],
  ["Mazmorra Profunda", "Forja Maldita", "Apaga la forja maldita y llévate el anillo que fabricó.", "Anillo de Fuego", 10, 1, 275],
  ["Mazmorra Profunda", "Cámara del Tesoro", "Abre la cámara y elige las botas del tesoro.", "Botas Aladas", 8, 1, 300],
  // --- Reino del Dragón ---
  ["Reino del Dragón", "Cueva del Dragón", "Derrota al dragón y reclama su espada.", "Espada del Dragón", 10, 3, 325],
  ["Reino del Dragón", "Nido de Wyverns", "Cruza el nido: uno de tus objetos sube de nivel.", null, 4, 0, 350],
  ["Reino del Dragón", "Montaña Maldita", "Escala la montaña y reclama una armadura legendaria.", "Armadura Dorada", 12, 2, 375],
  ["Reino del Dragón", "Castillo del Rey Oscuro", "Asalta el castillo: uno de tus objetos sube de nivel.", null, 5, 0, 400],
  ["Reino del Dragón", "Santuario Final", "Llega al santuario y toma el escudo legendario.", "Escudo de Hielo", 12, 2, 450],
  ["Reino del Dragón", "Duelo Final", "El duelo contra el Rey Oscuro: uno de tus objetos sube de nivel.", null, 5, 0, 500],
];

export const MISIONES: Mision[] = FILAS.map(([region, nombre, descripcion, objeto, numero, rareza, monedas], i) => {
  const base = { id: i + 1, region, nombre, descripcion, monedas, ...(i > 0 ? { requiere: i } : {}) };
  if (!objeto) return { ...base, tipo: "nivel" as const, nivelesQueSube: numero };
  return {
    ...base,
    tipo: "objeto" as const,
    objeto,
    nivelInicial: numero,
    rareza,
    imagen: IMAGENES[objeto],
    descripcionObjeto: `${objeto} obtenida en ${nombre}.`,
  };
});

// --- Sorteo del objeto de una mision ---------------------------------------------------------------
// El servidor define los valores iniciales de cada objeto (como dice el informe). Cada region tiene su tabla de
// probabilidades [Comun, Raro, Epico, Legendario] en %: cuanto mas avanzada, mas probable una rareza alta.
// La rareza de la mision es un MINIMO: lo que caeria por debajo se suma a ese minimo.
const PROB_REGION: number[][] = [
  [70, 25, 5, 0],
  [45, 35, 17, 3],
  [25, 40, 27, 8],
  [10, 35, 40, 15],
  [0, 20, 50, 30],
];
const NIVEL_MAXIMO = 50;

function regionDe(m: Mision): number {
  return Math.min(PROB_REGION.length - 1, Math.floor((m.id - 1) / 6));
}

/** Probabilidad (%) de cada rareza para una mision de objeto, ya con el minimo aplicado. */
export function probabilidadesDe(m: Mision): number[] {
  const minimo = m.rareza ?? 0;
  const p = [...PROB_REGION[regionDe(m)]];
  for (let i = 0; i < minimo; i++) {
    p[minimo] += p[i];
    p[i] = 0;
  }
  return p;
}

/** Tira la rareza y el nivel del objeto. Cuanto mas rara sale, mas nivel trae (+2 por escalon sobre el minimo). */
export function sortearPremio(m: Mision): { rareza: number; nivel: number } {
  const p = probabilidadesDe(m);
  let tirada = randomInt(100);
  let rareza = p.length - 1;
  for (let i = 0; i < p.length; i++) {
    if (tirada < p[i]) {
      rareza = i;
      break;
    }
    tirada -= p[i];
  }
  const nivel = Math.min(NIVEL_MAXIMO, (m.nivelInicial ?? 1) + randomInt(3) + 2 * (rareza - (m.rareza ?? 0)));
  return { rareza, nivel };
}

export const PRECIO_PIEDRA = 50;
export const NIVELES_POR_PIEDRA = 5;
const MONEDAS_INICIALES = 50;

export interface Jugador {
  monedas: number;
  piedras: number;
  /** Misiones que este jugador ya completo (o esta completando): cada una se hace una sola vez. */
  completadas: number[];
}

const jugadores = new Map<string, Jugador>();

export function jugador(direccion: string): Jugador {
  const clave = direccion.toLowerCase();
  let j = jugadores.get(clave);
  if (!j) {
    j = { monedas: MONEDAS_INICIALES, piedras: 0, completadas: [] };
    jugadores.set(clave, j);
  }
  return j;
}

/** Objeto entregado a un jugador como recompensa de una mision (queda como historial para el administrador). */
export interface Solicitud {
  id: number;
  jugador: string;
  misionId: number;
  tipoId: string;
  nombre: string;
  nivelInicial: number;
  rareza: number;
  uri: string;
  estado: "creada";
  tokenId: string;
  txHash: string;
  fecha: number;
}

export const solicitudes: Solicitud[] = [];
export function registrarEntrega(datos: Omit<Solicitud, "id" | "estado" | "fecha">): Solicitud {
  const s: Solicitud = { ...datos, id: solicitudes.length + 1, estado: "creada", fecha: Date.now() };
  solicitudes.push(s);
  return s;
}

// ---- Persistencia: el estado completo se guarda como un solo texto JSON ----

/** Lee lo guardado al arrancar. Si la lectura falla se lanza el error: no se arranca en blanco para no pisar datos buenos. */
export async function cargarEstado(): Promise<{ jugadores: number; solicitudes: number }> {
  const texto = await leerEstado();
  if (texto) {
    const datos = JSON.parse(texto) as { jugadores?: Record<string, Partial<Jugador>>; solicitudes?: Solicitud[] };
    for (const [dir, j] of Object.entries(datos.jugadores ?? {})) {
      jugadores.set(dir, { monedas: j.monedas ?? MONEDAS_INICIALES, piedras: j.piedras ?? 0, completadas: j.completadas ?? [] });
    }
    solicitudes.push(...(datos.solicitudes ?? []));
  }
  return { jugadores: jugadores.size, solicitudes: solicitudes.length };
}

let cola: Promise<void> = Promise.resolve();
let temporizador: NodeJS.Timeout | null = null;

function escribirAhora(): Promise<void> {
  const texto = JSON.stringify({ jugadores: Object.fromEntries(jugadores), solicitudes });
  cola = cola.then(() => escribirEstado(texto)).catch((e) => console.warn("No se pudo guardar el estado del juego:", (e as Error).message));
  return cola;
}

/** Programa un guardado (junta varios cambios seguidos en una sola escritura). */
export function guardar(): void {
  if (temporizador) return;
  temporizador = setTimeout(() => {
    temporizador = null;
    void escribirAhora();
  }, 150);
}

/** Guarda ya y espera a terminar; se usa al apagar el servidor. */
export async function guardarYa(): Promise<void> {
  if (temporizador) {
    clearTimeout(temporizador);
    temporizador = null;
  }
  await escribirAhora();
}
