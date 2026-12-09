import type { Applicant, Client, DB, Expense, ExtraRevenue, FeeRule, Intern, Offer, Recesso } from "./types"
import { RETENTION_REASONS, activeInMonth } from "./domain"
import { applySimulation } from "./simulation"

type Spec = {
  id: string
  name: string
  city: string
  contact: string
  email: string
  phone: string
  fee: FeeRule
  payDay: number
  n: number
  bolsa: [number, number]
  courses: string[]
  baixaAll?: string
}

const SPECS: Spec[] = [
  spec("c01", "Rede Mercantil Aurora", "Ribeirão Preto", "Helena Prado", 10, 40, [1000, 1400], { type: "percent", percent: 12 }, ["Administração", "Logística", "Recursos Humanos"]),
  spec("c02", "Hospital Vida Serra", "Sertãozinho", "Paulo Nogueira", 15, 34, [1400, 1900], { type: "fixed", amount: 180 }, ["Enfermagem", "Nutrição", "Psicologia", "Administração"]),
  spec("c03", "MetalForte Usinagem", "São Carlos", "Rita Campos", 5, 26, [1500, 2100], { type: "percent", percent: 10 }, ["Engenharia de Produção", "Logística", "Administração"]),
  spec("c04", "Construtora Vale Verde", "Ribeirão Preto", "Marcelo Dutra", 10, 14, [1400, 1800], { type: "percent", percent: 10 }, ["Engenharia Civil", "Arquitetura", "Administração"]),
  spec("c05", "Escola Horizonte Azul", "Jaboticabal", "Lúcia Benites", 8, 12, [900, 1200], { type: "fixed", amount: 150 }, ["Pedagogia", "Psicologia", "Administração"]),
  spec("c06", "Laboratório BioNorte", "Araraquara", "André Pacheco", 12, 11, [1300, 1700], { type: "percent", percent: 15 }, ["Farmácia", "Nutrição", "Ciências Contábeis"]),
  spec("c07", "Transportes Rota Livre", "Batatais", "Sérgio Lacerda", 5, 10, [1200, 1500], { type: "fixed", amount: 160 }, ["Logística", "Administração", "Recursos Humanos"]),
  spec("c08", "Leme & Prado Advogados", "Ribeirão Preto", "Carla Leme", 10, 9, [1400, 1800], { type: "percent", percent: 12 }, ["Direito", "Administração"]),
  spec("c09", "Supermercados Bom Preço Interior", "Franca", "João Batista Melo", 7, 8, [900, 1200], { type: "fixed", amount: 120 }, ["Administração", "Logística"]),
  spec("c10", "Clínica Bem Estar", "Ribeirão Preto", "Nina Vasconcelos", 15, 7, [1200, 1600], { type: "percent", percent: 15 }, ["Psicologia", "Nutrição", "Enfermagem"]),
  spec("c11", "Alimentos Sabor da Serra", "São Carlos", "Roberto Klein", 10, 6, [1100, 1500], { type: "percent", percent: 8 }, ["Nutrição", "Administração", "Logística"]),
  spec("c12", "Instituto Cultural Lagoa Funda", "Batatais", "Elisa Monteiro", 20, 6, [1000, 1400], { type: "fixed", amount: 200 }, ["Pedagogia", "Administração", "Recursos Humanos"]),
  spec("c13", "TechCampo Sistemas", "São Carlos", "Bianca Ortega", 10, 6, [1700, 2200], { type: "percent", percent: 10 }, ["Sistemas de Informação", "Administração"]),
  spec("c14", "Hotel Recanto das Águas", "Jaboticabal", "Fábio Rezende", 5, 5, [1000, 1300], { type: "fixed", amount: 140 }, ["Administração", "Recursos Humanos"]),
  spec("c15", "Cooperativa AgroVerde", "Sertãozinho", "Tereza Bueno", 12, 5, [1100, 1500], { type: "percent", percent: 8 }, ["Administração", "Ciências Contábeis", "Logística"]),
  spec("c16", "Oficina Sul Automotiva", "Araraquara", "Diego Farias", 8, 4, [1000, 1400], { type: "fixed", amount: 130 }, ["Logística", "Administração"]),
  spec("c17", "Farmácia Central do Mercado", "Ribeirão Preto", "Patrícia Leal", 10, 3, [1100, 1400], { type: "percent", percent: 12 }, ["Farmácia", "Administração"]),
  spec("c18", "Agência Nove Ponto", "Ribeirão Preto", "Igor Santana", 15, 3, [1300, 1700], { type: "fixed", amount: 200 }, ["Publicidade", "Administração"]),
  spec("c19", "Oliveira Associados Contabilidade", "Franca", "Márcia Oliveira", 5, 2, [1300, 1600], { type: "percent", percent: 10 }, ["Ciências Contábeis", "Administração"]),
  spec("c20", "Pet Shop Bicho Feliz", "Jaboticabal", "Larissa Couto", 10, 2, [900, 1100], { type: "fixed", amount: 120 }, ["Administração"]),
  spec("c21", "Padaria Estrela do Sul", "Batatais", "Antônio Luz", 5, 3, [900, 1100], { type: "percent", percent: 10 }, ["Administração"], "2026-11-20"),
  spec("c22", "Studio Linha Clara Arquitetura", "Ribeirão Preto", "Renata Vilas", 12, 4, [1400, 1800], { type: "percent", percent: 15 }, ["Arquitetura", "Design de Interiores"]),
]

