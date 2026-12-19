# GameItems

Prototipo (Grupo 3, UPAO) para registrar en Ethereum la propiedad de objetos de videojuegos como NFT (ERC-721), probado en la red de pruebas **Sepolia**.

```
gameitems/
├─ contracts/   Solidity: GameItems.sol, Marketplace.sol, Arena.sol  (se despliegan desde Remix)
├─ server/      servidor del juego simulado (Node + TypeScript): misiones, tienda, subida de nivel
├─ web/         interfaz (Vite + React + TypeScript + ethers v6)
└─ metadata/    imágenes de los objetos (el servidor las sube a IPFS con Pinata)
```

## Qué hace cada pieza

| Pieza | Función | Flujo del informe |
|---|---|---|
| `GameItems.sol` | NFT ERC-721 con nombre, nivel y rareza; tope de unidades por tipo; roles | 4.1, 4.2, 4.3, 4.6 |
| `Marketplace.sol` | Intercambios entre jugadores y ventas directas, atómicos | 4.4, 4.5 |
| `Arena.sol` | App externa de ejemplo: solo entra quien tenga una Espada del Dragón con un nivel mínimo que se fija al desplegar (10 en este prototipo, igual que en el informe) | 4.7 |
| `server/` | Simula el servidor de la empresa; usa la cuenta del juego para subir niveles | 4.1, 4.6 |
| `web/` | Dos accesos: jugador (mochila, intercambios, compra, consulta, misiones, Arena) y administrador, verificado con el contrato | todos |

### Cuentas con permisos (se indican al desplegar)

Los contratos usan solo lo visto en clase: `ERC721`, `Ownable`, `struct`, `mapping`, `modifier`, `event` e `interface`.

- **Administrador** (el `owner` del contrato, con `Ownable`): crea los tipos, autoriza o retira cuentas de juego, asigna la dirección IPFS de un objeto que quedó sin ella y puede crear objetos a mano (Forja). No puede mover objetos ya creados ni subir niveles.
- **Cuentas de juego** (`cuentasJuego`): **entregan los objetos de las misiones** (`crearObjeto`, con el modificador `puedeCrear`, siempre dentro del tope de cada tipo, nivel 1 a 50 y rareza 0 a 3) y **suben el nivel** (`subirNivel`, con `esCuentaJuego`: nunca baja, máximo 50). No pueden crear tipos ni mover objetos. Hay una por cada juego o servidor: al desplegar se indica la primera (`_cuentaJuego`) y el administrador autoriza o retira otras con `autorizarJuego` / `retirarJuego` (pantalla **Juegos** de la vista de administrador).
- El administrador y la cuenta de juego deben ser **cuentas distintas** (el contrato lo exige).
- Cada servidor de juego usa su propia clave privada (`GAME_PRIVATE_KEY`) y debe estar autorizado.
- **Quien despliega no tiene ningún permiso por serlo.** El administrador es la dirección que pasas como `_administrador`; puede ser o no la cuenta que despliega.
- Como en cualquier `Ownable`, el administrador puede transferir su propiedad (`transferOwnership`). Si te equivocas de dirección al desplegar, se vuelve a desplegar.

### Entrar a la web: dos accesos separados

Al abrir la web aparece la pantalla de entrada con **Jugador** y **Administrador**. «Iniciar sesión» es conectar la billetera de MetaMask; no hay usuarios ni contraseñas.

| Quién | Qué pasa |
|---|---|
| Cualquier cuenta que entra como **Jugador** | Ve solo su área: mochila, intercambios, compra, consulta, misiones y Arena |
| La cuenta administradora que entra como **Administrador** | Ve solo el área de administración: entregas (historial), forja, cuentas de juego y sistema |
| Una cuenta que NO es administradora y elige **Administrador** | «Acceso denegado»; puede entrar como jugador o cambiar de cuenta |
| Sin billetera | Solo «Explorar objetos» |

La web compara la cuenta con `owner()` y `cuentasJuego()` del contrato. Esto solo decide qué se muestra: lo que protege de verdad es el contrato, que rechaza cualquier operación de administrador (`onlyOwner`) o de juego (`esCuentaJuego`) hecha por otra cuenta.

