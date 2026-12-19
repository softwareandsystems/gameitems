import { useState } from 'react'
import { cargarTodos, type Objeto } from '../lib/items'
import { mismaDireccion } from '../lib/format'
import { useCarga } from '../lib/useCarga'
import { BarraFiltros, FILTRO_VACIO, filtrar } from './Catalogo'
import { Cargando, ErrorCarga } from './Estado'
import { Ranura } from './Objeto'

/** Elegir un objeto de otros jugadores tocándolo, sin escribir ningún número. */
export function SelectorObjeto({ cuenta, elegido, alElegir }: { cuenta: string; elegido: Objeto | null; alElegir: (o: Objeto) => void }) {
  const { datos, cargando, error, recargar } = useCarga(cargarTodos, [])
  const [filtro, setFiltro] = useState(FILTRO_VACIO)
  if (cargando && !datos) return <Cargando />
  if (error) return <ErrorCarga mensaje={error} alReintentar={recargar} />
  const ajenos = (datos ?? []).filter((o) => !mismaDireccion(o.propietario, cuenta))
  const lista = filtrar(ajenos, filtro)
  return (
    <>
      <BarraFiltros objetos={ajenos} filtro={filtro} alCambiar={setFiltro} />
      {ajenos.length === 0 && <p className="vacio">Aún no hay objetos de otros jugadores.</p>}
      {ajenos.length > 0 && lista.length === 0 && <p className="vacio">Ningún objeto coincide.</p>}
      {lista.length > 0 && (
        <div className="rejilla rejilla-s">
          {lista.map((o) => (
            <Ranura key={o.id.toString()} objeto={o} activa={elegido?.id === o.id} enVenta={!!o.venta} alElegir={() => alElegir(o)} />
          ))}
        </div>
      )}
    </>
  )
}
