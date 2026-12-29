import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { listarEquipe, nomeDe } from '@/lib/pessoas'
import { agoraSP } from '@/lib/format'
import { toISO } from '@/lib/cronograma'
import type { Etapa, Tarefa } from '@/lib/tarefas'
import type { ResumoVistoria } from '@/lib/vistorias'
import { Detalhe } from './detalhe'

export const dynamic = 'force-dynamic'

export default async function ProjetoPage({ params, searchParams }: { params: { id: string }; searchParams: { aba?: string } }) {
  const supabase = createClient()
  const [{ data: projeto }, { data: etapas }, { data: tarefas }, equipe, vist] = await Promise.all([
    supabase.from('projects').select('id, name, area_m2, start_date, due_date, clients(name)').eq('id', params.id).single(),
    supabase.from('project_phases').select('id, name, position, start_date, end_date').eq('project_id', params.id).order('position'),
    supabase.from('tasks').select('id, phase_id, title, description, due_date, done, assignee_id, checklist, notes, position').eq('project_id', params.id).order('position'),
    listarEquipe(),
    supabase
      .from('site_inspections')
      .select('id, inspection_date, title, created_by, site_inspection_items(resolved)')
      .eq('project_id', params.id)
      .order('inspection_date', { ascending: false })
      .order('created_at', { ascending: false }),
  ])
  if (!projeto) notFound()

  // Se as tabelas da Vistoria ainda não existem no banco, a aba avisa em vez de quebrar.
  const vistorias: ResumoVistoria[] | null = vist.error
    ? null
    : (vist.data ?? []).map((v) => {
        const itens = (v.site_inspection_items ?? []) as { resolved: boolean }[]
        return {
          id: v.id as string,
          inspection_date: v.inspection_date as string,
          title: v.title as string | null,
          created_by: v.created_by as string | null,
          total: itens.length,
          pendentes: itens.filter((i) => !i.resolved).length,
        }
      })
  const abas = ['tarefas', 'cronograma', 'vistoria'] as const
  const abaInicial = abas.find((a) => a === searchParams.aba) ?? 'tarefas'

  const cliente = (projeto.clients as unknown as { name: string } | null)?.name

  return (
    <div className="screen active" id="screen-projeto-detalhe">
      <Link href="/projetos" className="back-row">
        <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>
        <span style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Projetos</span>
      </Link>
      <Detalhe
        hoje={toISO(agoraSP().date)}
        projeto={{
          id: projeto.id,
          titulo: cliente ? `${projeto.name} — ${cliente}` : projeto.name,
          area: projeto.area_m2 as number | null,
          inicio: projeto.start_date as string | null,
          fim: projeto.due_date as string | null,
        }}
        etapas={(etapas ?? []) as Etapa[]}
        tarefas={(tarefas ?? []) as Tarefa[]}
        equipe={Object.fromEntries(equipe.map((p) => [p.id, nomeDe(p)]))}
        vistorias={vistorias}
        abaInicial={abaInicial}
      />
    </div>
  )
}
