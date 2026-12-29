'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Sheet } from '@/components/sheet'
import { dataVistoria, type ResumoVistoria } from '@/lib/vistorias'
import { criarVistoria } from './vistorias/actions'

const iconeCamera = (
  <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" /><circle cx="12" cy="13" r="4" /></svg>
)

/** Aba "Vistoria" do projeto: lista de visitas à obra. */
export function TabVistoria({ projetoId, hoje, vistorias, equipe }: {
  projetoId: string
  hoje: string
  vistorias: ResumoVistoria[] | null
  equipe: Record<string, string>
}) {
  const router = useRouter()
  const [nova, setNova] = useState(false)
  const [data, setData] = useState(hoje)
  const [titulo, setTitulo] = useState('')
  const [erro, setErro] = useState('')
  const [pending, setPending] = useState(false)

  if (vistorias === null) {
    return (
      <div style={{ padding: '24px 16px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, textAlign: 'center', color: 'var(--ink-soft)', fontSize: 13 }}>
        A Vistoria de Obra ainda está sendo preparada.
      </div>
    )
  }

  const abrir = () => { setData(hoje); setTitulo(''); setErro(''); setNova(true) }

  const criar = () => {
    setPending(true)
    criarVistoria({ projectId: projetoId, data, titulo })
      .then((r) => {
        if (r.error || !r.id) return setErro(r.error ?? 'Não foi possível criar a vistoria.')
        setNova(false)
        router.push(`/projetos/${projetoId}/vistorias/${r.id}`)
      })
      .finally(() => setPending(false))
  }

  const totalPendentes = vistorias.reduce((n, v) => n + v.pendentes, 0)

  return (
    <div id="tab-vistoria">
      <div className="section-row">
        <div className="section-title">
          {vistorias.length ? `${vistorias.length} ${vistorias.length === 1 ? 'vistoria' : 'vistorias'}` : 'Vistorias'}
        </div>
        <div className="link" onClick={abrir}>+ Nova</div>
      </div>

      {totalPendentes > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 11px', background: 'var(--amber-light)', borderRadius: 8, marginBottom: 12 }}>
          <svg width="13" height="13" fill="none" stroke="#7A6200" strokeWidth="2" viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
          <span style={{ fontSize: 12, color: '#7A6200', fontWeight: 500 }}>
            {`${totalPendentes} ${totalPendentes === 1 ? 'item pendente' : 'itens pendentes'} na obra`}
          </span>
        </div>
      )}

      {vistorias.map((v) => (
        <Link key={v.id} href={`/projetos/${projetoId}/vistorias/${v.id}`} className="project-card" style={{ display: 'block' }}>
          <div className="project-top">
            <div className="project-name">{v.title || 'Vistoria de obra'}</div>
            {v.total === 0 ? (
              <span className="badge badge-gray">Sem itens</span>
            ) : v.pendentes === 0 ? (
              <span className="badge badge-ok">Tudo resolvido</span>
            ) : (
              <span className="badge badge-warn">{`${v.pendentes} ${v.pendentes === 1 ? 'pendente' : 'pendentes'}`}</span>
            )}
          </div>
          <div className="project-meta">
            {[dataVistoria(v.inspection_date), v.created_by ? equipe[v.created_by] : null, `${v.total} ${v.total === 1 ? 'item' : 'itens'}`].filter(Boolean).join(' · ')}
          </div>
        </Link>
      ))}

      <div
        className="project-card"
        onClick={abrir}
        style={{ border: '1.5px dashed var(--border)', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 20, cursor: 'pointer', color: 'var(--ink-soft)' }}
      >
        {iconeCamera}
        <span style={{ fontSize: 13, fontWeight: 500 }}>{vistorias.length ? 'Nova vistoria' : 'Registrar a primeira vistoria'}</span>
      </div>

      <Sheet open={nova} onClose={() => setNova(false)}>
        <div className="sheet-title">Nova vistoria</div>
        <div className="sheet-sub">Depois você adiciona os itens com foto.</div>
        <div className="sfield">
          <label>Data da visita</label>
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </div>
        <div className="sfield">
          <label>Título (opcional)</label>
          <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex: Visita semanal, Entrega da marcenaria" />
        </div>
        {erro && <div className="login-error">{erro}</div>}
        <button className="btn-save" onClick={criar} disabled={pending}>{pending ? 'Criando...' : 'Criar vistoria'}</button>
        <button className="btn-cancel" onClick={() => setNova(false)}>Cancelar</button>
      </Sheet>
    </div>
  )
}
