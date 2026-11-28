/**
 * Regras do cronograma padrão do escritório (versão 1, fixa no código).
 * Futuro: virão do "Baú de configurações" de cada escritório.
 */

const FERIADOS_FIXOS = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25']

/** Férias coletivas: 20/dez a 06/jan (o escritório não conta esses dias). */
function emFeriasColetivas(d: Date) {
  const m = d.getMonth() + 1
  const dia = d.getDate()
  return (m === 12 && dia >= 20) || (m === 1 && dia <= 6)
}

export function ehDiaUtil(d: Date) {
  const dow = d.getDay()
  if (dow === 0 || dow === 6) return false
  const mmdd = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  if (FERIADOS_FIXOS.includes(mmdd)) return false
  return !emFeriasColetivas(d)
}

export const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const fromISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Soma (ou subtrai) dias úteis. */
export function addDiasUteis(iso: string, n: number) {
  const d = fromISO(iso)
  const passo = n >= 0 ? 1 : -1
  let faltam = Math.abs(n)
  while (faltam > 0) {
    d.setDate(d.getDate() + passo)
    if (ehDiaUtil(d)) faltam--
  }
  return toISO(d)
}

export function addDias(iso: string, n: number) {
  const d = fromISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export function addMeses(iso: string, n: number) {
  const d = fromISO(iso)
  d.setMonth(d.getMonth() + n)
  return toISO(d)
}

const mesesCurtos = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export function dataCurta(iso: string) {
  const d = fromISO(iso)
  return `${String(d.getDate()).padStart(2, '0')} ${mesesCurtos[d.getMonth()]} ${d.getFullYear()}`
}

/* ───────── Marcos do cronograma (cada um conta a partir do anterior) ───────── */

export type MarcoKey = 'inicio' | 'medicao' | 'apres1' | 'apres2' | 'assin3d' | 'apresExec' | 'inicioObra' | 'fim'

export const MARCOS: { key: MarcoKey; nome: string; du?: number; nota?: string }[] = [
  { key: 'inicio', nome: 'Início do contrato' },
  { key: 'medicao', nome: 'Medição in loco', du: 5 },
  { key: 'apres1', nome: '1ª Apresentação 3D', du: 17 },
  { key: 'apres2', nome: '2ª Apresentação 3D', du: 15 },
  { key: 'assin3d', nome: 'Assinatura do 3D', du: 5 },
  { key: 'apresExec', nome: 'Apresentação Executivo', du: 20 },
  { key: 'inicioObra', nome: 'Início de obra', du: 20, nota: '⚠ Considera férias coletivas' },
  { key: 'fim', nome: 'Fim de contrato' },
]

export type Datas = Record<MarcoKey, string>

/**
 * Recalcula os marcos. `fixos` guarda as datas que o usuário editou à mão:
 * a data editada vale e os marcos seguintes passam a contar a partir dela.
 */
export function calcularMarcos(inicio: string, meses: number, fixos: Partial<Datas>): Datas {
  const out = {} as Datas
  let anterior = inicio
  for (const m of MARCOS) {
    let data: string
    if (m.key === 'inicio') data = inicio
    else if (m.key === 'fim') data = addMeses(out.inicioObra, meses)
    else data = addDiasUteis(anterior, m.du ?? 0)
    if (m.key !== 'inicio' && fixos[m.key]) data = fixos[m.key] as string
    out[m.key] = data
    anterior = data
  }
  return out
}

/* ───────── Prazos de fornecedores (a partir do início de obra) ───────── */

export function prazosFornecedores(inicioObra: string) {
  return {
    modulados: addDiasUteis(inicioObra, -45),
    arCondicionado: addDias(inicioObra, -30),
    automacao: addDias(inicioObra, -15),
    iluminacao: addDias(inicioObra, 60),
    cortinas: addDias(inicioObra, 120),
  }
}

/* ───────── Etapas e tarefas padrão (iguais ao Kanban do protótipo) ───────── */

type Resp = { resp3d?: string; respExec?: string; respGerenc?: string }
type TarefaPadrao = { title: string; due_date: string; assignee_id?: string; description?: string; checklist?: { text: string; done: boolean }[] }

const cl = (itens: string[]) => itens.map((text) => ({ text, done: false }))

export function gerarEtapas(d: Datas, r: Resp) {
  const f = prazosFornecedores(d.inicioObra)
  const assinExec = addDiasUteis(d.apresExec, 5)

  const etapas: { name: string; start_date: string; end_date: string; tasks: TarefaPadrao[] }[] = [
    {
      name: '1ª Apresentação 3D', start_date: d.inicio, end_date: d.apres1,
      tasks: [
        { title: 'Reunião de Briefing', due_date: d.inicio, assignee_id: r.resp3d,
          description: 'Coleta de informações detalhadas com o cliente para início do projeto.',
          checklist: cl(['Preparar questionário impresso', 'TV: quantas polegadas? (42/55/60/72)', 'Mesa de jantar: quantas pessoas?', 'Sofá: encosto alto, retrátil ou chaise?', 'Churrasqueira / Chopeira / Champagneira / Adega?']) },
        { title: 'Medição in loco', due_date: d.medicao, assignee_id: r.resp3d,
          description: 'Visita ao imóvel para levantamento completo das medidas.',
          checklist: cl(['Imprimir planta geral do cliente', 'Verificar se iPad está carregado', 'Levar iPad com app de vistas', 'Separar ambientes da planta', 'Pegar bolsa de medição', 'Verificar se trena está carregada', 'Caneta, lapiseiras e pranchetas (mín. 2)']) },
        { title: 'Levantamento SKP', due_date: addDiasUteis(d.medicao, 5), assignee_id: r.resp3d },
        { title: '1ª Apresentação', due_date: d.apres1, assignee_id: r.resp3d },
      ],
    },
    {
      name: '2ª Apresentação 3D', start_date: d.apres1, end_date: d.assin3d,
      tasks: [
        { title: 'E-mail alteração do cliente', due_date: addDiasUteis(d.apres1, 3), assignee_id: r.resp3d },
        { title: '2ª Apresentação', due_date: d.apres2, assignee_id: r.resp3d },
        { title: 'Fechamentos importantes', due_date: addDiasUteis(d.apres2, 3), assignee_id: r.resp3d },
        { title: 'Assinatura do 3D', due_date: d.assin3d, assignee_id: r.resp3d },
      ],
    },
    {
      name: 'Projeto Executivo', start_date: d.assin3d, end_date: assinExec,
      tasks: [
        { title: 'Reunião início executivo', due_date: addDiasUteis(d.assin3d, 2), assignee_id: r.respExec },
        { title: 'Desenvolvimento do executivo', due_date: addDiasUteis(d.apresExec, -5), assignee_id: r.respExec },
        { title: 'Organização dos arquivos', due_date: addDiasUteis(d.apresExec, -2), assignee_id: r.respExec,
          description: 'Organizar e nomear todos os arquivos do executivo na pasta correta do cliente. Enviar link de acesso por e-mail.',
          checklist: cl(['Renomear plantas conforme padrão', 'Mover para pasta do cliente no Drive', 'Enviar e-mail com link de acesso', 'Confirmar recebimento com o cliente']) },
        { title: 'Apresentação do executivo', due_date: d.apresExec, assignee_id: r.respExec,
          description: 'Preparar apresentação do projeto executivo completo. Aguardar e-mail de retorno do cliente dentro de 5 dias.',
          checklist: cl(['Exportar imagens do Sketchup', 'Inserir renders finais', 'Montar prancha de apresentação', 'Imprimir planta para construir', 'Enviar por e-mail com as plantas']) },
        { title: 'Assinatura do executivo', due_date: assinExec, assignee_id: r.respExec,
          description: 'Obter assinatura do cliente no projeto executivo aprovado.',
          checklist: cl(['Imprimir 2 vias do executivo', 'Levar para reunião com cliente', 'Coletar assinatura nas duas vias', 'Digitalizar e arquivar no Drive']) },
      ],
    },
    {
      name: 'Antes do Início de Obra', start_date: assinExec, end_date: d.inicioObra,
      tasks: [
        { title: 'Mão de obra — Pedido fechado', due_date: addDiasUteis(d.inicioObra, -10), assignee_id: r.respGerenc },
        { title: 'Cronograma de obra enviado', due_date: addDiasUteis(d.inicioObra, -5), assignee_id: r.respGerenc },
      ],
    },
    {
      name: 'Gerenciamento de Obra', start_date: d.inicioObra, end_date: d.fim,
      tasks: [
        { title: 'Modulados', due_date: f.modulados, assignee_id: r.respGerenc },
        { title: 'Automação e Som', due_date: f.automacao, assignee_id: r.respGerenc },
        { title: 'Ar Condicionado', due_date: f.arCondicionado, assignee_id: r.respGerenc },
        { title: 'Iluminação decorativa', due_date: f.iluminacao, assignee_id: r.respGerenc },
        { title: 'Cortinas e persianas', due_date: f.cortinas, assignee_id: r.respGerenc },
      ],
    },
  ]
  return etapas
}
