import { RAREZAS } from '../lib/format'
import type { Objeto } from '../lib/items'

export interface Filtro {
  texto: string
  tipo: string
  rareza: string
  soloVenta: boolean
}

export const FILTRO_VACIO: Filtro = { texto: '', tipo: '', rareza: '', soloVenta: false }

const normal = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

export function filtrar(objetos: Objeto[], f: Filtro): Objeto[] {
  const q = normal(f.texto).replace(/^#/, '')
  return objetos.filter(
    (o) =>
      (!q || normal(o.nombre).includes(q) || o.id.toString() === q) &&
      (!f.tipo || o.nombre === f.tipo) &&
      (!f.rareza || String(o.rareza) === f.rareza) &&
      (!f.soloVenta || !!o.venta),
  )
}

/** Barra para buscar por nombre y filtrar por tipo y rareza: nadie tiene que saber el número del objeto. */
export function BarraFiltros({ objetos, filtro, alCambiar, conVenta = false }: { objetos: Objeto[]; filtro: Filtro; alCambiar: (f: Filtro) => void; conVenta?: boolean }) {
  const tipos = [...new Set(objetos.map((o) => o.nombre))].sort()
  const cambiar = (parcial: Partial<Filtro>) => alCambiar({ ...filtro, ...parcial })
  return (
    <div className="filtros">
      <input value={filtro.texto} onChange={(e) => cambiar({ texto: e.target.value })} placeholder="Buscar por nombre…" />
      <select value={filtro.tipo} onChange={(e) => cambiar({ tipo: e.target.value })} aria-label="Tipo">
        <option value="">Todos los tipos</option>
        {tipos.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <select value={filtro.rareza} onChange={(e) => cambiar({ rareza: e.target.value })} aria-label="Rareza">
        <option value="">Toda rareza</option>
        {RAREZAS.map((r, i) => (
          <option key={r} value={i}>
            {r}
          </option>
        ))}
      </select>
      {conVenta && (
        <label className="casilla casilla-s">
          <input type="checkbox" checked={filtro.soloVenta} onChange={(e) => cambiar({ soloVenta: e.target.checked })} />
          Solo en venta
        </label>
      )}
    </div>
  )
}
