import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Mision } from "./juego.js";

// Subida de imagen y metadatos a IPFS mediante Pinata (API v3).
// Con PINATA_JWT vacio el servidor funciona igual, pero los objetos se crean sin URI.

const JWT = process.env.PINATA_JWT?.trim() ?? "";
export const pinataActivo = JWT !== "" && !JWT.includes("...");

const CARPETA_IMAGENES = path.resolve(import.meta.dirname, "../../metadata/imagenes");
const ARCHIVO_CACHE = path.resolve(import.meta.dirname, "../ipfs-cache.json");
const RAREZAS = ["Común", "Raro", "Épico", "Legendario"];

async function subir(nombre: string, contenido: Uint8Array | string, mime: string): Promise<string> {
  const datos = typeof contenido === "string" ? Buffer.from(contenido, "utf8") : contenido;
  const form = new FormData();
  form.append("file", new File([datos as BlobPart], nombre, { type: mime }));
  form.append("network", "public");
  form.append("name", nombre);

  const r = await fetch(process.env.PINATA_UPLOAD_URL || "https://uploads.pinata.cloud/v3/files", {
    method: "POST",
    headers: { Authorization: `Bearer ${JWT}` },
    body: form,
  });
  const cuerpo = (await r.json().catch(() => ({}))) as { data?: { cid?: string }; error?: unknown };
  if (!r.ok || !cuerpo.data?.cid) {
    throw new Error(`Pinata respondió ${r.status}${r.status === 401 ? " (revisa PINATA_JWT)" : ""}`);
  }
  return cuerpo.data.cid;
}

type Cache = Record<string, string>;
async function leerCache(): Promise<Cache> {
  try {
    return JSON.parse(await readFile(ARCHIVO_CACHE, "utf8")) as Cache;
  } catch {
    return {};
  }
}

const enCurso = new Map<string, Promise<string>>();

/**
 * Sube la imagen y el JSON del objeto de una mision y devuelve "ipfs://<CID del JSON>".
 * El resultado se guarda en ipfs-cache.json: la misma mision no vuelve a subirse mientras no cambien sus datos.
 * El nivel no va en el JSON porque vive (y cambia) en el contrato.
 */
export function metadatosDeMision(m: Mision): Promise<string> {
  if (!pinataActivo) return Promise.resolve("");
  // La clave incluye la rareza: la misma mision puede sortear rarezas distintas al mismo tiempo.
  const claveCurso = `${m.id}-${m.rareza ?? 0}`;
  const previa = enCurso.get(claveCurso);
  if (previa) return previa;
  const tarea = (async () => {
    const imagen = await readFile(path.join(CARPETA_IMAGENES, m.imagen!));
    const huella = createHash("sha256")
      .update(imagen)
      .update(`${m.objeto}|${m.descripcionObjeto}|${m.rareza}`)
      .digest("hex")
      .slice(0, 16);
    const clave = `mision-${m.id}-${huella}`;
    const cache = await leerCache();
    if (cache[clave]) return cache[clave];

    const cidImagen = await subir(m.imagen!, imagen, "image/svg+xml");
    const json = {
      name: m.objeto,
      description: m.descripcionObjeto,
      image: `ipfs://${cidImagen}`,
      attributes: [
        { trait_type: "Tipo", value: m.objeto },
        { trait_type: "Rareza", value: RAREZAS[m.rareza ?? 0] },
      ],
    };
    const cidJson = await subir(`${m.imagen!.replace(/\.svg$/, "")}.json`, JSON.stringify(json, null, 2), "application/json");
    const uri = `ipfs://${cidJson}`;
    cache[clave] = uri;
    await writeFile(ARCHIVO_CACHE, JSON.stringify(cache, null, 2));
    return uri;
  })().finally(() => enCurso.delete(claveCurso));
  enCurso.set(claveCurso, tarea);
  return tarea;
}
