// Sube de una vez las imagenes y metadatos de todos los objetos del juego (npm run ipfs).
// Sirve para comprobar que PINATA_JWT funciona antes de la demostracion.
import { metadatosDeMision, pinataActivo } from "./ipfs.js";
import { MISIONES } from "./juego.js";

if (!pinataActivo) {
  console.error("Falta PINATA_JWT en server/.env");
  process.exit(1);
}
for (const m of MISIONES.filter((x) => x.tipo === "objeto")) {
  const uri = await metadatosDeMision(m);
  console.log(`${m.objeto}: ${uri}`);
}