La cuenta administradora también puede jugar: pulsa **Salir** y entra como Jugador. **Salir** cierra la sesión en la web (MetaMask sigue conectada, pero la web deja de usarla).

## Puesta en marcha

### 0. Cuentas y requisitos

- Node.js 20 o superior y MetaMask.
- Dos cuentas de MetaMask **solo para pruebas** (administrador y cuenta del juego) con ETH de Sepolia (faucet), y al menos una más como jugador.
- Nunca uses una cuenta con dinero real: la clave de la cuenta del juego va en `server/.env`.

### 1. Desplegar los contratos en Remix (https://remix.ethereum.org)

1. Crea los archivos `GameItems.sol`, `Marketplace.sol` y `Arena.sol` con el contenido de la carpeta `contracts/` (los imports de OpenZeppelin se resuelven solos).
2. Compila con la misma versión que usas en clase (los contratos declaran `>=0.8.2 <0.9.0`, igual que los del curso) y OpenZeppelin 5, como en `Ownable(msg.sender)`.
3. Pestaña *Deploy*: entorno **Injected Provider - MetaMask** en Sepolia. Despliega en este orden:
   1. `GameItems` con `_administrador` = cuenta administradora y `_cuentaJuego` = cuenta del juego (se despliega con cualquier cuenta con ETH).
   2. `Marketplace` con `_direccionItems` = dirección de `GameItems`.
   3. `Arena` con `_direccionItems`, `_tipoRequerido` = `1` (Espada del Dragón, el primer tipo que se crea) y `_nivelMinimo` = `10` (con 10, la espada legendaria de la Cueva del Dragón, que llega con nivel de 10 a 12, ya cumple el requisito).
4. Anota las 3 direcciones y el **número de bloque** de la transacción de despliegue de `GameItems` (Etherscan, campo *Block*).

### 2. Servidor del juego

```powershell
cd server
copy .env.example .env
# edita .env: ITEMS_ADDRESS y GAME_PRIVATE_KEY (clave de la cuenta del juego)
npm install
npm run dev
```

Al arrancar avisa si la cuenta del juego no tiene el rol o no tiene ETH.

### 3. Web

```powershell
cd web
copy .env.example .env
# edita .env: las 3 direcciones y VITE_DEPLOY_BLOCK
npm install
npm run dev
```

Abre http://localhost:5173 (Vite cambia de puerto si está ocupado; el servidor acepta cualquier puerto de localhost).

### 4. Primera prueba completa (en este orden)

1. Con la **cuenta administradora**: *Forja* → *Crear los tipos del juego* (9 firmas, una por tipo: Espada del Dragón, Escudo de Hielo, Armadura Dorada, Casco de Hierro, Botas Aladas, Arco Élfico, Bastón del Mago, Anillo de Fuego y Amuleto Lunar; la Espada debe ir primera porque Arena la reconoce como tipo 1).
2. Con una **cuenta jugador**: *Misiones* → *Completar misión* en «Cueva del Dragón». El servidor sube la imagen a IPFS y la cuenta del juego crea el objeto en el momento (unos segundos); llega a la *Mochila* sin que el administrador firme nada.
3. Como administrador: *Entregas* muestra el historial de objetos entregados (opcional).
4. Como jugador: *Mochila* muestra la espada. En *Misiones* (sección Mercader), compra una piedra morada y úsala: el servidor pide a la cuenta del juego subir el nivel (10 → 15).
5. *Arena* exige el nivel mínimo fijado al desplegar (10 en este prototipo): la espada de la misión ya entra. Para ver el recorrido «no entra, sube, entra», despliega la Arena con un mínimo mayor, por ejemplo 12.
6. Prueba *Transferir*, *Vender* e *Intercambiar* desde la mochila, *Mercado* (lista de objetos en venta, con filtros) y *Intercambios* (aceptar o cancelar) con una segunda cuenta jugador.

## Misiones y monedas

