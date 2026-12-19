# GameItems

Prototipo (Grupo 3, UPAO) para registrar en Ethereum la propiedad de objetos de videojuegos como NFT (ERC-721), probado en la red de pruebas **Sepolia**.

**No hay servidores.** Las reglas del juego (misiones, premios al azar, monedas, piedras) las ejecuta un contrato, `Misiones`; el jugador lo llama directamente con MetaMask y paga su propio gas. La web son archivos estáticos que leen la cadena.

```
gameitems/
├─ contracts/   Solidity: GameItems.sol, Marketplace.sol, Arena.sol, Misiones.sol  (se despliegan desde Remix)
├─ web/         interfaz estática (Vite + React + TypeScript + ethers v6)
└─ metadata/    imágenes de los objetos y script único que sube los metadatos a IPFS
```

## Qué hace cada pieza

| Pieza | Función | Flujo del informe |
|---|---|---|
| `GameItems.sol` | NFT ERC-721 con nombre, nivel y rareza; tope de unidades por tipo; roles | 4.1, 4.2, 4.3, 4.6 |
| `Misiones.sol` | El juego: mapa de 30 misiones, sorteo de rareza y nivel, monedas, piedras. Es la **cuenta de juego** autorizada en `GameItems` | 4.1, 4.6 |
| `Marketplace.sol` | Intercambios entre jugadores y ventas directas, atómicos | 4.4, 4.5 |
| `Arena.sol` | App externa de ejemplo: solo entra quien tenga una Espada del Dragón con un nivel mínimo que se fija al desplegar (10 en este prototipo) | 4.7 |
| `web/` | Dos accesos: jugador (mochila, misiones, intercambios, compra, consulta, Arena) y administrador, verificado con el contrato | todos |

### Quién puede qué

Los contratos usan solo lo visto en clase: `ERC721`, `Ownable`, `struct`, `mapping`, `modifier`, `event` e `interface`.

- **Administrador** (el `owner`, con `Ownable`): crea los tipos de objeto, autoriza o retira cuentas de juego, carga el mapa de misiones y fija la carpeta de metadatos. No puede mover objetos de los jugadores ni subir niveles.
- **Cuenta de juego** (`cuentasJuego` en `GameItems`): crea los objetos de las misiones (`crearObjeto`, siempre dentro del tope de cada tipo, nivel 1 a 50 y rareza 0 a 3) y sube niveles (`subirNivel`: nunca baja, máximo 50). Aquí es **el contrato `Misiones`**: ninguna persona guarda su clave, y el administrador puede retirarle el permiso con `retirarJuego`.
- **Jugador**: dueño de sus objetos. Inicia y reclama misiones, compra y usa piedras, transfiere, vende e intercambia.
- **Quien despliega no tiene ningún permiso por serlo.** El administrador es la dirección que se pasa como `_administrador`.

### Entrar a la web: dos accesos separados

Al abrir la web aparece la pantalla de entrada con **Jugador** y **Administrador**. «Iniciar sesión» es conectar MetaMask; no hay usuarios ni contraseñas. La web compara la cuenta con `owner()` del contrato y decide qué mostrar; lo que protege de verdad es el contrato (`onlyOwner`, `esCuentaJuego`). Sin billetera solo se puede «Explorar objetos».

## Las misiones, dentro del contrato

El mapa tiene **30 misiones en 5 regiones** (Bosque Susurrante, Montañas Heladas, Desierto Ardiente, Mazmorra Profunda y Reino del Dragón). Se desbloquean en orden y el premio sube de 10 monedas a 500. Veinte **entregan un objeto** de alguno de los 9 tipos y diez **suben el nivel** de un objeto del jugador.

Cada misión tiene dos pasos, ambos transacciones del jugador:

1. `iniciarMision(id)`: el contrato anota el momento (la anterior debe estar completada).
2. `reclamarMision(id, tokenId)`: cuando pasó el tiempo de la misión (20, 30, 45, 60 o 90 s según la región) el contrato paga las monedas y entrega el objeto o sube el nivel. `tokenId` solo se usa en las misiones de nivel.

**El objeto es aleatorio.** El contrato sortea la rareza con una tabla por región (Común / Raro / Épico / Legendario, en %): Bosque 70/25/5/0, Montañas 45/35/17/3, Desierto 25/40/27/8, Mazmorra 0/45/40/15 y Reino del Dragón 0/20/50/30. Cada misión fija una rareza mínima; a más rareza, más nivel (+2 por escalón, más 0 a 2 al azar). La web no muestra las probabilidades.

**Limitación honesta del azar:** se calcula con `block.prevrandao`, el jugador y un contador. Es suficiente para una red de pruebas, pero no es verificable como un oráculo (VRF): un validador podría influir en el resultado. Mejora futura: Chainlink VRF.

**Monedas y piedras:** `monedas[jugador]` y `piedras[jugador]` están en el contrato. Todos empiezan con 0. La piedra morada cuesta 50 monedas (`comprarPiedra`) y sube 5 niveles a un objeto propio (`usarPiedra`).