const FIRST = [
  "Ana", "Bruno", "Camila", "Diego", "Elena", "Fernando", "Gabriela", "Henrique",
  "Isabela", "João", "Karina", "Lucas", "Marina", "Nicolas", "Olívia", "Pedro",
  "Rafaela", "Samuel", "Tatiane", "Vitor", "Yasmin", "Caio", "Beatriz", "Eduardo",
  "Fernanda", "Gustavo", "Helena", "Igor", "Julia", "Leandro", "Melissa", "Otávio",
  "Patrícia", "Renato", "Sabrina", "Thiago", "Vanessa", "Wagner", "Amanda", "Felipe",
]

const LAST = [
  "Silva", "Santos", "Oliveira", "Souza", "Lima", "Pereira", "Ferreira", "Almeida",
  "Costa", "Rodrigues", "Gomes", "Martins", "Araújo", "Barbosa", "Ribeiro", "Carvalho",
  "Rocha", "Dias", "Teixeira", "Moreira", "Nunes", "Mendes", "Freitas", "Cardoso",
  "Correia", "Cavalcanti", "Campos", "Vieira", "Moura", "Azevedo",
]

const BANKS = [
  { bank: "Nubank", agency: "0001" },
  { bank: "Itaú", agency: "3821" },
  { bank: "Bradesco", agency: "0456" },
  { bank: "Banco do Brasil", agency: "3012" },
  { bank: "Caixa", agency: "0123" },
  { bank: "Inter", agency: "0001" },
  { bank: "Santander", agency: "2271" },
  { bank: "Sicoob", agency: "3089" },
]

const SCHOOLS = [
  "Universidade do Interior Paulista",
  "Faculdade Serra Alta",
  "Centro Universitário Ribeirão",
  "Faculdade de Tecnologia do Interior",
  "Instituto Superior Mogiana",
]

const CITIES = ["Ribeirão Preto", "Sertãozinho", "Jaboticabal", "São Carlos", "Araraquara", "Batatais", "Franca"]

const OPENED = ["2026-09", "2026-10", "2026-11", "2026-12"]
const OPEN_NOVEMBER = new Set(["c03", "c07", "c14", "c20"])
const RECEIVED_DECEMBER = new Set(["c01", "c05", "c13", "c16", "c19"])

