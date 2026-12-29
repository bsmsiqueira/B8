'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Sheet } from '@/components/sheet'
import { createClient } from '@/lib/supabase/client'
import { comprimirFoto } from '@/lib/imagem'
import { AMBIENTES, BUCKET_VISTORIAS, dataVistoria, type ItemVistoria } from '@/lib/vistorias'
import { descartarFotos, editarVistoria, excluirItem, excluirVistoria, marcarResolvido, salvarItem } from '../actions'

type Dados = { id: string; orgId: string; projectId: string; data: string; titulo: string; notas: string; autor: string | null }

/** Foto no editor: já salva (id) ou recém-enviada (path), com prévia local. */
type FotoEditor = { key: string; id?: string; path?: string; url: string | null; enviando?: boolean; erro?: boolean }

const MAX_FOTOS = 6
const rotulo: React.CSSProperties = { fontSize: 11, fontWeight: 600, color: 'var(--ink-soft)', textTransform: 'uppercase', letterSpacing: '.4px' }

const novoId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`

const iconeCamera = (size = 18) => (
  <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" /><circle cx="12" cy="13" r="4" /></svg>
)

export function Vistoria({ vistoria, itens }: { vistoria: Dados; itens: ItemVistoria[] }) {
  const router = useRouter()
  const [filtro, setFiltro] = useState<'todos' | 'pendentes' | 'resolvidos'>('todos')
  const [pending, setPending] = useState(false)
  const [erro, setErro] = useState('')
  const [foto, setFoto] = useState<string | null>(null)

  // Sheet: item
  const [editando, setEditando] = useState<ItemVistoria | 'novo' | null>(null)
  const [ambiente, setAmbiente] = useState('')
  const [descricao, setDescricao] = useState('')
  const [fotos, setFotos] = useState<FotoEditor[]>([])
  const [removidas, setRemovidas] = useState<string[]>([])
  const inputFoto = useRef<HTMLInputElement>(null)

  // Sheet: dados da vistoria
  const [editarDados, setEditarDados] = useState(false)
  const [data, setData] = useState(vistoria.data)
  const [titulo, setTitulo] = useState(vistoria.titulo)
  const [notas, setNotas] = useState(vistoria.notas)

  const pendentes = itens.filter((i) => !i.resolved).length
  const resolvidos = itens.length - pendentes
  const visiveis = itens.filter((i) => (filtro === 'pendentes' ? !i.resolved : filtro === 'resolvidos' ? i.resolved : true))

  /* ── item ── */
  const abrirItem = (item?: ItemVistoria) => {
    setEditando(item ?? 'novo')
    setAmbiente(item?.room ?? '')
    setDescricao(item?.description ?? '')
    setFotos((item?.fotos ?? []).map((f) => ({ key: f.id, id: f.id, path: f.storage_path, url: f.url })))
    setRemovidas([])
    setErro('')
  }

  const novasEnviadas = () => fotos.filter((f) => !f.id && f.path && !f.erro).map((f) => f.path!)

  const fecharItem = () => {
    const soltas = novasEnviadas()
    if (soltas.length) void descartarFotos({ paths: soltas })
    setEditando(null)
  }

  const escolherFotos = async (lista: FileList | null) => {
    if (!lista?.length) return
    const livres = MAX_FOTOS - fotos.length
    const arquivos = Array.from(lista).slice(0, Math.max(0, livres))
    if (!arquivos.length) return setErro(`Cada item aceita até ${MAX_FOTOS} fotos.`)
    setErro('')

    const supabase = createClient()
    const novos: FotoEditor[] = arquivos.map((f) => ({ key: novoId(), url: URL.createObjectURL(f), enviando: true }))
    setFotos((atual) => [...atual, ...novos])

    await Promise.all(
      arquivos.map(async (arquivo, i) => {
        const key = novos[i].key
        try {
          const blob = await comprimirFoto(arquivo)
          const path = `${vistoria.orgId}/${vistoria.projectId}/${vistoria.id}/${novoId()}.jpg`
          const { error } = await supabase.storage.from(BUCKET_VISTORIAS).upload(path, blob, { contentType: 'image/jpeg', upsert: false })
          if (error) throw error
          setFotos((atual) => atual.map((f) => (f.key === key ? { ...f, path, enviando: false } : f)))
        } catch {
          setFotos((atual) => atual.map((f) => (f.key === key ? { ...f, enviando: false, erro: true } : f)))
        }
      }),
    )
  }

  const tirarFoto = (f: FotoEditor) => {
    if (f.id) setRemovidas((r) => [...r, f.id!])
    else if (f.path) void descartarFotos({ paths: [f.path] })
    setFotos((atual) => atual.filter((x) => x.key !== f.key))
  }

  const enviando = fotos.some((f) => f.enviando)
  const falhou = fotos.some((f) => f.erro)

  const salvar = () => {
    if (!editando) return
    setPending(true)
    salvarItem({
      projectId: vistoria.projectId,
      inspectionId: vistoria.id,
      itemId: editando === 'novo' ? undefined : editando.id,
      ambiente,
      descricao,
      novasFotos: novasEnviadas(),
      removerFotos: removidas,
    })
      .then((r) => {
        if (r.error) return setErro(r.error)
        setEditando(null)
        router.refresh()
      })
      .finally(() => setPending(false))
  }

  const excluir = () => {
    if (!editando || editando === 'novo') return
    if (!window.confirm('Excluir este item e as fotos dele?')) return
    setPending(true)
    excluirItem({ projectId: vistoria.projectId, itemId: editando.id })
      .then((r) => {
        if (r.error) return setErro(r.error)
        setEditando(null)
        router.refresh()
      })
      .finally(() => setPending(false))
  }

  const alternar = (item: ItemVistoria) => {
    marcarResolvido({ projectId: vistoria.projectId, itemId: item.id, resolvido: !item.resolved }).then(() => router.refresh())
  }

  /* ── dados da vistoria ── */
  const salvarDados = () => {
    setPending(true)
    editarVistoria({ projectId: vistoria.projectId, inspectionId: vistoria.id, data, titulo, notas })
      .then((r) => {
        if (r.error) return setErro(r.error)
        setEditarDados(false)
        router.refresh()
      })
      .finally(() => setPending(false))
  }

  const apagarVistoria = () => {
    if (!window.confirm('Excluir esta vistoria inteira, com todos os itens e fotos?')) return
    setPending(true)
    excluirVistoria({ projectId: vistoria.projectId, inspectionId: vistoria.id })
      .then((r) => {
        if (r.error) return setErro(r.error)
        router.push(`/projetos/${vistoria.projectId}?aba=vistoria`)
      })
      .finally(() => setPending(false))
  }

  const pct = itens.length ? Math.round((resolvidos / itens.length) * 100) : 0

  return (
    <>
      {/* Hero da vistoria */}
      <div className="proj-hero">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div className="proj-hero-name">{vistoria.titulo || 'Vistoria de obra'}</div>
          <span
            onClick={() => { setData(vistoria.data); setTitulo(vistoria.titulo); setNotas(vistoria.notas); setErro(''); setEditarDados(true) }}
            style={{ fontSize: 12, fontWeight: 500, opacity: 0.8, cursor: 'pointer', marginTop: 4, whiteSpace: 'nowrap' }}
          >
            Editar
          </span>
        </div>
        <div className="proj-hero-meta">{[dataVistoria(vistoria.data), vistoria.autor].filter(Boolean).join(' · ')}</div>
        <div className="proj-hero-bar"><div className="proj-hero-fill" style={{ width: `${pct}%` }} /></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, opacity: 0.6, marginTop: 4 }}>
          <span>{`${itens.length} ${itens.length === 1 ? 'item' : 'itens'}`}</span>
          <span>{`${resolvidos} ${resolvidos === 1 ? 'resolvido' : 'resolvidos'}`}</span>
        </div>
      </div>

      {vistoria.notas && (
        <div style={{ fontSize: 13, color: 'var(--ink)', lineHeight: 1.6, padding: '12px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, marginBottom: 16, whiteSpace: 'pre-wrap' }}>
          {vistoria.notas}
        </div>
      )}

      <div className="stats-row" style={{ marginBottom: 16 }}>
        <div className="stat"><div className="stat-n">{itens.length}</div><div className="stat-l">Itens</div></div>
        <div className="stat"><div className="stat-n amber">{pendentes}</div><div className="stat-l">Pendentes</div></div>
        <div className="stat"><div className="stat-n green">{resolvidos}</div><div className="stat-l">Resolvidos</div></div>
      </div>

      <div className="section-row">
        <div className="section-title">Itens da vistoria</div>
        <div className="link" onClick={() => abrirItem()}>+ Item</div>
      </div>

      {itens.length > 0 && (
        <div className="prof-filters" style={{ marginBottom: 12 }}>
          {([['todos', 'Todos'], ['pendentes', 'Pendentes'], ['resolvidos', 'Resolvidos']] as const).map(([k, nome]) => (
            <div
              key={k}
              className={'prof-filter' + (filtro === k ? ' active' : '')}
              style={filtro === k ? { color: 'var(--ink)', borderColor: 'var(--ink)' } : undefined}
              onClick={() => setFiltro(k)}
            >
              {nome}
            </div>
          ))}
        </div>
      )}

      {visiveis.map((item) => (
        <div key={item.id} className="project-card" style={{ padding: 0, overflow: 'hidden', opacity: item.resolved ? 0.7 : 1 }}>
          {item.fotos.length > 0 && (
            <div style={{ display: 'flex', gap: 4, overflowX: 'auto', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none' }}>
              {item.fotos.map((f) => (
                <div
                  key={f.id}
                  onClick={() => f.url && setFoto(f.url)}
                  style={{
                    flex: item.fotos.length === 1 ? '1 0 100%' : '0 0 70%', height: item.fotos.length === 1 ? 190 : 150,
                    background: f.url ? `var(--border) url("${f.url}") center/cover no-repeat` : 'var(--border)', cursor: 'zoom-in',
                  }}
                />
              ))}
            </div>
          )}
          <div onClick={() => abrirItem(item)} style={{ padding: '12px 14px', cursor: 'pointer' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
              <span style={rotulo}>{item.room || 'Sem ambiente'}</span>
              {item.fotos.length > 1 && <span style={{ fontSize: 10, color: 'var(--ink-soft)' }}>{`${item.fotos.length} fotos`}</span>}
            </div>
            <div style={{ fontSize: 13, color: 'var(--ink)', lineHeight: 1.5, whiteSpace: 'pre-wrap', textDecoration: item.resolved ? 'line-through' : 'none' }}>
              {item.description}
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '10px 14px', borderTop: '1px solid var(--border)', cursor: 'pointer' }}>
            <input type="checkbox" checked={item.resolved} onChange={() => alternar(item)} style={{ width: 16, height: 16, accentColor: 'var(--green)' }} />
            <span style={{ fontSize: 12, fontWeight: 500, color: item.resolved ? 'var(--green)' : 'var(--ink-soft)' }}>
              {item.resolved ? 'Resolvido' : 'Marcar como resolvido'}
            </span>
          </label>
        </div>
      ))}

      {itens.length > 0 && visiveis.length === 0 && (
        <div style={{ fontSize: 13, color: 'var(--ink-soft)', textAlign: 'center', padding: '16px 0' }}>
          {filtro === 'pendentes' ? 'Nenhum item pendente.' : 'Nenhum item resolvido ainda.'}
        </div>
      )}

      <div
        className="project-card"
        onClick={() => abrirItem()}
        style={{ border: '1.5px dashed var(--border)', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 20, cursor: 'pointer', color: 'var(--ink-soft)' }}
      >
        {iconeCamera(20)}
        <span style={{ fontSize: 13, fontWeight: 500 }}>{itens.length ? 'Adicionar item' : 'Adicionar o primeiro item'}</span>
      </div>

      {/* ══ SHEET — item ══ */}
      <Sheet open={!!editando} onClose={fecharItem}>
        <div className="sheet-title">{editando === 'novo' ? 'Novo item' : 'Editar item'}</div>
        <div className="sheet-sub">Foto e descrição do que foi visto na obra.</div>

        <div style={{ ...rotulo, marginBottom: 8 }}>{`Fotos${fotos.length ? ` (${fotos.length}/${MAX_FOTOS})` : ''}`}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 16 }}>
          {fotos.map((f) => (
            <div key={f.key} style={{ position: 'relative', paddingTop: '100%', borderRadius: 9, overflow: 'hidden', background: f.url ? `var(--border) url("${f.url}") center/cover no-repeat` : 'var(--border)' }}>
              {(f.enviando || f.erro) && (
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,26,20,.45)', color: '#fff', fontSize: 11, fontWeight: 500, textAlign: 'center', padding: 6 }}>
                  {f.enviando ? 'Enviando...' : 'Falhou. Remova e tente de novo.'}
                </div>
              )}
              <button
                type="button" onClick={() => tirarFoto(f)} aria-label="Remover foto"
                style={{ position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: '50%', border: 'none', background: 'rgba(15,26,20,.7)', color: '#fff', fontSize: 14, lineHeight: '22px', cursor: 'pointer' }}
              >
                ×
              </button>
            </div>
          ))}
          {fotos.length < MAX_FOTOS && (
            <div
              onClick={() => inputFoto.current?.click()}
              style={{ position: 'relative', paddingTop: '100%', borderRadius: 9, border: '1.5px dashed var(--border)', cursor: 'pointer', color: 'var(--ink-soft)' }}
            >
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                {iconeCamera(22)}
                <span style={{ fontSize: 10, fontWeight: 500 }}>Foto</span>
              </div>
            </div>
          )}
        </div>
        <input
          ref={inputFoto} type="file" accept="image/*" multiple hidden
          onChange={(e) => { void escolherFotos(e.target.files); e.target.value = '' }}
        />

        <div className="sfield">
          <label>Ambiente</label>
          <input type="text" list="ambientes-vistoria" value={ambiente} onChange={(e) => setAmbiente(e.target.value)} placeholder="Ex: Cozinha" />
          <datalist id="ambientes-vistoria">
            {AMBIENTES.map((a) => <option key={a} value={a} />)}
          </datalist>
        </div>
        <div className="sfield">
          <label>O que foi visto</label>
          <textarea rows={4} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex: Rejunte do piso com falha perto da janela. Pedir correção ao empreiteiro." />
        </div>

        {erro && <div className="login-error">{erro}</div>}
        {falhou && !erro && <div className="login-error">Alguma foto não subiu. Remova e tente de novo.</div>}
        <button className="btn-save" onClick={salvar} disabled={pending || enviando}>
          {enviando ? 'Enviando fotos...' : pending ? 'Salvando...' : 'Salvar'}
        </button>
        <button className="btn-cancel" onClick={fecharItem}>Cancelar</button>
        {editando && editando !== 'novo' && (
          <button onClick={excluir} disabled={pending} style={{ width: '100%', marginTop: 14, background: 'none', border: 'none', color: 'var(--red)', fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: "'Inter',sans-serif" }}>
            Excluir item
          </button>
        )}
      </Sheet>

      {/* ══ SHEET — dados da vistoria ══ */}
      <Sheet open={editarDados} onClose={() => setEditarDados(false)}>
        <div className="sheet-title">Editar vistoria</div>
        <div className="sfield" style={{ marginTop: 16 }}>
          <label>Data da visita</label>
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </div>
        <div className="sfield">
          <label>Título (opcional)</label>
          <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex: Visita semanal" />
        </div>
        <div className="sfield">
          <label>Observações gerais</label>
          <textarea rows={3} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ex: Obra limpa, equipe de elétrica presente." />
        </div>
        {erro && <div className="login-error">{erro}</div>}
        <button className="btn-save" onClick={salvarDados} disabled={pending}>{pending ? 'Salvando...' : 'Salvar'}</button>
        <button className="btn-cancel" onClick={() => setEditarDados(false)}>Cancelar</button>
        <button onClick={apagarVistoria} disabled={pending} style={{ width: '100%', marginTop: 14, background: 'none', border: 'none', color: 'var(--red)', fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: "'Inter',sans-serif" }}>
          Excluir vistoria
        </button>
      </Sheet>

      {/* ══ Foto em tela cheia ══ */}
      {foto && (
        <div onClick={() => setFoto(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.92)', zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={foto} alt="Foto da vistoria" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 6 }} />
          <div style={{ position: 'absolute', top: 18, right: 20, color: '#fff', fontSize: 28, lineHeight: 1 }}>×</div>
        </div>
      )}
    </>
  )
}
