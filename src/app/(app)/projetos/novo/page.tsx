import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { listarEquipe, nomeDe } from '@/lib/pessoas'
import { agoraSP } from '@/lib/format'
import { toISO } from '@/lib/cronograma'
import { NovoProjetoForm } from './form'

export const dynamic = 'force-dynamic'

export default async function NovoProjetoPage() {
  const supabase = createClient()
  const [{ data: clientes }, equipe] = await Promise.all([
    supabase.from('clients').select('id, name').order('name'),
    listarEquipe(),
  ])
  const { date: hoje } = agoraSP()

  return (
    <div className="screen active" id="screen-novo-projeto">
      <Link href="/dashboard" className="back-row">
        <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>
        <h2 style={{ fontSize: 22 }}>Novo projeto</h2>
      </Link>
      <NovoProjetoForm
        hoje={toISO(hoje)}
        clientes={(clientes ?? []).map((c) => ({ id: c.id, nome: c.name }))}
        equipe={equipe.map((p) => ({ id: p.id, nome: nomeDe(p) }))}
      />
    </div>
  )
}
