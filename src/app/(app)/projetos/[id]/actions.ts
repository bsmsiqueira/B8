'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { ChecklistItem } from '@/lib/tarefas'

/** Mantém projects.phase = nome da etapa atual (primeira com tarefa aberta). */
async function atualizarEtapaAtual(projectId: string) {
  const supabase = createClient()
  const [{ data: etapas }, { data: abertas }] = await Promise.all([
    supabase.from('project_phases').select('id, name, position').eq('project_id', projectId).order('position'),
    supabase.from('tasks').select('phase_id').eq('project_id', projectId).eq('done', false),
  ])
  const ids = new Set((abertas ?? []).map((t) => t.phase_id))
  const atual = (etapas ?? []).find((e) => ids.has(e.id))
  await supabase
    .from('projects')
    .update({ phase: atual?.name ?? 'Concluído' })
    .eq('id', projectId)
}

export async function salvarTarefa(input: {
  taskId: string
  projectId: string
  checklist: ChecklistItem[]
  notes: string
  done: boolean
}): Promise<{ ok?: boolean; error?: string }> {
  const supabase = createClient()
  const { error } = await supabase
    .from('tasks')
    .update({ checklist: input.checklist, notes: input.notes || null, done: input.done })
    .eq('id', input.taskId)
  if (error) return { error: 'Não foi possível salvar a tarefa.' }
  await atualizarEtapaAtual(input.projectId)
  revalidatePath('/', 'layout')
  return { ok: true }
}

export async function salvarCard(input: {
  projectId: string
  phaseId: string
  taskId?: string
  title: string
  dueDate: string
}): Promise<{ ok?: boolean; error?: string }> {
  const supabase = createClient()
  const title = input.title.trim()
  if (!title) return { error: 'Informe o nome da tarefa.' }

  if (input.taskId) {
    const { error } = await supabase
      .from('tasks')
      .update({ title, due_date: input.dueDate || null })
      .eq('id', input.taskId)
    if (error) return { error: 'Não foi possível salvar.' }
  } else {
    const { data: proj } = await supabase.from('projects').select('org_id').eq('id', input.projectId).single()
    const { count } = await supabase.from('tasks').select('id', { count: 'exact', head: true }).eq('phase_id', input.phaseId)
    const { error } = await supabase.from('tasks').insert({
      org_id: proj?.org_id,
      project_id: input.projectId,
      phase_id: input.phaseId,
      title,
      due_date: input.dueDate || null,
      position: (count ?? 0) + 1,
    })
    if (error) return { error: 'Não foi possível criar a tarefa.' }
  }
  await atualizarEtapaAtual(input.projectId)
  revalidatePath('/', 'layout')
  return { ok: true }
}