El tablero es un **mapa de 30 misiones en 5 regiones** (Bosque Susurrante, Montañas Heladas, Desierto Ardiente, Mazmorra Profunda y Reino del Dragón), de 6 misiones cada una. Se **desbloquean en orden** y el premio sube de 10 monedas (la primera) a 500 (la última). Las hay de dos tipos: 20 **entregan un objeto** de alguno de los **9 tipos** (5 armaduras, 3 espadas, 3 escudos, 2 cascos, 2 botas, 2 anillos, 1 arco, 1 bastón y 1 amuleto) y 10 **suben el nivel** de un objeto del jugador (de 2 a 5 niveles).

**El objeto que entrega una misión es aleatorio.** El servidor sortea la rareza con una tabla por región (Común / Raro / Épico / Legendario, en %): Bosque 70/25/5/0, Montañas 45/35/17/3, Desierto 25/40/27/8, Mazmorra 0/45/40/15 y Reino del Dragón 0/20/50/30. Cuanto más rara sale, más nivel trae (+2 por escalón, más 0 a 2 al azar), y la rareza se guarda en el contrato junto con el nivel. Así dos jugadores que completan la misma misión pueden recibir objetos distintos, que luego pueden vender o intercambiar. La «Cueva del Dragón» siempre da una espada legendaria, como en el ejemplo del informe. La ventana de la misión solo avisa de que la rareza es al azar; las probabilidades no se muestran al jugador. El sorteo lo hace el servidor (no el contrato): el informe ya dice que el servidor define los valores iniciales, y por eso el jugador debe confiar en que no los manipula. Las tablas y el mínimo de cada misión están en `server/src/juego.ts`.

Cada misión se completa **una sola vez por jugador**: el servidor lo registra y el mapa la marca como hecha. El servidor también rechaza (error 409) una misión cuyo requisito previo no se haya completado, así que no se puede saltar el orden llamando a la API. Si una misión falla (tipo sin crear, IPFS, cadena), se libera para reintentar. Un jugador parte con 50 monedas y gana 5 430 con todo el mapa; la piedra morada cuesta 50 y sube 5 niveles. Las misiones están en la lista `FILAS` de `server/src/juego.ts`: añadir una es añadir una fila. Las misiones de objeto necesitan que el tipo (Espada, Escudo, Armadura) esté creado en la Forja. Este registro se guarda (ver «Dónde se guarda el estado del juego»), así que no se pierde al reiniciar el servidor.

## Dónde se guarda el estado del juego

Monedas, piedras, misiones completadas y el historial de entregas **no están en la cadena**: son del servidor simulado. Se guardan así:

| Configuración | Dónde | Cuándo usarla |
|---|---|---|
| `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` en `server/.env` | Upstash (Redis gratuito, REST) | Al publicar en Render, porque su disco gratuito se borra |
| Sin esas variables | Archivo `server/datos-juego.json` | En tu computadora |

Se guarda después de cada cambio y también al apagar el servidor. Al arrancar se recupera; si la lectura falla, el servidor no arranca en blanco para no pisar datos buenos. La clave de Upstash incluye la dirección de `GameItems`: si se despliega un contrato nuevo, el juego empieza limpio. El token de Upstash es un secreto: solo en `server/.env` y en Render, nunca en GitHub ni en `web/`. Los NFT no dependen de esto.

## Publicar en internet (Vercel + Render)

La **web** va en Vercel y el **servidor del juego** en Render. Los contratos ya están en Sepolia y no cambian.

**Servidor en Render** (*New → Web Service*, conectando el repositorio):

| Campo | Valor |
|---|---|
| Root Directory | `server` |
| Build Command | `npm install` |
| Start Command | `npm start` |

Variables de entorno (en el panel de Render, no en el repositorio): `RPC_URL`, `ITEMS_ADDRESS`, `GAME_PRIVATE_KEY` (cuenta Juego de pruebas), `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` (para guardar el estado del juego), `PINATA_JWT` (opcional) y `WEB_ORIGIN` con la dirección de la web en Vercel (varias separadas por coma, sin barra final). Render define `PORT` solo. Comprueba con `https://<tu-servicio>.onrender.com/api/salud`.

**Web en Vercel** (*Add New → Project*): *Root Directory* `web`, framework Vite, *Build Command* `npm run build`, *Output* `dist`. Variables: `VITE_ITEMS_ADDRESS`, `VITE_MARKET_ADDRESS`, `VITE_ARENA_ADDRESS`, `VITE_DEPLOY_BLOCK`, `VITE_RPC_URLS`, `VITE_IPFS_GATEWAY` y `VITE_SERVER_URL` con la dirección `https` de Render. Todo lo que empieza con `VITE_` es público: nunca pongas ahí claves.

