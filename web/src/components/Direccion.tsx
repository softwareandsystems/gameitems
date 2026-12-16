import { corta, urlDireccion } from '../lib/format'

export function Direccion({ valor, yo }: { valor: string; yo?: boolean }) {
  return (
    <a className="direccion" href={urlDireccion(valor)} target="_blank" rel="noreferrer" title={valor}>
      {corta(valor)}
      {yo && <span className="etiqueta-yo">tú</span>}
    </a>
  )
}