export function buildSeed(): DB {
  const clients: Client[] = SPECS.map((item, index) => ({
    id: item.id,
    name: item.name,
    cnpj: cnpj(index + 3),
    city: item.city,
    contact: item.contact,
    email: item.email,
    phone: item.phone,
    feeRule: item.fee,
    payDay: item.payDay,
  }))

  const interns: Intern[] = []
  let cursor = 0
  for (const item of SPECS) {
    for (let offset = 0; offset < item.n; offset += 1) {
      const index = cursor
      cursor += 1
      const name = personName(index)
      const bank = BANKS[index % BANKS.length]
      const dates = timeline(index, item.baixaAll)
      interns.push({
        id: `e${String(index + 1).padStart(4, "0")}`,
        name,
        clientId: item.id,
        course: item.courses[index % item.courses.length],
        institution: SCHOOLS[index % SCHOOLS.length],
        phone: phone(index + 20),
        defaultBolsa: pickBolsa(item.bolsa[0], item.bolsa[1], index),
        bank: bank.bank,
        agency: bank.agency,
        account: `${100000 + ((index * 97) % 900000)}-${index % 10}`,
        pixKey: pixFor(index, name),
        entryDate: dates.entry,
        endDate: dates.end,
        status: dates.status,
        baixaDate: dates.baixaDate,
        recesso: recessoFor(index, dates.entry),
      })
    }
  }

  const lines = []
  for (const intern of interns) {
    for (const ym of OPENED) {
      if (!activeInMonth(intern, ym)) continue
      const payment = paymentFor(intern.id, ym)
      lines.push({
        id: `${intern.id}-${ym}`,
        competence: ym,
        clientId: intern.clientId,
        internId: intern.id,
        bolsa: intern.defaultBolsa,
        paymentStatus: payment.status,
        retentionReason: payment.reason,
        paidAt: payment.paidAt,
      })
    }
  }

  const receipts = []
  for (const client of clients) {
    for (const ym of OPENED) {
      const receipt = receiptFor(client.id, ym)
      receipts.push({
        id: `rc-${client.id}-${ym}`,
        clientId: client.id,
        competence: ym,
        status: receipt.status,
        receivedAt: receipt.receivedAt,
      })
    }
  }

  return applySimulation({
    version: 2,
    clients,
    interns,
    lines,
    receipts,
    categories: [
      { id: "cat-impostos", name: "Impostos" },
      { id: "cat-sistemas", name: "Sistemas" },
      { id: "cat-contabilidade", name: "Contabilidade" },
      { id: "cat-escritorio", name: "Escritório" },
      { id: "cat-marketing", name: "Marketing" },
    ],
    expenses: buildExpenses(),
    extras: buildExtras(),
    offers: buildOffers(),
    applicants: buildApplicants(),
    indications: [
      { id: "ind-1", offerId: "o07", applicantId: "a01" },
      { id: "ind-2", offerId: "o09", applicantId: "a02" },
      { id: "ind-3", offerId: "o03", applicantId: "a03" },
      { id: "ind-4", offerId: "o01", applicantId: "a04" },
    ],
    openedMonths: [...OPENED],
    people: [],
    contracts: [],
    documents: [],
    allocations: [],
    statements: [],
    corrections: [],
    closedMonths: [],
  })
}

function spec(
  id: string,
  name: string,
  city: string,
  contact: string,
  payDay: number,
  n: number,
  bolsa: [number, number],
  fee: FeeRule,
  courses: string[],
  baixaAll?: string,
): Spec {
  const slug = contact.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")
  return {
    id,
    name,
    city,
    contact,
    email: `${slug}@example.com`,
    phone: `(16) 3234-${String(1000 + Number(id.slice(1)))}`,
    fee,
    payDay,
    n,
    bolsa,
    courses,
    baixaAll,
  }
}

function personName(index: number): string {
  const first = FIRST[index % FIRST.length]
  const last = LAST[Math.floor(index / FIRST.length) % LAST.length]
  const extra = LAST[(Math.floor(index / FIRST.length) + 11) % LAST.length]
  return `${first} ${last} ${extra}`
}

function timeline(index: number, baixaAll?: string): { entry: string; end: string; status: "ativo" | "baixa"; baixaDate?: string } {
  const entry = index % 8 === 0
    ? `2025-${pad(1 + (index % 6))}-15`
    : index % 31 === 0
      ? "2026-01-20"
      : `2026-${pad(4 + (index % 6))}-08`
  let end = index % 19 === 0 ? (index % 2 === 0 ? "2026-12-01" : "2027-01-16") : `2027-${pad(4 + (index % 8))}-20`
  if (end <= entry) end = "2027-12-20"
  if (baixaAll) return { entry, end, status: "baixa", baixaDate: baixaAll }
  if (index % 29 === 0 && index % 19 !== 0 && index % 8 !== 0 && index % 31 !== 0) {
    return { entry, end, status: "baixa", baixaDate: "2026-10-31" }
  }
  return { entry, end, status: "ativo" }
}

function recessoFor(index: number, entry: string): Recesso {
  if (entry < "2026-01-01") {
    if (index % 3 === 0) return { status: "gozado", start: "2026-01-12", end: "2026-02-10" }
    if (index % 3 === 1) return { status: "agendado", start: "2027-01-05", end: "2027-02-03" }
    return { status: "sem_recesso" }
  }
  if (index % 23 === 0) return { status: "em_recesso", start: "2026-12-01", end: "2026-12-30" }
  return { status: "sem_recesso" }
}

