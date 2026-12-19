// Donde se guarda el estado del juego simulado (monedas, piedras, misiones y solicitudes).
// - Con UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN se guarda en Upstash (sirve al publicar en Render).
// - Sin ellas se guarda en un archivo local (datos-juego.json): sobrevive a reinicios en tu computadora,
//   pero en el plan gratuito de Render el disco se borra, por eso alli hace falta Upstash.
import { readFile, rename, writeFile } from "node:fs/promises";

const URL_UPSTASH = (process.env.UPSTASH_REDIS_REST_URL ?? "").trim().replace(/\/$/, "");
const TOKEN_UPSTASH = (process.env.UPSTASH_REDIS_REST_TOKEN ?? "").trim();
const ARCHIVO = process.env.DATOS_ARCHIVO || "datos-juego.json";

export const usaUpstash = Boolean(URL_UPSTASH && TOKEN_UPSTASH);
export const nombreAlmacen = usaUpstash ? "Upstash" : `archivo ${ARCHIVO}`;

// La clave incluye el contrato: si se despliega uno nuevo, el juego empieza limpio.
const CLAVE = `gameitems:estado:${(process.env.ITEMS_ADDRESS ?? "sin-contrato").toLowerCase()}`;

async function comandoUpstash(comando: string[]): Promise<unknown> {
  const r = await fetch(URL_UPSTASH, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN_UPSTASH}` },
    body: JSON.stringify(comando),
  });
  const cuerpo = (await r.json().catch(() => ({}))) as { result?: unknown; error?: string };
  if (!r.ok || cuerpo.error) throw new Error(`Upstash respondio ${r.status}${cuerpo.error ? `: ${cuerpo.error}` : ""}`);
  return cuerpo.result;
}

/** Devuelve el texto guardado, o null si todavia no hay nada. Si falla, lanza el error (no se debe arrancar en blanco). */
export async function leerEstado(): Promise<string | null> {
  if (usaUpstash) return ((await comandoUpstash(["GET", CLAVE])) as string | null) ?? null;
  try {
    return await readFile(ARCHIVO, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

export async function escribirEstado(texto: string): Promise<void> {
  if (usaUpstash) {
    await comandoUpstash(["SET", CLAVE, texto]);
    return;
  }
  // Se escribe a un archivo temporal y se renombra: si el servidor se corta a mitad, el archivo no queda a medias.
  await writeFile(`${ARCHIVO}.tmp`, texto, "utf8");
  await rename(`${ARCHIVO}.tmp`, ARCHIVO);
}