En el plan gratuito de Render el servidor se duerme tras un rato sin uso y el primer pedido tarda unos segundos. Con Upstash configurado no pierde monedas, piedras ni entregas al dormirse o reiniciarse; sin Upstash las perdería (los objetos no, que están en la cadena), porque el disco de Render gratis se borra.

## Imágenes y descripciones en IPFS (Pinata)

Sin esto todo funciona; los objetos se muestran con un icono según su tipo. Para subirlos a IPFS con Pinata:

1. Crea una cuenta en https://app.pinata.cloud y una **API Key** (*API Keys* → *New Key*, permiso de subir archivos). Copia el **JWT**.
2. En `server/.env`: `PINATA_JWT=<el JWT>`. El JWT queda solo en el servidor; la web nunca lo ve.
3. Comprueba que funciona: `cd server` y `npm run ipfs`. Sube las 3 imágenes (`metadata/imagenes`) y un JSON por objeto, y muestra los `ipfs://…`.
4. Desde ahí, cada misión de objeto sube su imagen y su JSON (nombre, descripción, imagen, rareza) la primera vez y guarda el resultado en `server/ipfs-cache.json`. La URI `ipfs://<CID del JSON>` es la que la cuenta del juego escribe al crear el objeto (se ve en *Entregas*, columna IPFS).
5. Para ver las imágenes en la web, en `web/.env` pon tu puerta de enlace dedicada de Pinata (*Gateways* en el panel): `VITE_IPFS_GATEWAY=https://<tu-gateway>.mypinata.cloud/ipfs/`. Por defecto usa `gateway.pinata.cloud` (la puerta pública de Pinata, con límites de uso); `ipfs.io` y `dweb.link` ya no sirven archivos directos.

El nivel no va en el JSON porque cambia y vive en el contrato. Para cambiar una imagen o descripción, edita el archivo o `server/src/juego.ts` y vuelve a ejecutar; los cambios generan un CID nuevo.

Si un objeto se creó sin IPFS, en *Forja → Objetos sin IPFS* el administrador puede poner la dirección `ipfs://…` **una sola vez** (`asignarURI`): si el objeto ya tiene una, el contrato no deja cambiarla. La dirección sale de `npm run ipfs` en `server/`.

La API de Pinata usada es `POST https://uploads.pinata.cloud/v3/files` con `network=public`. IPFS no garantiza permanencia por sí solo: alguien debe mantener los archivos anclados (límite reconocido en el informe).

## Medir el gas (tabla del informe)

En Remix, cada transacción muestra *gas used* en la consola. Pruebas medidas aparte con Hardhat: `crearObjeto` ≈ 188 000 gas, `subirNivel` ≈ 35 000, `transferFrom` ≈ 60 000. Mide las demás (`ofrecerIntercambio`, `aceptarIntercambio`, `publicarVenta`, `comprar`, `entrar`) en Remix y arma la tabla.

## Límites del prototipo (para el informe)

- Las misiones, la tienda, las monedas y las piedras viven **en memoria del servidor** y se pierden al reiniciarlo. Es lo que el informe llama confianza en el servidor.
- El servidor comprueba la propiedad mediante una firma de MetaMask (mensaje con marca de tiempo, vigencia 5 minutos, de un solo uso).
- No hay catálogo de ventas: el comprador necesita el identificador del objeto, como indica el informe.
- Una venta o un intercambio queda "desactualizado" si el dueño transfiere el objeto; el contrato lo detecta y revierte sin mover nada.
- El inventario se arma recorriendo los identificadores (`tokensDe`, como `verPosterDe` de clase): es lectura sin gas, pero con muchos objetos convendría un indexador.
- La web consulta eventos desde `VITE_DEPLOY_BLOCK`; si lo dejas en 0 solo mira los últimos 200 000 bloques.
- `VITE_RPC_URLS` acepta varios nodos separados por coma (con varios, la web usa un proveedor con respaldo).
