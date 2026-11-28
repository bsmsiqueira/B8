'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export type NovoProjetoState = { error?: string }

export async function criarProjeto(_prev: NovoProjetoState, formData: FormData): Promise<NovoProjetoState> {
  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(String(formData.get('payload') ?? '{}'))
  } catch {
    return { error: 'Dados inválidos.' }
  }
  if (!payload.name) return { error: 'Informe o nome do projeto.' }
  if (!payload.client_id && !payload.new_client_name) return { error: 'Selecione ou cadastre o cliente.' }
  if (!payload.start_date) return { error: 'Informe a data de início do contrato.' }

  const supabase = createClient()
  const { error } = await supabase.rpc('create_project_full', { payload })
  if (error) {
    if (error.message.includes('clients_org_id_email_key') || error.message.includes('duplicate')) {
      return { error: 'Já existe um cliente com esses dados.' }
    }
    return { error: 'Não foi possível criar o projeto. Tente novamente.' }
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}
