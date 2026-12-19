// Las misiones del juego. Los números (premio, tiempo, tipo de objeto) viven en el contrato Misiones y se cargan una
// vez desde la pantalla «Juego» del administrador; los nombres y las descripciones se quedan aquí, en la web.

export const REGIONES = ['Bosque Susurrante', 'Montañas Heladas', 'Desierto Ardiente', 'Mazmorra Profunda', 'Reino del Dragón']

/** Segundos de espera de cada región (entre iniciar y reclamar). */
export const DURACION_REGION = [20, 30, 45, 60, 90]

export interface DatosMision {
  /** Identificador en el contrato: empieza en 1 y es el orden del mapa. */
  id: number
  region: number
  nombre: string
  descripcion: string
  /** Nombre del tipo de objeto que entrega, o null si la misión sube el nivel de un objeto del jugador. */
  objeto: string | null
  /** Nivel base del objeto entregado, o niveles que sube. */
  numero: number
  /** Rareza mínima garantizada (0 común a 3 legendario). */
  rarezaMinima: number
  monedas: number
}

// [región, nombre, descripción, objeto o null, nivel base o niveles que sube, rareza mínima, monedas]
const FILAS: [number, string, string, string | null, number, number, number][] = [
  [0, 'Campamento Bandido', 'Registra el campamento y recupera el casco que dejaron los bandidos.', 'Casco de Hierro', 2, 0, 10],
  [0, 'Claro de los Lobos', 'Ahuyenta a la manada y recupera las botas de un mensajero caído.', 'Botas Aladas', 3, 0, 15],
  [0, 'Guarida de los Goblins', 'Expulsa a los goblins y toma su espada.', 'Espada del Dragón', 3, 0, 20],
  [0, 'Torre del Mago', 'Resuelve los acertijos del mago: uno de tus objetos sube de nivel.', null, 2, 0, 25],
  [0, 'Sendero del Cazador', 'Sigue el rastro hasta el refugio del cazador furtivo y toma su arco.', 'Arco Élfico', 4, 0, 30],
  [0, 'Cabaña del Ermitaño', 'El ermitaño te entrega su bastón a cambio de un favor.', 'Bastón del Mago', 3, 0, 40],
  [1, 'Lago Congelado', 'Cruza el hielo fino y rescata un escudo del fondo del lago.', 'Escudo de Hielo', 4, 0, 50],
  [1, 'Paso Nevado', 'Atraviesa la ventisca y recupera la armadura de un explorador.', 'Armadura Dorada', 5, 0, 60],
  [1, 'Mina Abandonada', 'Despeja los túneles: uno de tus objetos sube de nivel.', null, 2, 0, 75],
  [1, 'Glaciar Eterno', 'Cruza la tormenta de nieve y recupera un escudo de hielo.', 'Escudo de Hielo', 5, 0, 90],
  [1, 'Fortaleza de Escarcha', 'Asalta la fortaleza y toma la armadura del capitán.', 'Armadura Dorada', 6, 0, 100],
  [1, 'Cueva del Yeti', 'Derrota al yeti: uno de tus objetos sube de nivel.', null, 3, 0, 110],
  [2, 'Oasis Perdido', 'Encuentra el oasis y el anillo que un viajero olvidó.', 'Anillo de Fuego', 6, 0, 125],
  [2, 'Ruinas del Sol', 'Explora las ruinas y recupera un amuleto antiguo.', 'Amuleto Lunar', 6, 0, 135],
  [2, 'Tormenta de Arena', 'Sobrevive a la tormenta: uno de tus objetos sube de nivel.', null, 3, 0, 150],
  [2, 'Templo del Faraón', 'Burla las trampas del templo y toma la armadura del faraón.', 'Armadura Dorada', 8, 0, 160],
  [2, 'Cañón de los Bandidos', 'Vence a la banda del cañón y quédate con su espada.', 'Espada del Dragón', 8, 0, 175],
  [2, 'Guardián de las Dunas', 'Vence al guardián: uno de tus objetos sube de nivel.', null, 4, 0, 190],
  [3, 'Catacumbas', 'Baja a las catacumbas y recupera el casco de un caído.', 'Casco de Hierro', 9, 1, 200],
  [3, 'Sala de los Espejos', 'Encuentra la salida verdadera: uno de tus objetos sube de nivel.', null, 3, 0, 215],
  [3, 'Fortaleza Dorada', 'Asalta la fortaleza y toma la armadura del rey.', 'Armadura Dorada', 10, 1, 230],
  [3, 'Jefe de la Mazmorra', 'Vence al jefe de la mazmorra: uno de tus objetos sube de nivel.', null, 4, 0, 250],
  [3, 'Forja Maldita', 'Apaga la forja maldita y llévate el anillo que fabricó.', 'Anillo de Fuego', 10, 1, 275],
  [3, 'Cámara del Tesoro', 'Abre la cámara y elige las botas del tesoro.', 'Botas Aladas', 8, 1, 300],
  [4, 'Cueva del Dragón', 'Derrota al dragón y reclama su espada.', 'Espada del Dragón', 10, 3, 325],
  [4, 'Nido de Wyverns', 'Cruza el nido: uno de tus objetos sube de nivel.', null, 4, 0, 350],
  [4, 'Montaña Maldita', 'Escala la montaña y reclama una armadura legendaria.', 'Armadura Dorada', 12, 2, 375],
  [4, 'Castillo del Rey Oscuro', 'Asalta el castillo: uno de tus objetos sube de nivel.', null, 5, 0, 400],
  [4, 'Santuario Final', 'Llega al santuario y toma el escudo legendario.', 'Escudo de Hielo', 12, 2, 450],
  [4, 'Duelo Final', 'El duelo contra el Rey Oscuro: uno de tus objetos sube de nivel.', null, 5, 0, 500],
]

export const MISIONES_DATOS: DatosMision[] = FILAS.map(([region, nombre, descripcion, objeto, numero, rarezaMinima, monedas], i) => ({
  id: i + 1,
  region,
  nombre,
  descripcion,
  objeto,
  numero,
  rarezaMinima,
  monedas,
}))

const sinTildes = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()

export const claveTipo = sinTildes

/** Nombres de los tipos de objeto que usan las misiones. */
export const TIPOS_USADOS = [...new Set(MISIONES_DATOS.flatMap((m) => (m.objeto ? [m.objeto] : [])))]

/**
 * Listas que recibe cargarMisiones, para las misiones desde la posición «desde» hasta «hasta» (exclusivo).
 * tipoPorNombre: identificador de cada tipo en el contrato GameItems (por nombre, sin tildes ni mayúsculas).
 */
export function parametrosDeCarga(desde: number, hasta: number, tipoPorNombre: Map<string, bigint>) {
  const tramo = MISIONES_DATOS.slice(desde, hasta)
  return {
    tipos: tramo.map((m) => (m.objeto ? (tipoPorNombre.get(claveTipo(m.objeto)) ?? 0n) : 0n)),
    numeros: tramo.map((m) => BigInt(m.numero)),
    rarezas: tramo.map((m) => BigInt(m.rarezaMinima)),
    monedas: tramo.map((m) => BigInt(m.monedas)),
    duraciones: tramo.map((m) => BigInt(DURACION_REGION[m.region])),
    regiones: tramo.map((m) => BigInt(m.region)),
  }
}
