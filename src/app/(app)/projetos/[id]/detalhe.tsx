'use client'

import { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { dataCurta } from '@/lib/cronograma'
import { diasUteisEntre, statusDasTarefas, type ChecklistItem, type Etapa, type StatusTarefa, type Tarefa } from '@/lib/tarefas'
import { salvarCard, salvarTarefa } from './actions'

type Projeto = { id: string; titulo: string; area: number | null; inicio: string | null; fim: string | null }

const mesesCurtos = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const mesAno = (iso: string | null, maiuscula = false) => {
  if (!iso) return '—'
  const [y, m] = iso.split('-').map(Number)
  const mes = mesesCurtos[m - 1]
  return `${maiuscula ? mes.charAt(0).toUpperCase() + mes.slice(1) : mes} ${y}`
}

const check = (
  <svg width="7" height="7" fill="none" stroke="#fff" strokeWidth="3" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5" /></svg>
)

/* ───────────── Card do Kanban (estilos 1:1 do protótipo) ───────────── */
function Card({ t, s, onClick }: { t: Tarefa; s: StatusTarefa; onClick: () => void }) {
  const base: React.CSSProperties = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 9, padding: '10px 11px', cursor: 'pointer' }
  const data = t.due_date ? dataCurta(t.due_date) : 'Sem data'

  if (s === 'concluída') {
    return (
      <div onClick={onClick} style={{ ...base, opacity: 0.6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <div style={{ width: 14, height: 14, borderRadius: '50%', background: '#9CA3AF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{check}</div>
          <span style={{ fontSize: 12, textDecoration: 'line-through', color: 'var(--ink-soft)' }}>{t.title}</span>
        </div>
        <div style={{ fontSize: 10, color: 'var(--ink-soft)', marginTop: 4, paddingLeft: 21 }}>{t.due_date ? mesAno(t.due_date) : ''}</div>
      </div>
    )
  }
  if (s === 'atrasada') {
    return (
      <div onClick={onClick} style={{ ...base, background: '#FDF0EE', border: '1px solid var(--red)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <div style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid var(--red)', flexShrink: 0 }} />
          <span style={{ fontSize: 12, color: 'var(--ink)', fontWeight: 500 }}>{t.title}</span>
        </div>
        <div style={{ fontSize: 10, color: 'var(--red)', marginTop: 4, paddingLeft: 21 }}>{`⚠ Atrasado · ${data}`}</div>
      </div>
    )
  }
  if (s === 'futura') {
    return (
      <div onClick={onClick} style={{ ...base, background: 'var(--paper)', opacity: 0.6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <div style={{ width: 14, height: 14, borderRadius: '50%', border: '1.5px solid #9CA3AF', flexShrink: 0 }} />
          <span style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{t.title}</span>
        </div>
      </div>
    )
  }
  const verde = s === 'no prazo'
  return (
    <div onClick={onClick} style={{ ...base, border: verde ? '1px solid var(--green)' : '1px solid var(--border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
        <div style={{ width: 14, height: 14, borderRadius: '50%', border: `2px solid ${verde ? 'var(--green)' : 'var(--border)'}`, flexShrink: 0 }} />
        <span style={{ fontSize: 12, color: 'var(--ink)', fontWeight: 500 }}>{t.title}</span>
      </div>
      <div style={{ fontSize: 10, color: verde ? '#1A3D2B' : 'var(--ink-soft)', marginTop: 4, paddingLeft: 21 }}>{`Prazo: ${data}`}</div>
    </div>
  )
}

/* ───────────── Bottom sheet com arrastar para fechar ───────────── */
function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const startY = useRef(0)

  const fecharAnimado = () => {
    const sheet = sheetRef.current
    const overlay = overlayRef.current
    if (!sheet || !overlay) return onClose()
    sheet.style.transition = 'transform .28s cubic-bezier(.4,0,1,1)'
    sheet.style.transform = 'translateY(100%)'
    overlay.style.transition = 'background .28s'
    overlay.style.background = 'rgba(0,0,0,0)'
    setTimeout(() => {
      sheet.style.transform = ''
      sheet.style.transition = ''
      overlay.style.background = ''
      overlay.style.transition = ''
      onClose()
    }, 280)
  }

  return (
    <div ref={overlayRef} className={'overlay' + (open ? ' open' : '')} onClick={(e) => { if (e.target === overlayRef.current) fecharAnimado() }}>
      <div
        ref={sheetRef}
        className="sheet"
        onTouchStart={(e) => { startY.current = e.touches[0].clientY; if (sheetRef.current) sheetRef.current.style.transition = 'none' }}
        onTouchMove={(e) => {
          const dy = e.touches[0].clientY - startY.current
          const sheet = sheetRef.current
          if (sheet && dy > 0 && sheet.scrollTop <= 0) {
            sheet.style.transform = `translateY(${dy}px)`
            if (overlayRef.current) overlayRef.current.style.background = `rgba(0,0,0,${Math.max(0, 0.45 - dy / 400)})`
          }
        }}
        onTouchEnd={(e) => {
          const dy = e.changedTouches[0].clientY - startY.current
          const sheet = sheetRef.current
          if (!sheet) return
          sheet.style.transition = ''
          if (dy > 100 && sheet.scrollTop <= 0) fecharAnimado()
          else { sheet.style.transform = ''; if (overlayRef.current) overlayRef.current.style.background = '' }
        }}
      >
        <div className="sheet-handle" />
        {children}
      </div>
    </div>
  )
}

const badgeStatus: Record<StatusTarefa, { bg: string; color: string; label: string }> = {
  'concluída': { bg: '#E5E7EB', color: '#374151', label: 'Concluída' },
  'atrasada': { bg: '#FDE8E8', color: '#991B1B', label: 'Atrasada' },
  'no prazo': { bg: '#EAF4EE', color: '#1A3D2B', label: 'No prazo' },
  'pendente': { bg: 'var(--surface)', color: 'var(--ink-soft)', label: 'Pendente' },
  'futura': { bg: 'var(--surface)', color: 'var(--ink-soft)', label: 'Pendente' },
}

const rotulo: React.CSSProperties = { fontSize: 11, fontWeight: 600, color: 'var(--ink-soft)', textTransform: 'uppercase', letterSpacing: '.4px' }
const linhaInfo: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, marginBottom: 14 }

/* ───────────── Tela ───────────── */
export function Detalhe({ hoje, projeto, etapas, tarefas, equipe }: {
  hoje: string
  projeto: Projeto
  etapas: Etapa[]
  tarefas: Tarefa[]
  equipe: Record<string, string>
}) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [aba, setAba] = useState<'tarefas' | 'cronograma'>('tarefas')

  const { atual, status } = useMemo(() => statusDasTarefas(etapas, tarefas, hoje), [etapas, tarefas, hoje])
  const total = tarefas.length
  const feitas = tarefas.filter((t) => t.done).length
  const pct = total ? Math.round((feitas / total) * 100) : 0

  // Sheet: detalhe da tarefa
  const [aberta, setAberta] = useState<Tarefa | null>(null)
  const [checklist, setChecklist] = useState<ChecklistItem[]>([])
  const [obs, setObs] = useState('')
  const [concluida, setConcluida] = useState(false)
  const [erro, setErro] = useState('')

  // Sheet: editor de card
  const [editor, setEditor] = useState<{ phaseId: string; taskId?: string } | null>(null)
  const [cardNome, setCardNome] = useState('')
  const [cardData, setCardData] = useState('')

  const abrirTarefa = (t: Tarefa) => {
    setAberta(t)
    setChecklist(t.checklist ?? [])
    setObs(t.notes ?? '')
    setConcluida(t.done)
    setErro('')
  }

  const salvar = () => {
    if (!aberta) return
    setPending(true)
    salvarTarefa({ taskId: aberta.id, projectId: projeto.id, checklist, notes: obs, done: concluida })
      .then((r) => {
        if (r.error) return setErro(r.error)
        setAberta(null)
        router.refresh()
      })
      .finally(() => setPending(false))
  }

  const abrirEditor = (phaseId: string, t?: Tarefa) => {
    setEditor({ phaseId, taskId: t?.id })
    setCardNome(t?.title ?? '')
    setCardData(t?.due_date ?? '')
    setErro('')
  }

  const salvarEditor = () => {
    if (!editor) return
    setPending(true)
    salvarCard({ projectId: projeto.id, phaseId: editor.phaseId, taskId: editor.taskId, title: cardNome, dueDate: cardData })
      .then((r) => {
        if (r.error) return setErro(r.error)
        setEditor(null)
        router.refresh()
      })
      .finally(() => setPending(false))
  }

  const feitosChecklist = checklist.filter((c) => c.done).length
  const pctChecklist = checklist.length ? Math.round((feitosChecklist / checklist.length) * 100) : 0
  const posAtual = etapas.find((e) => e.id === atual)?.position ?? Infinity
  const statusAberta: StatusTarefa = aberta ? (status.get(aberta.id) ?? 'pendente') : 'pendente'

  return (
    <>
      {/* Hero do projeto */}
      <div className="proj-hero">
        <div className="proj-hero-name">{projeto.titulo}</div>
        <div className="proj-hero-meta">
          {[projeto.area ? `${Number(projeto.area).toLocaleString('pt-BR')} m²` : null, projeto.inicio ? `Início ${mesAno(projeto.inicio)}` : null].filter(Boolean).join(' · ')}
        </div>
        <div className="proj-hero-bar"><div className="proj-hero-fill" style={{ width: `${pct}%` }} /></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, opacity: 0.6, marginTop: 4 }}>
          <span>{mesAno(projeto.inicio, true)}</span><span>{`${pct}% concluído`}</span><span>{mesAno(projeto.fim, true)}</span>
        </div>
      </div>

      {/* Abas */}
      <div className="proj-tabs">
        <div className={'proj-tab' + (aba === 'tarefas' ? ' active' : '')} onClick={() => setAba('tarefas')}>Tarefas</div>
        <div className={'proj-tab' + (aba === 'cronograma' ? ' active' : '')} onClick={() => setAba('cronograma')}>Cronograma</div>
      </div>

      {/* ══ TAB TAREFAS — Kanban horizontal ══ */}
      {aba === 'tarefas' && (
        <div id="tab-tarefas" style={{ marginLeft: -20, marginRight: -20, padding: '0 20px', overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: 8 }}>
          <div style={{ display: 'flex', gap: 12, minWidth: 'max-content', paddingBottom: 16 }}>
            {etapas.map((e, i) => {
              const cards = tarefas.filter((t) => t.phase_id === e.id).sort((a, b) => a.position - b.position)
              const ok = cards.filter((t) => t.done).length
              const ehAtual = e.id === atual
              const passada = e.position < posAtual
              return (
                <div key={e.id} style={{ width: ehAtual ? 230 : 220, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8, paddingRight: i === etapas.length - 1 ? 20 : 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 2, padding: '0 2px' }}>
                    {ehAtual ? (
                      <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--green)', flexShrink: 0, boxShadow: '0 0 0 3px rgba(26,61,43,.14)' }} />
                    ) : passada ? (
                      <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#9CA3AF', flexShrink: 0 }} />
                    ) : (
                      <div style={{ width: 7, height: 7, borderRadius: '50%', border: '1.5px solid #9CA3AF', flexShrink: 0 }} />
                    )}
                    <span style={{ fontSize: 11, fontWeight: ehAtual ? 700 : 600, color: ehAtual ? 'var(--ink)' : 'var(--ink-soft)', textTransform: 'uppercase', letterSpacing: '.5px', flex: 1, lineHeight: 1.2 }}>{e.name}</span>
                    {ehAtual ? (
                      <span style={{ fontSize: 9, padding: '2px 6px', background: '#EAF4EE', color: '#1A3D2B', borderRadius: 5, fontWeight: 600, whiteSpace: 'nowrap' }}>Atual</span>
                    ) : (
                      <span style={{ fontSize: 10, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>{`${ok}/${cards.length}`}</span>
                    )}
                  </div>
                  {cards.map((t) => (
                    <Card key={t.id} t={t} s={status.get(t.id) ?? 'pendente'} onClick={() => abrirTarefa(t)} />
                  ))}
                  {ehAtual && (
                    <div onClick={() => abrirEditor(e.id)} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 11px', border: '1px dashed var(--border)', borderRadius: 9, cursor: 'pointer', color: 'var(--ink-soft)' }}>
                      <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
                      <span style={{ fontSize: 12 }}>Nova tarefa</span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ══ TAB CRONOGRAMA — lista linear ══ */}
      {aba === 'cronograma' && (
        <div id="tab-cronograma">
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            {[['#9CA3AF', 'Concluído'], ['var(--green)', 'No prazo'], ['#F59E0B', 'Adiou'], ['var(--red)', 'Atrasado']].map(([cor, nome]) => (
              <div key={nome} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: 'var(--ink-soft)' }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: cor }} />{nome}
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 56px 90px 72px', gap: 0, border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden', fontSize: 11 }}>
            <div style={{ background: 'var(--surface)', padding: '8px 12px', fontWeight: 600, color: 'var(--ink-soft)', fontSize: 10, textTransform: 'uppercase', letterSpacing: '.4px' }}>Fase</div>
            <div style={{ background: 'var(--surface)', padding: '8px 6px', fontWeight: 600, color: 'var(--ink-soft)', fontSize: 10, textAlign: 'center', borderLeft: '1px solid var(--border)' }}>d.u.</div>
            <div style={{ background: 'var(--surface)', padding: '8px 6px', fontWeight: 600, color: 'var(--ink-soft)', fontSize: 10, textAlign: 'center', borderLeft: '1px solid var(--border)' }}>Data fim</div>
            <div style={{ background: 'var(--surface)', padding: '8px 6px', fontWeight: 600, color: 'var(--ink-soft)', fontSize: 10, textAlign: 'center', borderLeft: '1px solid var(--border)' }}>Status</div>

            {etapas.map((e) => {
              const cards = tarefas.filter((t) => t.phase_id === e.id)
              const ehAtual = e.id === atual
              const passada = e.position < posAtual
              const temAtraso = cards.some((t) => status.get(t.id) === 'atrasada')
              const du = e.start_date && e.end_date ? diasUteisEntre(e.start_date, e.end_date) : '—'
              const celula: React.CSSProperties = {
                padding: '10px 6px', borderTop: '1px solid var(--border)', borderLeft: '1px solid var(--border)', textAlign: 'center',
                color: ehAtual ? 'var(--ink)' : 'var(--ink-soft)', background: ehAtual ? '#F6FBF8' : undefined, opacity: !ehAtual && !passada ? 0.7 : 1,
              }
              const dot = passada
                ? <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#9CA3AF', margin: '0 auto' }} />
                : temAtraso
                  ? <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--red)', margin: '0 auto' }} />
                  : ehAtual
                    ? <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--green)', margin: '0 auto' }} />
                    : <div style={{ width: 8, height: 8, borderRadius: '50%', border: '2px solid #9CA3AF', margin: '0 auto', opacity: 0.6 }} />
              return (
                <div key={e.id} style={{ display: 'contents' }}>
                  <div style={{ ...celula, borderLeft: undefined, textAlign: 'left', padding: '10px 12px', fontSize: 12, fontWeight: ehAtual ? 500 : 400 }}>{e.name}</div>
                  <div style={{ ...celula, fontSize: 12 }}>{du}</div>
                  <div style={{ ...celula, fontSize: 11, fontWeight: ehAtual ? 500 : 400 }}>{e.end_date ? dataCurta(e.end_date) : '—'}</div>
                  <div style={{ ...celula, opacity: 1 }}>{dot}</div>
                </div>
              )
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, padding: '10px 12px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 9 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>Total do projeto</span>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>
                {projeto.inicio && projeto.fim ? `${diasUteisEntre(projeto.inicio, projeto.fim)} dias úteis` : '—'}
              </div>
              <div style={{ fontSize: 10, color: 'var(--ink-soft)' }}>{`${mesAno(projeto.inicio, true)} → ${mesAno(projeto.fim, true)}`}</div>
            </div>
          </div>
        </div>
      )}

      {/* ══ SHEET — detalhe da tarefa ══ */}
      <Sheet open={!!aberta} onClose={() => setAberta(null)}>
        {aberta && (
          <>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 }}>
              <div style={{ flex: 1 }}>
                <div className="sheet-title">{aberta.title}</div>
                <div className="sheet-sub">{etapas.find((e) => e.id === aberta.phase_id)?.name}</div>
              </div>
              <div style={{ fontSize: 10, padding: '3px 9px', borderRadius: 20, fontWeight: 600, marginTop: 4, whiteSpace: 'nowrap', background: badgeStatus[statusAberta].bg, color: badgeStatus[statusAberta].color }}>
                {badgeStatus[statusAberta].label}
              </div>
            </div>

            <div style={linhaInfo}>
              <svg width="14" height="14" fill="none" stroke="var(--ink-soft)" strokeWidth="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, color: 'var(--ink-soft)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '.4px' }}>Prazo</div>
                <div style={{ fontSize: 13, color: 'var(--ink)', fontWeight: 500 }}>{aberta.due_date ? dataCurta(aberta.due_date) : '—'}</div>
              </div>
              <span className="link" onClick={() => { const t = aberta; setAberta(null); abrirEditor(t.phase_id, t) }}>Editar</span>
            </div>

            <div style={linhaInfo}>
              <svg width="14" height="14" fill="none" stroke="var(--ink-soft)" strokeWidth="2" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
              <div>
                <div style={{ fontSize: 10, color: 'var(--ink-soft)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '.4px' }}>Responsável</div>
                <div style={{ fontSize: 13, color: 'var(--ink)', fontWeight: 500 }}>{(aberta.assignee_id && equipe[aberta.assignee_id]) || '—'}</div>
              </div>
            </div>

            {aberta.description && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ ...rotulo, marginBottom: 8 }}>Descrição</div>
                <div style={{ fontSize: 13, color: 'var(--ink)', lineHeight: 1.6, padding: '12px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10 }}>{aberta.description}</div>
              </div>
            )}

            {checklist.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={rotulo}>Checklist</div>
                  <div style={{ fontSize: 11, color: 'var(--ink-soft)' }}>{`${pctChecklist}%`}</div>
                </div>
                <div style={{ height: 3, background: 'var(--border)', borderRadius: 2, marginBottom: 12, overflow: 'hidden' }}>
                  <div style={{ height: '100%', background: 'var(--green)', borderRadius: 2, width: `${pctChecklist}%`, transition: 'width .3s' }} />
                </div>
                {checklist.map((c, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 0', borderBottom: '1px solid var(--border)' }}>
                    <input
                      type="checkbox" id={`cl-${i}`} checked={c.done}
                      onChange={() => setChecklist(checklist.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}
                      style={{ width: 16, height: 16, accentColor: 'var(--green)', flexShrink: 0, marginTop: 1 }}
                    />
                    <label htmlFor={`cl-${i}`} style={{ fontSize: 13, color: c.done ? 'var(--ink-soft)' : 'var(--ink)', textDecoration: c.done ? 'line-through' : 'none', lineHeight: 1.4, cursor: 'pointer' }}>{c.text}</label>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginBottom: 20 }}>
              <div style={{ ...rotulo, marginBottom: 8 }}>Observações</div>
              <textarea
                rows={3} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Adicione uma nota sobre esta tarefa..."
                style={{ width: '100%', border: '1px solid var(--border)', borderRadius: 10, padding: '11px 13px', fontFamily: "'Inter',sans-serif", fontSize: 13, color: 'var(--ink)', background: 'var(--paper)', resize: 'none', boxSizing: 'border-box' }}
              />
            </div>

            <label style={{ ...linhaInfo, cursor: 'pointer' }}>
              <input type="checkbox" checked={concluida} onChange={(e) => setConcluida(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--green)' }} />
              <span style={{ fontSize: 13, fontWeight: 500 }}>Tarefa concluída</span>
            </label>

            {erro && <div className="login-error">{erro}</div>}
            <button className="btn-save" onClick={salvar} disabled={pending}>{pending ? 'Salvando...' : 'Salvar'}</button>
            <button className="btn-cancel" onClick={() => setAberta(null)}>Fechar</button>
          </>
        )}
      </Sheet>

      {/* ══ SHEET — editor de card ══ */}
      <Sheet open={!!editor} onClose={() => setEditor(null)}>
        <div className="sheet-title">{editor?.taskId ? 'Editar tarefa' : 'Nova tarefa'}</div>
        <div className="sfield" style={{ marginTop: 16 }}>
          <label>Nome da tarefa</label>
          <input type="text" value={cardNome} onChange={(e) => setCardNome(e.target.value)} placeholder="Ex: Assinatura do 3D" />
        </div>
        <div className="sfield">
          <label>Data prevista</label>
          <input type="date" value={cardData} onChange={(e) => setCardData(e.target.value)} />
        </div>
        {erro && <div className="login-error">{erro}</div>}
        <button className="btn-save" onClick={salvarEditor} disabled={pending}>{pending ? 'Salvando...' : 'Salvar'}</button>
        <button className="btn-cancel" onClick={() => setEditor(null)}>Cancelar</button>
      </Sheet>
    </>
  )
}
