import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { listarEquipe, nomeDe } from '@/lib/pessoas'
import { agoraSP } from '@/lib/format'
import { toISO } from '@/lib/cronograma'
import type { Etapa, Tarefa } from '@/lib/tarefas'
import { Detalhe } from './detalhe'

export const dynamic = 'force-dynamic'

export default async function ProjetoPage({ params }: { params: { id: string } }) {
  const supabase = createClient()
  const [{ data: projeto }, { data: etapas }, { data: tarefas }, equipe] = await Promise.all([
    supabase.from('projects').select('id, name, area_m2, start_date, due_date, clients(name)').eq('id', params.id).single(),
    supabase.from('project_phases').select('id, name, position, start_date, end_date').eq('project_id', params.id).order('position'),
    supabase.from('tasks').select('id, phase_id, title, description, due_date, done, assignee_id, checklist, notes, position').eq('project_id', params.id).order('position'),
    listarEquipe(),
  ])
  if (!projeto) notFound()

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
      />
    </div>
  )
}
