import Link from 'next/link'
import { toISO } from '@/lib/cronograma'

export type ProjetoResumo = {
  id: string
  name: string
  status: string
  phase: string | null
  area_m2: number | null
  due_date: string | null
  clients: { name: string } | null
  tasks: { title: string; due_date: string | null; done: boolean }[]
}

export type Situacao = 'ok' | 'warn' | 'late'

const tarefasAtrasadas = (p: ProjetoResumo, hojeISO: string) =>
  (p.tasks ?? []).filter((t) => !t.done && t.due_date && t.due_date < hojeISO).length

/** Atrasado = prazo final vencido · Atenção = há tarefas atrasadas · No prazo = o resto. */
export function situacao(p: ProjetoResumo, hoje: Date): Situacao {
  const h = toISO(hoje)
  if (p.due_date && p.due_date < h) return 'late'
  if (tarefasAtrasadas(p, h) > 0) return 'warn'
  return 'ok'
}

const badge: Record<Situacao, { cls: string; label: string }> = {
  ok: { cls: 'badge badge-ok', label: 'No prazo' },
  warn: { cls: 'badge badge-warn', label: 'Atenção' },
  late: { cls: 'badge badge-late', label: 'Atrasado' },
}

const diasCurtos = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
function rotuloDia(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return `${diasCurtos[dt.getDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

/** Card de projeto no mesmo layout do protótipo. */
export function ProjectCard({ p, hoje }: { p: ProjetoResumo; hoje: Date }) {
  const h = toISO(hoje)
  const s = situacao(p, hoje)
  const titulo = p.clients?.name ? `${p.name} — ${p.clients.name}` : p.name
  const meta = [p.phase || 'Sem etapa definida', p.area_m2 ? `${Number(p.area_m2).toLocaleString('pt-BR')} m²` : null]
    .filter(Boolean)
    .join(' · ')

  // "Esta semana": tarefas abertas com prazo de hoje até domingo
  const domingo = new Date(hoje)
  domingo.setDate(hoje.getDate() + ((7 - hoje.getDay()) % 7))
  const fimSemana = toISO(domingo)
  const semana = (p.tasks ?? [])
    .filter((t) => !t.done && t.due_date && t.due_date >= h && t.due_date <= fimSemana)
    .sort((a, b) => (a.due_date! < b.due_date! ? -1 : 1))
    .slice(0, 3)
  const atrasadas = tarefasAtrasadas(p, h)

  return (
    <Link href={`/projetos/${p.id}`} className="project-card" style={{ display: 'block' }}>
      <div className="project-top">
        <div className="project-name">{titulo}</div>
        <span className={badge[s].cls}>{badge[s].label}</span>
      </div>
      <div className="project-meta" style={{ marginBottom: semana.length || atrasadas ? 12 : 0 }}>{meta}</div>
      {semana.length > 0 && (
        <div style={{ marginBottom: atrasadas ? 10 : 0 }}>
          <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--ink-soft)', textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: 7 }}>Esta semana</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {semana.map((t) => (
              <div key={t.title + t.due_date} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 12, color: 'var(--ink)' }}>{t.title}</span>
                <span style={{ fontSize: 11, color: 'var(--ink-soft)' }}>{rotuloDia(t.due_date!)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {atrasadas > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 10px', background: 'var(--red-light)', borderRadius: 7 }}>
          <svg width="13" height="13" fill="none" stroke="var(--red)" strokeWidth="2" viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
          <span style={{ fontSize: 11, color: 'var(--red)', fontWeight: 500 }}>{atrasadas === 1 ? '1 tarefa atrasada' : `${atrasadas} tarefas atrasadas`}</span>
        </div>
      )}
    </Link>
  )
}

/** Card tracejado "Adicionar projeto" do protótipo. */
export function AddProjectCard() {
  return (
    <Link
      href="/projetos/novo"
      className="project-card"
      style={{ border: '1.5px dashed var(--border)', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 20, cursor: 'pointer', color: 'var(--ink-soft)' }}
    >
      <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
      <span style={{ fontSize: 13, fontWeight: 500 }}>Adicionar projeto</span>
    </Link>
  )
}
