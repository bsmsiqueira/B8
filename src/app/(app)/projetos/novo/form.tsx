'use client'

import { useMemo, useState } from 'react'
import { useFormState, useFormStatus } from 'react-dom'
import { criarProjeto, type NovoProjetoState } from './actions'
import { mostrarEmBreve } from '@/components/em-breve'
import { MARCOS, calcularMarcos, dataCurta, gerarEtapas, prazosFornecedores, type Datas, type MarcoKey } from '@/lib/cronograma'

type Opcao = { id: string; nome: string }

const NOVO = '__novo__'
const duracoes = [3, 4, 5, 6, 8, 12]

function BotaoCriar() {
  const { pending } = useFormStatus()
  return (
    <button className="btn-primary" type="submit" disabled={pending} style={pending ? { opacity: 0.7 } : undefined}>
      {pending ? 'Criando projeto...' : 'Criar projeto'}
    </button>
  )
}

/** Classe do ponto da linha do tempo, como no protótipo. */
function dotClass(key: MarcoKey) {
  if (key === 'inicio' || key === 'medicao') return 'crono-dot done'
  if (key === 'apres1') return 'crono-dot current'
  if (key === 'inicioObra') return 'crono-dot alert'
  return 'crono-dot future'
}

export function NovoProjetoForm({ hoje, clientes, equipe }: { hoje: string; clientes: Opcao[]; equipe: Opcao[] }) {
  const [state, action] = useFormState<NovoProjetoState, FormData>(criarProjeto, {})

  const [nome, setNome] = useState('')
  const [clienteId, setClienteId] = useState('')
  const [novoCliente, setNovoCliente] = useState('')
  const [area, setArea] = useState('')
  const [meses, setMeses] = useState(8)
  const [inicio, setInicio] = useState(hoje)
  const [resp3d, setResp3d] = useState(equipe[0]?.id ?? '')
  const [respExec, setRespExec] = useState(equipe[0]?.id ?? '')
  const [respGerenc, setRespGerenc] = useState(equipe[0]?.id ?? '')
  const [fixos, setFixos] = useState<Partial<Datas>>({})

  const datas = useMemo(() => calcularMarcos(inicio, meses, fixos), [inicio, meses, fixos])
  const forn = prazosFornecedores(datas.inicioObra)

  const editarMarco = (key: MarcoKey, valor: string) => {
    if (!valor) return
    // A data editada vale; as datas seguintes voltam a ser calculadas a partir dela.
    const idx = MARCOS.findIndex((m) => m.key === key)
    const novos: Partial<Datas> = {}
    MARCOS.slice(1, idx).forEach((m) => { if (fixos[m.key]) novos[m.key] = fixos[m.key] })
    novos[key] = valor
    setFixos(novos)
  }

  const payload = JSON.stringify({
    name: nome.trim(),
    client_id: clienteId && clienteId !== NOVO ? clienteId : '',
    new_client_name: clienteId === NOVO ? novoCliente.trim() : '',
    area_m2: area,
    duration_months: meses,
    start_date: inicio,
    construction_start: datas.inicioObra,
    due_date: datas.fim,
    phase: '1ª Apresentação 3D',
    resp_3d: resp3d, resp_exec: respExec, resp_gerenc: respGerenc,
    phases: gerarEtapas(datas, { resp3d, respExec, respGerenc }),
  })

  const selectEquipe = (valor: string, set: (v: string) => void) => (
    <select value={valor} onChange={(e) => set(e.target.value)}>
      <option value="">—</option>
      {equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
    </select>
  )

  return (
    <form action={action}>
      <input type="hidden" name="payload" value={payload} />

      <div className="form-block">
        <div className="form-block-title">Dados do projeto</div>
        <div className="field">
          <label className="field-req">Nome do projeto</label>
          <input type="text" placeholder="Ex: Cromália — Levantamento" value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
        <div className="field">
          <label className="field-req">Cliente</label>
          <select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
            <option value="">Selecionar cliente</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            <option value={NOVO}>+ Novo cliente</option>
          </select>
        </div>
        {clienteId === NOVO && (
          <div className="field">
            <label className="field-req">Nome do novo cliente</label>
            <input type="text" placeholder="Ex: Tatiana & Fabian" value={novoCliente} onChange={(e) => setNovoCliente(e.target.value)} />
          </div>
        )}
        <div className="field-row">
          <div className="field">
            <label>Metragem (m²)</label>
            <input type="number" inputMode="decimal" placeholder="Ex: 230" value={area} onChange={(e) => setArea(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-req">Duração da obra</label>
            <select value={meses} onChange={(e) => setMeses(Number(e.target.value))}>
              {duracoes.map((m) => <option key={m} value={m}>{m} meses</option>)}
            </select>
          </div>
        </div>
        <div className="field">
          <label className="field-req">Data de início do contrato</label>
          <input type="date" value={inicio} onChange={(e) => { if (e.target.value) { setInicio(e.target.value); setFixos({}) } }} />
        </div>
      </div>

      <div className="form-block">
        <div className="form-block-title">Responsáveis por setor</div>
        <div className="field"><label>Projeto 3D</label>{selectEquipe(resp3d, setResp3d)}</div>
        <div className="field"><label>Projeto Executivo</label>{selectEquipe(respExec, setRespExec)}</div>
        <div className="field" style={{ marginBottom: 0 }}><label>Gerenciamento</label>{selectEquipe(respGerenc, setRespGerenc)}</div>
      </div>

      <div className="cronograma-box">
        <div className="crono-header">
          <div className="section-title">Cronograma gerado</div>
          <span className="crono-badge" style={{ background: '#EAF4EE', color: '#1A3D2B' }}>✎ Toque na data para editar</span>
        </div>
        <div className="crono-line-wrap">
          <div className="crono-line" />
          {MARCOS.map((m) => (
            <div className="crono-item" key={m.key}>
              <div className={dotClass(m.key)} />
              <div className="crono-date-edit">
                {m.key === 'inicio' ? (
                  <input type="date" className="date-inline" value={datas.inicio} disabled style={{ color: 'var(--ink-soft)', borderColor: 'var(--border)' }} />
                ) : (
                  <input type="date" className="date-inline" value={datas[m.key]} onChange={(e) => editarMarco(m.key, e.target.value)} />
                )}
              </div>
              <div className={'crono-name' + (m.key === 'apres1' ? ' current' : m.key === 'inicioObra' ? ' alert' : '')}>
                {m.nome}
                {m.key === 'inicio' && <span style={{ fontSize: 10, color: 'var(--ink-soft)', fontWeight: 400 }}> (fixo)</span>}
              </div>
              {m.du && <div className="crono-du">{m.nota ?? `+${m.du} dias úteis`}</div>}
              {m.key === 'fim' && <div className="crono-du">{meses} meses de obra</div>}
            </div>
          ))}
        </div>
      </div>

      <div className="cronograma-box">
        <div className="crono-header">
          <div className="section-title">Prazos de fornecedores</div>
          <span className="crono-badge">Calculado</span>
        </div>
        <div className="forn-alert">
          <strong>{`Antes do início de obra (${dataCurta(datas.inicioObra)})`}</strong>
          Modulados — fechar até <strong>{dataCurta(forn.modulados)}</strong> (−45 dias úteis)
        </div>
        <div className="forn-alert">
          <strong>Antes do início de obra</strong>
          Ar condicionado — fechar até <strong>{dataCurta(forn.arCondicionado)}</strong> (−30 dias)
        </div>
        <div className="forn-alert">
          <strong>Antes do início de obra</strong>
          Automação — fechar até <strong>{dataCurta(forn.automacao)}</strong> (−15 dias)
        </div>
        <div style={{ background: 'var(--green-light)', border: '1px solid var(--green)', borderRadius: 8, padding: '10px 12px', fontSize: 12, color: 'var(--green)' }}>
          <strong style={{ display: 'block', marginBottom: 4, fontSize: 11 }}>Após início de obra</strong>
          Iluminação decorativa — até <strong>{dataCurta(forn.iluminacao)}</strong> (+60 dias)
          <br />
          Cortinas e persianas — até <strong>{dataCurta(forn.cortinas)}</strong> (+120 dias)
        </div>
      </div>

      {state.error && <div className="login-error">{state.error}</div>}
      <BotaoCriar />
      <button className="btn-secondary" type="button" onClick={() => mostrarEmBreve('Salvar rascunho')}>Salvar rascunho</button>
    </form>
  )
}