function paymentFor(id: string, ym: string): { status: "pendente" | "pago" | "retido"; reason?: string; paidAt?: string } {
  const roll = hash(`${id}:${ym}`)
  let status: "pendente" | "pago" | "retido"
  if (ym <= "2026-10") status = roll < 0.025 ? "retido" : "pago"
  else if (ym === "2026-11") status = roll < 0.04 ? "retido" : roll < 0.16 ? "pendente" : "pago"
  else status = roll < 0.07 ? "retido" : roll < 0.62 ? "pendente" : "pago"
  if (status === "retido") {
    const reason = RETENTION_REASONS[Math.floor(hash(`${id}:${ym}:motivo`) * RETENTION_REASONS.length)]
    return { status, reason }
  }
  if (status === "pago") {
    const paidAt = ym === "2026-09" ? "2026-10-08" : ym === "2026-10" ? "2026-11-10" : "2026-12-05"
    return { status, paidAt }
  }
  return { status }
}

function receiptFor(clientId: string, ym: string): { status: "aberto" | "recebido"; receivedAt?: string } {
  if (ym <= "2026-10") return { status: "recebido", receivedAt: ym === "2026-09" ? "2026-10-12" : "2026-11-12" }
  if (ym === "2026-11") {
    return OPEN_NOVEMBER.has(clientId) ? { status: "aberto" } : { status: "recebido", receivedAt: "2026-12-04" }
  }
  return RECEIVED_DECEMBER.has(clientId) ? { status: "recebido", receivedAt: "2026-12-03" } : { status: "aberto" }
}

function buildExpenses(): Expense[] {
  const impostos: Record<string, number> = { "2026-09": 2140, "2026-10": 1980, "2026-11": 2360, "2026-12": 2280 }
  const rows: Expense[] = []
  for (const ym of OPENED) {
    const pending = (flag: boolean) => ym === "2026-12" && flag
    pushExpense(rows, ym, "cat-contabilidade", "Honorários contábeis", 1800, true, false)
    pushExpense(rows, ym, "cat-sistemas", "Assinaturas de sistemas e e-mail", 420, true, false)
    pushExpense(rows, ym, "cat-escritorio", "Aluguel da sala", 2500, true, true)
    pushExpense(rows, ym, "cat-escritorio", "Internet e telefone", 280, true, false)
    pushExpense(rows, ym, "cat-impostos", "Impostos do mês", impostos[ym], false, true)
    if (ym === "2026-10" || ym === "2026-12") {
      pushExpense(rows, ym, "cat-marketing", "Anúncios de vagas", 650, false, pending(true))
    }
  }
  return rows
}

function pushExpense(
  rows: Expense[],
  ym: string,
  categoryId: string,
  description: string,
  amount: number,
  fixed: boolean,
  pendingInDecember: boolean,
): void {
  const pendente = ym === "2026-12" && pendingInDecember
  rows.push({
    id: `exp-${ym}-${rows.length}`,
    competence: ym,
    categoryId,
    description,
    amount,
    fixed,
    status: pendente ? "pendente" : "pago",
    paidAt: pendente ? undefined : `${ym}-06`,
  })
}

function buildExtras(): ExtraRevenue[] {
  return [
    {
      id: "ex-10",
      competence: "2026-10",
      description: "Consultoria de integração — Oficina Sul",
      amount: 800,
      status: "recebido",
      receivedAt: "2026-10-20",
    },
    {
      id: "ex-11",
      competence: "2026-11",
      description: "Taxa de processo seletivo — Clínica Bem Estar",
      amount: 950,
      status: "recebido",
      receivedAt: "2026-11-18",
    },
    {
      id: "ex-12",
      competence: "2026-12",
      description: "Palestra de RH para parceiros",
      amount: 1500,
      status: "previsto",
    },
  ]
}

