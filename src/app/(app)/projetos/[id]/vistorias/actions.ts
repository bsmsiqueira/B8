'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { BUCKET_VISTORIAS } from '@/lib/vistorias'

const atualizar = (projectId: string) => revalidatePath(`/projetos/${projectId}`, 'layout')

export async function criarVistoria(input: { projectId: string; data: string; titulo: string }) {
  const supabase = createClient()
  if (!input.data) return { error: 'Informe a data da vistoria.' }
  const { data, error } = await supabase
    .from('site_inspections')
    .insert({ project_id: input.projectId, inspection_date: input.data, title: input.titulo.trim() || null })
    .select('id')
    .single()
  if (error || !data) return { error: 'Não foi possível criar a vistoria.' }
  atualizar(input.projectId)
  return { ok: true, id: data.id as string }
}

export async function editarVistoria(input: { projectId: string; inspectionId: string; data: string; titulo: string; notas: string }) {
  const supabase = createClient()
  if (!input.data) return { error: 'Informe a data da vistoria.' }
  const { error } = await supabase
    .from('site_inspections')
    .update({ inspection_date: input.data, title: input.titulo.trim() || null, notes: input.notas.trim() || null })
    .eq('id', input.inspectionId)
  if (error) return { error: 'Não foi possível salvar.' }
  atualizar(input.projectId)
  return { ok: true }
}

/** Só aceita fotos que estão na pasta desta vistoria. */
function fotoDaVistoria(path: string, orgId: string, projectId: string, inspectionId: string) {
  return path.startsWith(`${orgId}/${projectId}/${inspectionId}/`) && !path.includes('..')
}

export async function salvarItem(input: {
  projectId: string
  inspectionId: string
  itemId?: string
  ambiente: string
  descricao: string
  novasFotos: string[]
  removerFotos: string[]
}) {
  const supabase = createClient()
  const descricao = input.descricao.trim()
  if (!descricao) return { error: 'Descreva o que foi visto.' }

  const { data: vistoria } = await supabase
    .from('site_inspections')
    .select('id, org_id, project_id')
    .eq('id', input.inspectionId)
    .single()
  if (!vistoria) return { error: 'Vistoria não encontrada.' }
  const novas = input.novasFotos.filter((p) => fotoDaVistoria(p, vistoria.org_id, vistoria.project_id, vistoria.id))

  let itemId = input.itemId
  if (itemId) {
    const { error } = await supabase
      .from('site_inspection_items')
      .update({ room: input.ambiente.trim() || null, description: descricao })
      .eq('id', itemId)
    if (error) return { error: 'Não foi possível salvar o item.' }
  } else {
    const { count } = await supabase
      .from('site_inspection_items')
      .select('id', { count: 'exact', head: true })
      .eq('inspection_id', input.inspectionId)
    const { data, error } = await supabase
      .from('site_inspection_items')
      .insert({ inspection_id: input.inspectionId, room: input.ambiente.trim() || null, description: descricao, position: (count ?? 0) + 1 })
      .select('id')
      .single()
    if (error || !data) return { error: 'Não foi possível criar o item.' }
    itemId = data.id as string
  }

  if (input.removerFotos.length) {
    const { data: removidas } = await supabase
      .from('site_inspection_photos')
      .delete()
      .in('id', input.removerFotos)
      .eq('item_id', itemId)
      .select('storage_path')
    const paths = (removidas ?? []).map((r) => r.storage_path as string)
    if (paths.length) await supabase.storage.from(BUCKET_VISTORIAS).remove(paths)
  }

  if (novas.length) {
    const { count } = await supabase
      .from('site_inspection_photos')
      .select('id', { count: 'exact', head: true })
      .eq('item_id', itemId)
    const { error } = await supabase
      .from('site_inspection_photos')
      .insert(novas.map((storage_path, i) => ({ item_id: itemId, storage_path, position: (count ?? 0) + i + 1 })))
    if (error) return { error: 'O item foi salvo, mas as fotos não. Tente de novo.' }
  }

  atualizar(input.projectId)
  return { ok: true }
}

export async function marcarResolvido(input: { projectId: string; itemId: string; resolvido: boolean }) {
  const supabase = createClient()
  const { error } = await supabase
    .from('site_inspection_items')
    .update({ resolved: input.resolvido, resolved_at: input.resolvido ? new Date().toISOString() : null })
    .eq('id', input.itemId)
  if (error) return { error: 'Não foi possível atualizar.' }
  atualizar(input.projectId)
  return { ok: true }
}

export async function excluirItem(input: { projectId: string; itemId: string }) {
  const supabase = createClient()
  const { data: fotos } = await supabase.from('site_inspection_photos').select('storage_path').eq('item_id', input.itemId)
  const { error } = await supabase.from('site_inspection_items').delete().eq('id', input.itemId)
  if (error) return { error: 'Não foi possível excluir o item.' }
  const paths = (fotos ?? []).map((f) => f.storage_path as string)
  if (paths.length) await supabase.storage.from(BUCKET_VISTORIAS).remove(paths)
  atualizar(input.projectId)
  return { ok: true }
}

export async function excluirVistoria(input: { projectId: string; inspectionId: string }) {
  const supabase = createClient()
  const { data: itens } = await supabase.from('site_inspection_items').select('id').eq('inspection_id', input.inspectionId)
  const ids = (itens ?? []).map((i) => i.id as string)
  let paths: string[] = []
  if (ids.length) {
    const { data: fotos } = await supabase.from('site_inspection_photos').select('storage_path').in('item_id', ids)
    paths = (fotos ?? []).map((f) => f.storage_path as string)
  }
  const { error } = await supabase.from('site_inspections').delete().eq('id', input.inspectionId)
  if (error) return { error: 'Não foi possível excluir a vistoria.' }
  if (paths.length) await supabase.storage.from(BUCKET_VISTORIAS).remove(paths)
  atualizar(input.projectId)
  return { ok: true }
}

/** Apaga fotos que subiram mas o item foi cancelado. */
export async function descartarFotos(input: { paths: string[] }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !input.paths.length) return { ok: true }
  // Só apaga as que não estão ligadas a nenhum item.
  const { data: usadas } = await supabase.from('site_inspection_photos').select('storage_path').in('storage_path', input.paths)
  const emUso = new Set((usadas ?? []).map((u) => u.storage_path as string))
  const soltas = input.paths.filter((p) => !emUso.has(p))
  if (soltas.length) await supabase.storage.from(BUCKET_VISTORIAS).remove(soltas)
  return { ok: true }
}
