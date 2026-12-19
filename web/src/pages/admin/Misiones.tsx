import { useState } from 'react'
import { Direccion } from '../../components/Direccion'
import { Cargando, ErrorCarga, RequiereWallet } from '../../components/Estado'
import { CONFIG, hay } from '../../config'
import { itemsCon, itemsLectura, misionesCon, misionesLectura } from '../../lib/contracts'
import { cargarTipos } from '../../lib/items'
import { claveTipo, MISIONES_DATOS, parametrosDeCarga, REGIONES, TIPOS_USADOS } from '../../lib/misiones'
import { useRoles } from '../../lib/roles'
import { useTx } from '../../lib/tx'
import { useCarga } from '../../lib/useCarga'
import { useWallet } from '../../lib/wallet'

export default function Misiones() {
  return <RequiereWallet>{() => (hay.misiones ? <Panel /> : <p className="error-campo">Falta configurar VITE_MISIONES_ADDRESS con la dirección del contrato Misiones.</p>)}</RequiereWallet>
}

const POR_REGION = MISIONES_DATOS.length / REGIONES.length

function Panel() {
  const { esAdmin } = useRoles()
  const { ocupado, ejecutar } = useTx()
  const { obtenerFirmante } = useWallet()
  const { datos, cargando, error, recargar } = useCarga(async () => {
    const [total, base, autorizado, tipos] = await Promise.all([
      misionesLectura.totalMisiones() as Promise<bigint>,
      misionesLectura.baseURI() as Promise<string>,
      itemsLectura.cuentasJuego(CONFIG.misiones) as Promise<boolean>,
      cargarTipos(),
    ])
    const porNombre = new Map(tipos.map((t) => [claveTipo(t.nombre), t.id]))
    const faltantes = TIPOS_USADOS.filter((n) => !porNombre.has(claveTipo(n)))
    return { total: Number(total), base, autorizado, porNombre, faltantes }
  }, [])
  const [carpeta, setCarpeta] = useState(CONFIG.metadatos)

  async function autorizar() {
    const firmante = await obtenerFirmante()
    if (await ejecutar('Autorizar el contrato Misiones', () => itemsCon(firmante).autorizarJuego(CONFIG.misiones))) recargar()
  }

  async function fijarCarpeta() {
    const firmante = await obtenerFirmante()
    if (await ejecutar('Fijar la carpeta de metadatos', () => misionesCon(firmante).fijarBaseURI(carpeta.trim()))) recargar()
  }

  /** Carga el mapa por regiones (una transacción por región) y solo lo que falta. */
  async function cargarMapa() {
    if (!datos) return
    const firmante = await obtenerFirmante()
    let desde = datos.total
    while (desde < MISIONES_DATOS.length) {
      const hasta = (Math.floor(desde / POR_REGION) + 1) * POR_REGION
      const p = parametrosDeCarga(desde, hasta, datos.porNombre)
      const region = REGIONES[MISIONES_DATOS[desde].region]
      if (!(await ejecutar(`Cargar misiones: ${region}`, () => misionesCon(firmante).cargarMisiones(p.tipos, p.numeros, p.rarezas, p.monedas, p.duraciones, p.regiones)))) break
      desde = hasta
    }
    recargar()
  }

  if (cargando && !datos) return <Cargando texto="Leyendo el contrato Misiones…" />
  if (error) return <ErrorCarga mensaje={error} alReintentar={recargar} />
  if (!datos) return null
  const completo = datos.total >= MISIONES_DATOS.length

  return (
    <>
      {!esAdmin && <p className="error-campo">Esta cuenta no es la administradora: solo puedes mirar.</p>}
      <p className="tenue">Pasos únicos para dejar el juego listo. Cada botón es una transacción firmada por el administrador.</p>

      <h2>1. Autorizar el contrato</h2>
      <p className="tenue">Misiones entrega los objetos y sube el nivel como cuenta de juego de GameItems. Dirección: <Direccion valor={CONFIG.misiones} /></p>
      {datos.autorizado ? (
        <p className="estado-ok">Autorizado.</p>
      ) : (
        <button className="btn" disabled={!esAdmin || ocupado} onClick={autorizar}>
          Autorizar Misiones
        </button>
      )}

      <h2>2. Carpeta de metadatos (IPFS)</h2>
      <p className="tenue">Cada objeto entregado apunta a «carpeta/tipo-rareza.json». Actual: {datos.base || 'sin fijar (los objetos se entregan sin dirección de IPFS)'}</p>
      <div className="formulario">
        <label className="campo campo-ancho">
          Carpeta
          <input value={carpeta} onChange={(e) => setCarpeta(e.target.value)} placeholder="ipfs://…/" spellCheck={false} />
        </label>
        <button className="btn" disabled={!esAdmin || ocupado || !carpeta.trim() || carpeta.trim() === datos.base} onClick={fijarCarpeta}>
          Fijar carpeta
        </button>
      </div>

      <h2>3. Cargar el mapa de misiones</h2>
      <p className="tenue">
        Cargadas en el contrato: {datos.total} de {MISIONES_DATOS.length} ({REGIONES.length} regiones, una transacción por región).
      </p>
      {datos.faltantes.length > 0 && <p className="error-campo">Primero crea en la Forja estos tipos: {datos.faltantes.join(', ')}.</p>}
      {completo ? (
        <p className="estado-ok">El mapa está completo.</p>
      ) : (
        <button className="btn" disabled={!esAdmin || ocupado || datos.faltantes.length > 0} onClick={cargarMapa}>
          {datos.total === 0 ? 'Cargar las misiones' : 'Cargar las que faltan'}
        </button>
      )}
    </>
  )
}
