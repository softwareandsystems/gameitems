// Genera y sube a IPFS (Pinata) los metadatos de todos los objetos del juego: una sola vez, sin servidor.
//
//   1. Sube la imagen SVG de cada tipo.
//   2. Genera 9 tipos x 4 rarezas = 36 archivos "<tipoId>-<rareza>.json" (formato ERC-721).
//   3. Sube los 36 como una carpeta y guarda el resultado en metadata/resultado.json.
//
// El contrato Misiones arma la direccion de cada objeto como <baseURI><tipoId>-<rareza>.json,
// asi que solo hay que fijar baseURI = ipfs://<CID de la carpeta>/ (ver README).
//
// Uso (el token de Pinata va en metadata/.env, que no se sube a GitHub):
//   node --env-file=metadata/.env metadata/subir.mjs
//   node metadata/subir.mjs --solo-generar        (solo escribe los JSON en metadata/json, sin subir nada)

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const AQUI = import.meta.dirname;
const SOLO_GENERAR = process.argv.includes("--solo-generar");
const JWT = process.env.PINATA_JWT;

// El orden es el de creacion de los tipos en la Forja: el identificador del tipo es su posicion (1, 2, 3...).
const TIPOS = [
  ["Espada del Dragón", "espada-del-dragon.svg", "Espada forjada con escamas de dragón."],
  ["Escudo de Hielo", "escudo-de-hielo.svg", "Escudo helado que resiste el fuego."],
  ["Armadura Dorada", "armadura-dorada.svg", "Armadura dorada de los antiguos reyes."],
  ["Casco de Hierro", "casco-de-hierro.svg", "Casco de hierro de un guardián del reino."],
  ["Botas Aladas", "botas-aladas.svg", "Botas con alas que aligeran cada paso."],
  ["Arco Élfico", "arco-elfico.svg", "Arco élfico de largo alcance."],
  ["Bastón del Mago", "baston-del-mago.svg", "Bastón que concentra la magia de su dueño."],
  ["Anillo de Fuego", "anillo-de-fuego.svg", "Anillo con una gema que arde sin quemar."],
  ["Amuleto Lunar", "amuleto-lunar.svg", "Amuleto que brilla bajo la luz de la luna."],
];
const RAREZAS = ["Común", "Raro", "Épico", "Legendario"];

async function subirArchivo(nombre, contenido, tipoMime) {
  const form = new FormData();
  form.append("network", "public");
  form.append("file", new Blob([contenido], { type: tipoMime }), nombre);
  const r = await fetch("https://uploads.pinata.cloud/v3/files", { method: "POST", headers: { Authorization: `Bearer ${JWT}` }, body: form });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.data?.cid) throw new Error(`Pinata rechazó ${nombre}: HTTP ${r.status} ${JSON.stringify(j).slice(0, 200)}`);
  return j.data.cid;
}

async function subirCarpeta(nombre, archivos) {
  const form = new FormData();
  for (const [ruta, texto] of archivos) form.append("file", new Blob([texto], { type: "application/json" }), `${nombre}/${ruta}`);
  form.append("pinataOptions", JSON.stringify({ cidVersion: 1 }));
  form.append("pinataMetadata", JSON.stringify({ name: nombre }));
  const r = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", { method: "POST", headers: { Authorization: `Bearer ${JWT}` }, body: form });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.IpfsHash) throw new Error(`Pinata rechazó la carpeta: HTTP ${r.status} ${JSON.stringify(j).slice(0, 200)}`);
  return j.IpfsHash;
}

if (!SOLO_GENERAR && !JWT) {
  console.error("Falta PINATA_JWT. Ponlo en metadata/.env y ejecuta: node --env-file=metadata/.env metadata/subir.mjs");
  process.exit(1);
}

// 1. imagenes
const cidImagen = {};
for (const [nombre, archivo] of TIPOS) {
  if (SOLO_GENERAR) {
    cidImagen[nombre] = "CID_DE_LA_IMAGEN";
    continue;
  }
  const svg = await readFile(path.join(AQUI, "imagenes", archivo));
  cidImagen[nombre] = await subirArchivo(archivo, svg, "image/svg+xml");
  console.log("imagen", archivo, "->", cidImagen[nombre]);
}

// 2. los 36 JSON
const archivos = [];
TIPOS.forEach(([nombre, , descripcion], i) => {
  RAREZAS.forEach((rareza, r) => {
    const json = {
      name: nombre,
      description: `${descripcion} Rareza: ${rareza}.`,
      image: `ipfs://${cidImagen[nombre]}`,
      attributes: [
        { trait_type: "Tipo", value: nombre },
        { trait_type: "Rareza", value: rareza },
      ],
    };
    archivos.push([`${i + 1}-${r}.json`, JSON.stringify(json, null, 2)]);
  });
});

if (SOLO_GENERAR) {
  await mkdir(path.join(AQUI, "json"), { recursive: true });
  for (const [ruta, texto] of archivos) await writeFile(path.join(AQUI, "json", ruta), texto);
  console.log(`${archivos.length} archivos escritos en metadata/json`);
  process.exit(0);
}

// 3. carpeta
const carpeta = await subirCarpeta("gameitems-metadatos", archivos);
const resultado = { imagenes: cidImagen, carpeta, baseURI: `ipfs://${carpeta}/`, archivos: archivos.length };
await writeFile(path.join(AQUI, "resultado.json"), JSON.stringify(resultado, null, 2) + "\n");
console.log(`\n${archivos.length} archivos subidos.\nbaseURI para el contrato Misiones:\n  ${resultado.baseURI}`);