function buildOffers(): Offer[] {
  return [
    offer("o01", "c01", "Administração", 1200, "6h, manhã", 2, "triagem"),
    offer("o02", "c01", "Logística", 1100, "6h, tarde", 1, "encaminhado"),
    offer("o03", "c02", "Enfermagem", 1600, "6h, manhã", 3, "entrevista"),
    offer("o04", "c02", "Nutrição", 1500, "6h, tarde", 1, "triagem"),
    offer("o05", "c03", "Engenharia de Produção", 1800, "6h, manhã", 2, "entrevista"),
    offer("o06", "c05", "Pedagogia", 1000, "4h, manhã", 2, "encaminhado"),
    offer("o07", "c13", "Sistemas de Informação", 2000, "6h, tarde", 1, "aprovado"),
    offer("o08", "c08", "Direito", 1500, "6h, manhã", 1, "triagem"),
    offer("o09", "c04", "Arquitetura", 1600, "6h, manhã", 1, "aprovado"),
    offer("o10", "c10", "Psicologia", 1400, "6h, tarde", 1, "entrevista"),
  ]
}

function offer(
  id: string,
  clientId: string,
  course: string,
  bolsa: number,
  schedule: string,
  vacancies: number,
  stage: Offer["stage"],
): Offer {
  return { id, clientId, course, bolsa, schedule, vacancies, filled: 0, stage, receivedAt: "2026-12-02" }
}

function buildApplicants(): Applicant[] {
  const courses = [
    "Administração", "Enfermagem", "Engenharia de Produção", "Pedagogia", "Sistemas de Informação",
    "Direito", "Arquitetura", "Logística", "Psicologia", "Nutrição", "Ciências Contábeis", "Recursos Humanos",
  ]
  const shifts = ["Manhã", "Tarde", "Manhã ou tarde"]
  return Array.from({ length: 24 }, (_, index) => {
    const name = personName(400 + index)
    const slug = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(" ").slice(0, 2).join(".")
    return {
      id: `a${String(index + 1).padStart(2, "0")}`,
      name,
      course: courses[index % courses.length],
      institution: SCHOOLS[index % SCHOOLS.length],
      city: CITIES[index % CITIES.length],
      phone: phone(500 + index),
      email: `${slug}.inscricao@example.com`,
      shift: shifts[index % shifts.length],
    }
  })
}

function pickBolsa(min: number, max: number, index: number): number {
  const steps = Math.round((max - min) / 50)
  return min + Math.floor(hash(`bolsa:${index}`) * (steps + 1)) * 50
}

function pixFor(index: number, name: string): string {
  const kind = index % 4
  if (kind === 0) {
    const slug = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(" ").slice(0, 2).join(".")
    return `${slug}.${index}@example.com`
  }
  if (kind === 1) return phone(index)
  if (kind === 2) return cpf(index + 11)
  return evp(index)
}

function phone(index: number): string {
  const tail = String(10000000 + ((index * 7919) % 90000000)).padStart(8, "0")
  return `(16) 9${tail.slice(0, 4)}-${tail.slice(4)}`
}

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

function hash(value: string): number {
  let h = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    h ^= value.charCodeAt(index)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}

function weightedDigit(nums: number[], weights: number[]): number {
  const total = nums.reduce((acc, num, index) => acc + num * weights[index], 0)
  const mod = total % 11
  return mod < 2 ? 0 : 11 - mod
}

function cnpj(seed: number): string {
  const body = `${String(10000000 + seed * 137).padStart(8, "0").slice(-8)}0001`
  const nums = body.split("").map(Number)
  const first = weightedDigit(nums, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  const second = weightedDigit([...nums, first], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  const full = [...nums, first, second].join("")
  return `${full.slice(0, 2)}.${full.slice(2, 5)}.${full.slice(5, 8)}/${full.slice(8, 12)}-${full.slice(12)}`
}

function cpf(seed: number): string {
  const body = String(100000000 + ((seed * 953) % 899999999)).padStart(9, "0")
  const nums = body.split("").map(Number)
  const first = weightedDigit(nums, [10, 9, 8, 7, 6, 5, 4, 3, 2])
  const second = weightedDigit([...nums, first], [11, 10, 9, 8, 7, 6, 5, 4, 3, 2])
  const full = [...nums, first, second].join("")
  return `${full.slice(0, 3)}.${full.slice(3, 6)}.${full.slice(6, 9)}-${full.slice(9)}`
}

function evp(index: number): string {
  let out = ""
  let n = index + 17
  while (out.length < 32) {
    n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) >>> 0
    out += n.toString(16).padStart(8, "0")
  }
  const hex = out.slice(0, 32)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}
