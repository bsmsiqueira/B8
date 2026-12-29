export type ResumoVistoria = {
  id: string
  inspection_date: string
  title: string | null
  created_by: string | null
  total: number
  pendentes: number
}

export type FotoItem = { id: string; storage_path: string; url: string | null }

export type ItemVistoria = {
  id: string
  room: string | null
  description: string
  resolved: boolean
  position: number
  fotos: FotoItem[]
}

export const BUCKET_VISTORIAS = 'vistorias'

/** Ambientes mais comuns, sugeridos no campo (a pessoa pode digitar outro). */
export const AMBIENTES = [
  'Sala', 'Cozinha', 'Área de serviço', 'Suíte', 'Quarto', 'Banheiro', 'Lavabo',
  'Varanda', 'Circulação', 'Escritório', 'Área externa', 'Fachada',
]

const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const dias = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

/** "seg, 29 dez 2026" */
export function dataVistoria(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return `${dias[dt.getDay()]}, ${d} ${meses[m - 1]} ${y}`
}
