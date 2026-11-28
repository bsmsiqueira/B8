export type ChecklistItem = { text: string; done: boolean }

export type Tarefa = {
  id: string
  phase_id: string
  title: string
  description: string | null
  due_date: string | null
  done: boolean
  assignee_id: string | null
  checklist: ChecklistItem[]
  notes: string | null
  position: number
}

export type Etapa = {
  id: string
  name: string
  position: number
  start_date: string | null
  end_date: string | null
}

export type StatusTarefa = 'concluída' | 'atrasada' | 'no prazo' | 'pendente' | 'futura'

export const atrasada = (t: Pick<Tarefa, 'done' | 'due_date'>, hojeISO: string) =>
  !t.done && !!t.due_date && t.due_date < hojeISO

/** Etapa atual = primeira etapa que ainda tem tarefa aberta. */
export function etapaAtualId(etapas: Etapa[], tarefas: Tarefa[]) {
  const ordenadas = [...etapas].sort((a, b) => a.position - b.position)
  return ordenadas.find((e) => tarefas.some((t) => t.phase_id === e.id && !t.done))?.id ?? null
}

/** Status visual de cada card, seguindo o protótipo. */
export function statusDasTarefas(etapas: Etapa[], tarefas: Tarefa[], hojeISO: string) {
  const atual = etapaAtualId(etapas, tarefas)
  const posAtual = etapas.find((e) => e.id === atual)?.position ?? Infinity
  const pos = new Map(etapas.map((e) => [e.id, e.position]))
  const status = new Map<string, StatusTarefa>()

  let proximaMarcada = false
  const ordenadas = [...tarefas].sort((a, b) => (pos.get(a.phase_id)! - pos.get(b.phase_id)!) || a.position - b.position)
  for (const t of ordenadas) {
    const p = pos.get(t.phase_id)!
    if (t.done) status.set(t.id, 'concluída')
    else if (atrasada(t, hojeISO)) status.set(t.id, 'atrasada')
    else if (p === posAtual && !proximaMarcada) { status.set(t.id, 'no prazo'); proximaMarcada = true }
    else if (p === posAtual) status.set(t.id, 'pendente')
    else status.set(t.id, 'futura')
  }
  return { atual, status }
}

/** Conta dias úteis entre duas datas (sem fim de semana). */
export function diasUteisEntre(inicio: string, fim: string) {
  const a = new Date(inicio + 'T00:00:00')
  const b = new Date(fim + 'T00:00:00')
  let n = 0
  for (const d = new Date(a); d < b; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay()
    if (dow !== 0 && dow !== 6) n++
  }
  return n
}
