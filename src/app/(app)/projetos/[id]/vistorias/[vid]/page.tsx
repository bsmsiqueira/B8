import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { listarEquipe, nomeDe } from '@/lib/pessoas'
import { BUCKET_VISTORIAS, type ItemVistoria } from '@/lib/vistorias'
import { Vistoria } from './vistoria'

export const dynamic = 'force-dynamic'

export default async function VistoriaPage({ params }: { params: { id: string; vid: string } }) {
  const supabase = createClient()
  const [{ data: v }, { data: projeto }, { data: itens }, equipe] = await Promise.all([
    supabase
      .from('site_inspections')
      .select('id, org_id, project_id, inspection_date, title, notes, created_by')
      .eq('id', params.vid)
      .eq('project_id', params.id)
      .single(),
    supabase.from('projects').select('id, name, clients(name)').eq('id', params.id).single(),
    supabase
      .from('site_inspection_items')
      .select('id, room, description, resolved, position, site_inspection_photos(id, storage_path, position)')
      .eq('inspection_id', params.vid)
      .order('position'),
    listarEquipe(),
  ])
  if (!v || !projeto) notFound()

  type FotoRow = { id: string; storage_path: string; position: number }
  const linhas = (itens ?? []) as unknown as (Omit<ItemVistoria, 'fotos'> & { site_inspection_photos: FotoRow[] | null })[]

  // Fotos ficam numa pasta privada: geramos links temporários (2 h) para exibir.
  const paths = linhas.flatMap((i) => (i.site_inspection_photos ?? []).map((f) => f.storage_path))
  const urls = new Map<string, string>()
  if (paths.length) {
    const { data: assinadas } = await supabase.storage.from(BUCKET_VISTORIAS).createSignedUrls(paths, 60 * 60 * 2)
    for (const a of assinadas ?? []) if (a.path && a.signedUrl) urls.set(a.path, a.signedUrl)
  }

  const lista: ItemVistoria[] = linhas.map((i) => ({
    id: i.id,
    room: i.room,
    description: i.description,
    resolved: i.resolved,
    position: i.position,
    fotos: [...(i.site_inspection_photos ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((f) => ({ id: f.id, storage_path: f.storage_path, url: urls.get(f.storage_path) ?? null })),
  }))

  const cliente = (projeto.clients as unknown as { name: string } | null)?.name

  return (
    <div className="screen active" id="screen-vistoria">
      <Link href={`/projetos/${params.id}?aba=vistoria`} className="back-row">
        <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>
        <span style={{ fontSize: 13, color: 'var(--ink-soft)' }}>{cliente ? `${projeto.name} — ${cliente}` : projeto.name}</span>
      </Link>
      <Vistoria
        vistoria={{
          id: v.id as string,
          orgId: v.org_id as string,
          projectId: v.project_id as string,
          data: v.inspection_date as string,
          titulo: (v.title as string | null) ?? '',
          notas: (v.notes as string | null) ?? '',
          autor: v.created_by ? (equipe.find((p) => p.id === v.created_by) ? nomeDe(equipe.find((p) => p.id === v.created_by)!) : null) : null,
        }}
        itens={lista}
      />
    </div>
  )
}
