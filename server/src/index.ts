import cors from "cors";
import { nombreAlmacen } from "./almacen.js";
import express, { type NextFunction, type Request, type Response } from "express";
import { getAddress, isAddress, verifyMessage } from "ethers";
import {
  NIVEL_MAXIMO,
  buscarTipoId,
  config,
  cuentaJuego,
  enCola,
  itemsJuego,
  itemsLectura,
  provider,
} from "./chain.js";
import { metadatosDeMision, pinataActivo } from "./ipfs.js";
import {
  MISIONES,
  NIVELES_POR_PIEDRA,
  PRECIO_PIEDRA,
  jugador,
  cargarEstado,
  guardar,
  guardarYa,
  registrarEntrega,
  solicitudes,
  sortearPremio,
} from "./juego.js";

const NOMBRES_RAREZA = ["Comun", "Raro", "Epico", "Legendario"];

class ErrorHttp extends Error {
  constructor(
    public estado: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

const app = express();
// Acepta cualquier puerto de localhost (Vite cambia de puerto si el 5173 esta ocupado) y, si se publica la web, WEB_ORIGIN.
const origenPermitido = (origen: string | undefined) =>
  !origen || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origen) || config.webOrigenes.includes(origen);
app.use(cors({ origin: (origen, devolver) => devolver(null, origenPermitido(origen)) }));
app.use(express.json());
// Cualquier peticion que cambie algo (POST) termina con un guardado del estado.
app.use((req, res, next) => {
  if (req.method === "POST") res.on("finish", guardar);
  next();
});

const asincrono =
  (fn: (req: Request, res: Response) => Promise<void>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

function direccionValida(valor: unknown): string {
  if (typeof valor !== "string" || !isAddress(valor)) throw new ErrorHttp(400, "Direccion de jugador invalida");
  return getAddress(valor);
}

const firmasUsadas = new Set<string>();

/**
 * El jugador demuestra que es el dueno del objeto firmando un mensaje con MetaMask:
 *   GameItems|<accion>|<tokenId>|<marca de tiempo en ms>
 * El servidor comprueba la firma, que sea reciente y que el firmante sea el propietario en la cadena.
 */
async function verificarPropietario(accion: string, jugadorDir: string, tokenId: unknown, mensaje: unknown, firma: unknown) {
  if (typeof mensaje !== "string" || typeof firma !== "string") throw new ErrorHttp(400, "Falta la firma del jugador");
  const partes = mensaje.split("|");
  if (partes.length !== 4 || partes[0] !== "GameItems" || partes[1] !== accion || partes[2] !== String(tokenId)) {
    throw new ErrorHttp(400, "El mensaje firmado no corresponde a esta accion");
  }
  if (Math.abs(Date.now() - Number(partes[3])) > 5 * 60 * 1000) {
    throw new ErrorHttp(400, "La firma expiro, firma de nuevo");
  }
  if (firmasUsadas.has(firma)) throw new ErrorHttp(400, "Esa firma ya fue usada");

  let firmante: string;
  try {
    firmante = verifyMessage(mensaje, firma);
  } catch {
    throw new ErrorHttp(400, "Firma invalida");
  }
  if (firmante !== jugadorDir) throw new ErrorHttp(403, "La firma no corresponde al jugador");

  let propietario: string;
  try {
    propietario = await itemsLectura.ownerOf(BigInt(tokenId as string | number));
  } catch {
    throw new ErrorHttp(404, "Ese objeto no existe");
  }
  if (propietario !== jugadorDir) throw new ErrorHttp(403, "No eres el propietario de ese objeto");
  firmasUsadas.add(firma);
}

/** Pide a la cuenta del juego que suba el nivel, tal como lo hace el servidor en el informe (flujo 4.6). */
async function subirNivelOnChain(tokenId: bigint, niveles: number) {
  return enCola(async () => {
    const [, , nivelActual] = await itemsLectura.obtenerAtributos(tokenId);
    if (nivelActual >= BigInt(NIVEL_MAXIMO)) throw new ErrorHttp(400, `El objeto ya esta en el nivel maximo (${NIVEL_MAXIMO})`);
    const nuevo = Math.min(Number(nivelActual) + niveles, NIVEL_MAXIMO);
    const tx = await itemsJuego.subirNivel(tokenId, nuevo);
    await tx.wait();
    return { nivelAnterior: Number(nivelActual), nivelNuevo: nuevo, txHash: tx.hash as string };
  });
}

// Flujo 4.1 - la cuenta del juego (autorizada por el administrador) entrega el objeto de la mision.
async function crearObjetoOnChain(jugadorDir: string, tipoId: bigint, nivel: number, rareza: number, uri: string) {
  return enCola(async () => {
    const tx = await itemsJuego.crearObjeto(jugadorDir, tipoId, nivel, rareza, uri);
    const recibo = await tx.wait();
    for (const log of recibo?.logs ?? []) {
      if (log.address.toLowerCase() !== config.itemsAddress.toLowerCase()) continue;
      const evento = itemsJuego.interface.parseLog(log);
      if (evento?.name === "ObjetoCreado") return { tokenId: (evento.args.tokenId as bigint).toString(), txHash: tx.hash as string };
    }
    throw new ErrorHttp(502, "La transaccion se envio pero no se encontro el objeto creado");
  });
}

// --------------------------------------------------------------------------

app.get(
  "/api/salud",
  asincrono(async (_req, res) => {
    const autorizada: boolean = await itemsLectura.cuentasJuego(cuentaJuego.address);
    res.json({
      ok: true,
      items: config.itemsAddress,
      cuentaJuego: cuentaJuego.address,
      cuentaJuegoTieneRol: autorizada,
      saldoCuentaJuego: (await provider.getBalance(cuentaJuego.address)).toString(),
      pinata: pinataActivo,
    });
  }),
);

app.get("/api/misiones", (_req, res) => {
  res.json({ misiones: MISIONES, precioPiedra: PRECIO_PIEDRA, nivelesPorPiedra: NIVELES_POR_PIEDRA });
});

app.get("/api/jugador/:direccion", (req, res) => {
  res.json(jugador(direccionValida(req.params.direccion)));
});

// Flujo 4.1 - el servidor comprueba la mision, define los valores iniciales y la cuenta del juego crea el objeto.
// Flujo 4.6 - las misiones de nivel suben un objeto a traves de la cuenta del juego.
app.post(
  "/api/misiones/completar",
  asincrono(async (req, res) => {
    const dir = direccionValida(req.body?.jugador);
    const mision = MISIONES.find((m) => m.id === Number(req.body?.misionId));
    if (!mision) throw new ErrorHttp(404, "La mision no existe");
    const j = jugador(dir);
    if (j.completadas.includes(mision.id)) throw new ErrorHttp(409, "Ya completaste esta mision");
    if (mision.requiere && !j.completadas.includes(mision.requiere)) {
      const previa = MISIONES.find((m) => m.id === mision.requiere);
      throw new ErrorHttp(409, `Primero completa "${previa?.nombre}"`);
    }

    // La mision se reserva antes de las comprobaciones lentas: dos clics seguidos no la cuentan dos veces.
    // Si algo falla (tipo sin crear, IPFS, cadena), se libera para que el jugador pueda reintentar.
    j.completadas.push(mision.id);
    try {
      if (mision.tipo === "objeto") {
        const tipoId = await buscarTipoId(mision.objeto!);
        if (tipoId === null) {
          throw new ErrorHttp(409, `El administrador aun no creo el tipo "${mision.objeto}" en el contrato`);
        }
        // Premio aleatorio: la rareza y el nivel salen de la tabla de la region (ver juego.ts).
        const premio = sortearPremio(mision);
        let uri: string;
        try {
          uri = await metadatosDeMision({ ...mision, rareza: premio.rareza });
        } catch (e) {
          throw new ErrorHttp(502, `No se pudo subir el objeto a IPFS: ${(e as Error).message}`);
        }
        let entregado: { tokenId: string; txHash: string };
        try {
          entregado = await crearObjetoOnChain(dir, tipoId, premio.nivel, premio.rareza, uri);
        } catch (e) {
          if (e instanceof ErrorHttp) throw e;
          const err = e as { shortMessage?: string; reason?: string };
          throw new ErrorHttp(502, `No se pudo entregar el objeto: ${err.reason || err.shortMessage || "la cadena lo rechazo"}`);
        }
        const entrega = registrarEntrega({
          jugador: dir,
          misionId: mision.id,
          tipoId: tipoId.toString(),
          nombre: mision.objeto!,
          nivelInicial: premio.nivel,
          rareza: premio.rareza,
          uri,
          ...entregado,
        });
        j.monedas += mision.monedas;
        res.json({ mensaje: `Mision completada. Recibiste ${mision.objeto} #${entregado.tokenId} (${NOMBRES_RAREZA[premio.rareza]}, nivel ${premio.nivel}).`, entrega, jugador: j });
        return;
      }

      // mision de nivel
      const { tokenId, mensaje, firma } = req.body ?? {};
      if (tokenId === undefined || tokenId === "") throw new ErrorHttp(400, "Indica el objeto que subira de nivel");
      await verificarPropietario("mision", dir, tokenId, mensaje, firma);
      const resultado = await subirNivelOnChain(BigInt(tokenId), mision.nivelesQueSube!);
      j.monedas += mision.monedas;
      res.json({ mensaje: "Mision completada.", ...resultado, jugador: j });
    } catch (e) {
      j.completadas = j.completadas.filter((id) => id !== mision.id);
      throw e;
    }
  }),
);

app.get("/api/solicitudes", (_req, res) => {
  res.json({ solicitudes: [...solicitudes].reverse() });
});

app.post("/api/tienda/comprar-piedra", (req, res) => {
  const j = jugador(direccionValida(req.body?.jugador));
  if (j.monedas < PRECIO_PIEDRA) throw new ErrorHttp(402, "No tienes monedas suficientes");
  j.monedas -= PRECIO_PIEDRA;
  j.piedras += 1;
  res.json({ mensaje: "Compraste una piedra morada (objeto interno del juego, no es un NFT).", jugador: j });
});

// Flujo 4.6 - el jugador usa la piedra: el servidor la consume, calcula el nivel y la cuenta del juego lo registra.
app.post(
  "/api/piedras/usar",
  asincrono(async (req, res) => {
    const dir = direccionValida(req.body?.jugador);
    const { tokenId, mensaje, firma } = req.body ?? {};
    const j = jugador(dir);
    if (j.piedras < 1) throw new ErrorHttp(400, "No tienes piedras moradas");
    await verificarPropietario("piedra", dir, tokenId, mensaje, firma);

    j.piedras -= 1;
    try {
      const resultado = await subirNivelOnChain(BigInt(tokenId), NIVELES_POR_PIEDRA);
      res.json({ mensaje: "La piedra se consumio y el nivel se registro en la cadena.", ...resultado, jugador: j });
    } catch (e) {
      j.piedras += 1; // si la cadena rechazo la subida, no se pierde la piedra
      throw e;
    }
  }),
);

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof ErrorHttp) {
    res.status(error.estado).json({ error: error.message });
    return;
  }
  console.error(error);
  const e = error as { shortMessage?: string; reason?: string; message?: string };
  res.status(500).json({ error: e.shortMessage || e.reason || e.message || "Error interno" });
});