**Seguridad básica:** cada misión se completa una sola vez por jugador, el estado se marca antes de llamar a `GameItems`, y para subir nivel el contrato comprueba que el objeto sea del jugador.

El **Marketplace** vende solo por ETH; las monedas del juego no se pueden cambiar por dinero ni por objetos.

## Metadatos en IPFS, sin servidor

Hay 9 tipos × 4 rarezas = **36 archivos JSON** (nombre, descripción, imagen, rareza) y 9 imágenes SVG (`metadata/imagenes`). Se suben **una sola vez** con `metadata/subir.mjs`; cada objeto que entrega el contrato apunta a `<baseURI><tipoId>-<rareza>.json`. El administrador fija `baseURI` en la web (*Misiones → Carpeta de metadatos*) o con `fijarBaseURI`.

```powershell
# metadata/.env (no se sube a GitHub): PINATA_JWT=<tu JWT de Pinata>
node --env-file=metadata/.env metadata/subir.mjs
```

El script imprime `ipfs://<CID>/` y lo guarda en `metadata/resultado.json`. La carpeta publicada para este prototipo ya está en `resultado.json`. El nivel no va en el JSON porque cambia y vive en el contrato. IPFS no garantiza permanencia por sí solo: alguien debe mantener los archivos anclados (límite reconocido en el informe). La web usa `gateway.pinata.cloud` por defecto (`VITE_IPFS_GATEWAY`).

Si un objeto se creó sin IPFS (porque aún no se había fijado la carpeta), el administrador puede asignarla **una sola vez** (`asignarURI`, *Forja → Objetos sin IPFS*).

## Puesta en marcha

Ver [DESPLIEGUE.md](DESPLIEGUE.md) (si lo tienes) o los pasos resumidos:

1. **Remix** (https://remix.ethereum.org), red Sepolia con *Injected Provider - MetaMask*, en este orden:
   1. `GameItems(_administrador, _cuentaJuego)`: para `_cuentaJuego` usa cualquier otra cuenta de pruebas; se retira después.
   2. `Marketplace(_direccionItems)`.
   3. `Arena(_direccionItems, _tipoRequerido = 1, _nivelMinimo = 10)`.
   4. `Misiones(_administrador, _direccionItems)`.
   Anota las 4 direcciones y el número de bloque de despliegue de `GameItems` y de `Misiones`.
2. **Web** (`web/`): copia `.env.example` como `.env`, completa las direcciones, `VITE_DEPLOY_BLOCK`, `VITE_MISIONES_BLOCK` y `VITE_METADATA_URI`; luego `npm install` y `npm run dev`.
3. **Puesta a punto con la cuenta administradora** (todo desde la web):
   1. *Forja → Crear los tipos del juego* (9 firmas; la Espada va primero porque Arena la reconoce como tipo 1).
   2. *Misiones*: **1.** Autorizar el contrato, **2.** Fijar la carpeta de metadatos, **3.** Cargar el mapa (5 firmas, una por región).
   3. *Juegos*: retirar la cuenta de juego vieja del despliegue (ya no hace falta).
4. **Jugar** con una cuenta jugador: *Misiones* → elegir una → *Iniciar* → esperar → *Reclamar*. Probar la piedra del *Mercader*, *Transferir*, *Vender* e *Intercambiar* con una segunda cuenta, y la *Arena*.

La web es estática: se publica en Vercel (o cualquier hosting estático) con *Root Directory* `web`, *Build Command* `npm run build` y *Output* `dist`. Las variables `VITE_*` son públicas: nunca pongas claves ahí. No hay nada más que desplegar.

## Medir el gas (tabla del informe)

Medido con Hardhat: `iniciarMision` ≈ 52 000, `reclamarMision` con objeto ≈ 296 000, con nivel ≈ 104 000, `comprarPiedra` ≈ 53 000, `usarPiedra` ≈ 61 000. En Remix, cada transacción muestra *gas used*; mide `ofrecerIntercambio`, `aceptarIntercambio`, `publicarVenta`, `comprar` y `entrar` y arma la tabla.

## Límites del prototipo (para el informe)

- El azar de las misiones sale del bloque (`prevrandao`): no es verificable como un VRF.
- El jugador paga el gas de cada paso del juego (iniciar y reclamar son dos transacciones).
- La rareza mínima, las duraciones y los premios los fija el administrador al cargar las misiones; cargar de nuevo solo agrega al final, no cambia las ya cargadas.
- No hay catálogo de ventas indexado: el Mercado lista lo que encuentra por eventos.
- Una venta o un intercambio queda «desactualizado» si el dueño transfiere el objeto; el contrato lo detecta y revierte sin mover nada.
- El inventario se arma recorriendo los identificadores (`tokensDe`): es lectura sin gas, pero con muchos objetos convendría un indexador.
- La web consulta eventos desde `VITE_DEPLOY_BLOCK` / `VITE_MISIONES_BLOCK`; si están en 0 solo mira los últimos 200 000 bloques. `VITE_RPC_URLS` acepta varios nodos separados por coma.