async function iniciar() {
  const red = await provider.getNetwork();
  if (red.chainId !== 11155111n) console.warn(`Aviso: el RPC no es Sepolia (chainId ${red.chainId})`);
  const codigo = await provider.getCode(config.itemsAddress);
  if (codigo === "0x") throw new Error(`No hay ningun contrato en ${config.itemsAddress}. Revisa ITEMS_ADDRESS.`);
  if (!(await itemsLectura.cuentasJuego(cuentaJuego.address))) {
    console.warn(`Aviso: ${cuentaJuego.address} NO esta autorizada como cuenta de juego en el contrato; no podra entregar objetos ni subir niveles.`);
  }
  if ((await provider.getBalance(cuentaJuego.address)) === 0n) {
    console.warn("Aviso: la cuenta del juego no tiene ETH de Sepolia para pagar el gas.");
  }
  if (!pinataActivo) console.warn("Aviso: PINATA_JWT vacio; los objetos se crearan sin imagen ni metadatos en IPFS.");

  const previo = await cargarEstado();
  console.log(`Estado del juego: ${nombreAlmacen} (${previo.jugadores} jugadores, ${previo.solicitudes} solicitudes recuperadas)`);

  app.listen(config.port, () => {
    console.log(`Servidor del juego en http://localhost:${config.port}`);
    console.log(`Cuenta del juego: ${cuentaJuego.address}`);
  });
}

// Al apagar (Ctrl+C o reinicio de Render) se guarda lo pendiente antes de salir.
for (const senal of ["SIGINT", "SIGTERM"] as const) {
  process.on(senal, () => {
    void guardarYa().finally(() => process.exit(0));
  });
}

iniciar().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
