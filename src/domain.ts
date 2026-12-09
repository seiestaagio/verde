import { round2, sum } from "./format"
import type {
  Allocation,
  Contract,
  DB,
  Expense,
  ExtraRevenue,
  FeeRule,
  Intern,
  PaymentStatus,
  Recesso,
  RepasseLine,
} from "./types"

export const HOJE = "2026-12-09"
export const CURRENT_MONTH = "2026-12"
export const MONTHS = ["2026-09", "2026-10", "2026-11", "2026-12", "2027-01"] as const

export const RETENTION_REASONS = [
  "Folha de ponto não enviada",
  "Documentação pendente",
  "Faltas não justificadas",
  "Aguardando confirmação do supervisor",
] as const

export const OFFER_STAGES = [
  { id: "triagem", label: "Triagem" },
  { id: "encaminhado", label: "Encaminhado" },
  { id: "entrevista", label: "Entrevista" },
  { id: "aprovado", label: "Aprovado" },
] as const

export type MonthResult = {
  bolsaTotal: number
  bolsaPaga: number
  bolsaPendente: number
  bolsaRetida: number
  feeExpected: number
  feeReceived: number
  extraExpected: number
  extraReceived: number
  expenseExpected: number
  expensePaid: number
  resultCompetence: number
  resultCash: number
  feesToReceive: number
}

export type ClientFigures = {
  count: number
  bolsa: number
  fee: number
  total: number
  shares: number[]
  paidBolsa: number
  pendingBolsa: number
  retainedBolsa: number
  paidCount: number
  pendingCount: number
  retainedCount: number
}

type FigureLine = { bolsa: number; paymentStatus: PaymentStatus }

export function monthStart(ym: string): string {
  return `${ym}-01`
}

export function monthEnd(ym: string): string {
  const [year, month] = ym.split("-").map(Number)
  const last = new Date(year, month, 0).getDate()
  return `${ym}-${String(last).padStart(2, "0")}`
}

export function shiftMonth(ym: string, delta: number): string {
  const [year, month] = ym.split("-").map(Number)
  const date = new Date(year, month - 1 + delta, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
}

export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(year, month - 1, day + days)
  return toIso(date)
}

export function addMonths(iso: string, count: number): string {
  const [year, month, day] = iso.split("-").map(Number)
  const target = new Date(year, month - 1 + count, 1)
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(day, last))
  return toIso(target)
}

export function daysBetween(from: string, to: string): number {
  const start = parseLocal(from).getTime()
  const end = parseLocal(to).getTime()
  return Math.round((end - start) / 86400000)
}

export function activeInMonth(
  intern: Pick<Intern, "entryDate" | "endDate" | "status" | "baixaDate">,
  ym: string,
): boolean {
  if (intern.status === "baixa" && !intern.baixaDate) return false
  const start = monthStart(ym)
  const end = monthEnd(ym)
  if (intern.entryDate > end) return false
  if (intern.endDate < start) return false
  if (intern.status === "baixa" && intern.baixaDate && intern.baixaDate < start) return false
  return true
}

export function feeTotal(rule: FeeRule, bolsas: number[]): number {
  if (bolsas.length === 0) return 0
  if (rule.type === "fixed") return round2(rule.amount * bolsas.length)
  return round2(sum(bolsas) * (rule.percent / 100))
}

export function feeShares(rule: FeeRule, bolsas: number[]): number[] {
  if (bolsas.length === 0) return []
  if (rule.type === "fixed") return bolsas.map(() => round2(rule.amount))
  const shares = bolsas.map((bolsa) => round2(bolsa * (rule.percent / 100)))
  const drift = round2(feeTotal(rule, bolsas) - sum(shares))
  shares[shares.length - 1] = round2(shares[shares.length - 1] + drift)
  return shares
}

export function clientMonthFigures(rule: FeeRule, lines: FigureLine[]): ClientFigures {
  const bolsas = lines.map((line) => line.bolsa)
  const fee = feeTotal(rule, bolsas)
  const paid = lines.filter((line) => line.paymentStatus === "pago")
  const pending = lines.filter((line) => line.paymentStatus === "pendente")
  const retained = lines.filter((line) => line.paymentStatus === "retido")
  return {
    count: lines.length,
    bolsa: sum(bolsas),
    fee,
    total: round2(sum(bolsas) + fee),
    shares: feeShares(rule, bolsas),
    paidBolsa: sum(paid.map((line) => line.bolsa)),
    pendingBolsa: sum(pending.map((line) => line.bolsa)),
    retainedBolsa: sum(retained.map((line) => line.bolsa)),
    paidCount: paid.length,
    pendingCount: pending.length,
    retainedCount: retained.length,
  }
}

export function companyResult(args: {
  clients: { id: string; feeRule: FeeRule }[]
  lines: { clientId: string; bolsa: number; paymentStatus: PaymentStatus }[]
  receipts: { clientId: string; status: "aberto" | "parcial" | "recebido" }[]
  extras: { amount: number; status: ExtraRevenue["status"] }[]
  expenses: { amount: number; status: Expense["status"] }[]
}): MonthResult {
  const received = new Set(args.receipts.filter((item) => item.status === "recebido").map((item) => item.clientId))
  let feeExpected = 0
  let feeReceived = 0
  let bolsaTotal = 0
  let bolsaPaga = 0
  let bolsaPendente = 0
  let bolsaRetida = 0
  for (const client of args.clients) {
    const group = args.lines.filter((line) => line.clientId === client.id)
    const figures = clientMonthFigures(client.feeRule, group)
    feeExpected = round2(feeExpected + figures.fee)
    if (received.has(client.id)) feeReceived = round2(feeReceived + figures.fee)
    bolsaTotal = round2(bolsaTotal + figures.bolsa)
    bolsaPaga = round2(bolsaPaga + figures.paidBolsa)
    bolsaPendente = round2(bolsaPendente + figures.pendingBolsa)
    bolsaRetida = round2(bolsaRetida + figures.retainedBolsa)
  }
  const extraExpected = sum(args.extras.map((item) => item.amount))
  const extraReceived = sum(args.extras.filter((item) => item.status === "recebido").map((item) => item.amount))
  const expenseExpected = sum(args.expenses.map((item) => item.amount))
  const expensePaid = sum(args.expenses.filter((item) => item.status === "pago").map((item) => item.amount))
  return {
    bolsaTotal,
    bolsaPaga,
    bolsaPendente,
    bolsaRetida,
    feeExpected,
    feeReceived,
    extraExpected,
    extraReceived,
    expenseExpected,
    expensePaid,
    resultCompetence: round2(feeExpected + extraExpected - expenseExpected),
    resultCash: round2(feeReceived + extraReceived - expensePaid),
    feesToReceive: round2(feeExpected - feeReceived),
  }
}

export function makeLine(intern: Pick<Intern, "id" | "clientId" | "defaultBolsa">, ym: string): RepasseLine {
  return {
    id: `${intern.id}-${ym}`,
    competence: ym,
    clientId: intern.clientId,
    internId: intern.id,
    bolsa: intern.defaultBolsa,
    paymentStatus: "pendente",
  }
}

export function withCompetenceOpened(db: DB, ym: string): DB {
  if (db.openedMonths.includes(ym)) return db
  const lines = [...db.lines]
  const receipts = [...db.receipts]
  for (const intern of db.interns) {
    if (!activeInMonth(intern, ym)) continue
    if (lines.some((line) => line.internId === intern.id && line.competence === ym)) continue
    lines.push(makeLine(intern, ym))
  }
  for (const client of db.clients) {
    if (receipts.some((receipt) => receipt.clientId === client.id && receipt.competence === ym)) continue
    receipts.push({
      id: `rc-${client.id}-${ym}`,
      clientId: client.id,
      competence: ym,
      status: "aberto",
    })
  }
  return { ...db, lines, receipts, openedMonths: [...db.openedMonths, ym] }
}

export function setPayment(db: DB, lineId: string, status: PaymentStatus, reason?: string): DB {
  return {
    ...db,
    lines: db.lines.map((line) => {
      if (line.id !== lineId) return line
      if (status === "retido") {
        const clean = reason?.trim() ?? ""
        if (!clean) return line
        return { ...line, paymentStatus: "retido", retentionReason: clean, paidAt: undefined }
      }
      if (status === "pago") {
        return { ...line, paymentStatus: "pago", retentionReason: undefined, paidAt: line.paidAt ?? HOJE }
      }
      return { ...line, paymentStatus: "pendente", retentionReason: undefined, paidAt: undefined }
    }),
  }
}

export function giveBaixa(db: DB, internId: string, date: string): DB {
  const ym = date.slice(0, 7)
  return {
    ...db,
    interns: db.interns.map((intern) =>
      intern.id === internId ? { ...intern, status: "baixa", baixaDate: date } : intern,
    ),
    lines: db.lines.filter((line) => {
      if (line.internId !== internId) return true
      if (line.competence <= ym) return true
      return line.paymentStatus !== "pendente"
    }),
  }
}

export function undoBaixa(db: DB, internId: string): DB {
  const interns = db.interns.map((intern) =>
    intern.id === internId ? { ...intern, status: "ativo" as const, baixaDate: undefined } : intern,
  )
  const intern = interns.find((item) => item.id === internId)
  if (!intern) return db
  const lines = [...db.lines]
  for (const ym of db.openedMonths) {
    if (!activeInMonth(intern, ym)) continue
    if (lines.some((line) => line.internId === intern.id && line.competence === ym)) continue
    lines.push(makeLine(intern, ym))
  }
  return { ...db, interns, lines }
}

export function moveInternClient(db: DB, internId: string, clientId: string, fromCompetence: string): DB {
  return {
    ...db,
    interns: db.interns.map((intern) => (intern.id === internId ? { ...intern, clientId } : intern)),
    lines: db.lines.map((line) =>
      line.internId === internId && line.competence >= fromCompetence ? { ...line, clientId } : line,
    ),
  }
}

export function repeatFixed(db: DB, ym: string): { db: DB; count: number } {
  const previous = shiftMonth(ym, -1)
  const existing = new Set(
    db.expenses.filter((expense) => expense.competence === ym && expense.fixed).map((expense) => expenseKey(expense)),
  )
  const copies = db.expenses.filter(
    (expense) => expense.competence === previous && expense.fixed && !existing.has(expenseKey(expense)),
  )
  if (copies.length === 0) return { db, count: 0 }
  return {
    count: copies.length,
    db: {
      ...db,
      expenses: [
        ...db.expenses,
        ...copies.map((expense) => ({
          id: `exp-${ym}-${expense.id}`,
          competence: ym,
          categoryId: expense.categoryId,
          description: expense.description,
          amount: expense.amount,
          status: "pendente" as const,
          fixed: true,
        })),
      ],
    },
  }
}

export function isMonthClosed(db: DB, ym: string): boolean {
  return db.closedMonths.includes(ym)
}

export function receiptStanding(received: number, due: number): "aberto" | "parcial" | "recebido" {
  if (received <= 0.009) return "aberto"
  if (due > 0 && received + 0.009 < due) return "parcial"
  return "recebido"
}

export function activeAllocations(db: DB, clientId?: string, ym?: string): Allocation[] {
  return db.allocations.filter((item) => {
    if (item.reversalOf || item.reversedAt) return false
    if (clientId && item.clientId !== clientId) return false
    if (ym && item.competence !== ym) return false
    return true
  })
}

export function unallocatedReceived(db: DB, clientId: string, ym: string): number {
  const receipt = db.receipts.find((item) => item.clientId === clientId && item.competence === ym)
  const received = receipt?.receivedAmount ?? 0
  const used = sum(activeAllocations(db, clientId, ym).map((item) => item.amount))
  return round2(Math.max(0, received - used))
}

export type BatchItem = { id: string; label: string; amount: number; why: string }

export function batchPreview(db: DB, clientId: string, ym: string): { eligible: BatchItem[]; excluded: BatchItem[] } {
  const eligible: BatchItem[] = []
  const excluded: BatchItem[] = []
  if (isMonthClosed(db, ym)) {
    excluded.push({ id: "mes", label: "Competência", amount: 0, why: "Mês fechado. A alocação não altera o fechamento." })
    return { eligible, excluded }
  }
  const client = db.clients.find((item) => item.id === clientId)
  const lines = db.lines.filter((line) => line.clientId === clientId && line.competence === ym)
  if (!client) return { eligible, excluded }
  const figures = clientMonthFigures(client.feeRule, lines)
  let room = unallocatedReceived(db, clientId, ym)
  const feeAllocated = sum(activeAllocations(db, clientId, ym).filter((item) => item.target === "taxa").map((item) => item.amount))
  const feeGap = round2(Math.max(0, figures.fee - feeAllocated))
  if (feeGap > 0 && room > 0) {
    const amount = round2(Math.min(feeGap, room))
    eligible.push({ id: "taxa", label: "Taxa de serviço", amount, why: "Cabe no recebimento que ainda não foi alocado." })
    room = round2(room - amount)
  } else if (feeGap > 0) {
    excluded.push({ id: "taxa", label: "Taxa de serviço", amount: feeGap, why: "Sem recebimento livre para alocar a taxa." })
  }
  for (const line of lines) {
    const intern = db.interns.find((item) => item.id === line.internId)
    const label = intern?.name ?? "Estagiário"
    const already = sum(
      activeAllocations(db, clientId, ym)
        .filter((item) => item.lineId === line.id)
        .map((item) => item.amount),
    )
    if (line.paymentStatus === "retido") {
      excluded.push({ id: line.id, label, amount: line.bolsa, why: "Retido. A bolsa fica em custódia e não quita o repasse." })
      continue
    }
    if (already >= line.bolsa - 0.009) {
      excluded.push({ id: line.id, label, amount: 0, why: "Já alocada." })
      continue
    }
    const gap = round2(line.bolsa - already)
    if (room <= 0) {
      excluded.push({ id: line.id, label, amount: gap, why: "Sem saldo recebido para esta bolsa." })
      continue
    }
    const amount = round2(Math.min(gap, room))
    eligible.push({ id: line.id, label, amount, why: "Bolsa pendente coberta pelo recebimento." })
    room = round2(room - amount)
  }
  return { eligible, excluded }
}

export function batchAllocate(db: DB, clientId: string, ym: string, today = HOJE): DB {
  const preview = batchPreview(db, clientId, ym)
  if (preview.eligible.length === 0) return db
  const allocations = [...db.allocations]
  for (const item of preview.eligible) {
    allocations.push({
      id: `al-${clientId}-${ym}-${item.id}-${allocations.length}`,
      clientId,
      competence: ym,
      target: item.id === "taxa" ? "taxa" : "bolsa",
      lineId: item.id === "taxa" ? undefined : item.id,
      amount: item.amount,
      createdAt: today,
      note: item.why,
    })
  }
  return { ...db, allocations }
}

export function reverseAllocation(db: DB, allocationId: string, reason: string, today = HOJE): DB {
  const clean = reason.trim()
  if (!clean) return db
  const original = db.allocations.find((item) => item.id === allocationId)
  if (!original || original.reversedAt || original.reversalOf) return db
  return {
    ...db,
    allocations: [
      ...db.allocations.map((item) => (item.id === allocationId ? { ...item, reversedAt: today, reversalReason: clean } : item)),
      {
        ...original,
        id: `al-estorno-${allocationId}`,
        amount: round2(-original.amount),
        createdAt: today,
        reversalOf: allocationId,
        note: clean,
        reversedAt: undefined,
        reversalReason: undefined,
      },
    ],
  }
}

export function recordCorrection(db: DB, lineId: string, bolsa: number, reason: string, today = HOJE): DB {
  const clean = reason.trim()
  const line = db.lines.find((item) => item.id === lineId)
  if (!line || !clean || !isMonthClosed(db, line.competence)) return db
  const intern = db.interns.find((item) => item.id === line.internId)
  return {
    ...db,
    lines: db.lines.map((item) => (item.id === lineId ? { ...item, bolsa } : item)),
    corrections: [
      ...db.corrections,
      {
        id: `cor-${lineId}-${db.corrections.length}`,
        competence: line.competence,
        lineId,
        internName: intern?.name ?? "Estagiário",
        reason: clean,
        before: line.bolsa.toFixed(2),
        after: bolsa.toFixed(2),
        createdAt: today,
      },
    ],
  }
}

export function approveCandidate(
  db: DB,
  offerId: string,
  applicantId: string,
): { ok: true; db: DB } | { ok: false; error: string } {
  const offer = db.offers.find((item) => item.id === offerId)
  const applicant = db.applicants.find((item) => item.id === applicantId)
  if (!offer || !applicant) return { ok: false, error: "Oferta ou candidato não encontrado." }
  if (db.interns.some((intern) => intern.originOfferId === offerId && intern.originApplicantId === applicantId)) {
    return { ok: false, error: "Esta candidatura já virou contrato ativo." }
  }
  const already = db.indications.find((item) => item.offerId === offerId && item.applicantId === applicantId && item.approved)
  if (already) return { ok: false, error: "Candidatura já aprovada. A ativação só acontece depois do TCE." }
  const indications = db.indications.some((item) => item.offerId === offerId && item.applicantId === applicantId)
    ? db.indications.map((item) =>
        item.offerId === offerId && item.applicantId === applicantId ? { ...item, approved: true } : item,
      )
    : [...db.indications, { id: `ind-${offerId}-${applicantId}`, offerId, applicantId, approved: true }]
  const approvedCount = indications.filter((item) => item.offerId === offerId && item.approved).length
  return {
    ok: true,
    db: {
      ...db,
      indications,
      offers: db.offers.map((item) =>
        item.id === offerId ? { ...item, stage: "aprovado", filled: Math.min(item.vacancies, approvedCount) } : item,
      ),
    },
  }
}

export function prepareContract(db: DB, offerId: string, applicantId: string): { ok: true; db: DB; contractId: string } | { ok: false; error: string } {
  const offer = db.offers.find((item) => item.id === offerId)
  const applicant = db.applicants.find((item) => item.id === applicantId)
  if (!offer || !applicant) return { ok: false, error: "Oferta ou candidato não encontrado." }
  const existing = db.contracts.find((item) => item.offerId === offerId && item.applicantId === applicantId)
  if (existing) return { ok: true, db, contractId: existing.id }
  const personId = applicant.personId ?? `p-${applicant.id}`
  const people = db.people.some((item) => item.id === personId)
    ? db.people
    : [...db.people, { id: personId, name: applicant.name, cpf: applicant.cpf ?? "", email: applicant.email, phone: applicant.phone }]
  const contractId = `tce-${offerId}-${applicantId}`
  const contract: Contract = {
    id: contractId,
    personId,
    offerId,
    applicantId,
    clientId: offer.clientId,
    enrollment: `MAT-${offerId}-${applicantId}`.toUpperCase(),
    plan: `Atividades de ${offer.course} conforme a vaga aprovada.`,
    parties: `Verde Integração de Estágios, concedente e ${applicant.name}.`,
    schedule: offer.schedule,
    insurance: "Apólice a informar",
    signatures: [
      { party: "Verde", signed: false },
      { party: "Concedente", signed: false },
      { party: "Estudante", signed: false },
    ],
    startDate: "2027-01-12",
    endDate: addMonths("2027-01-12", 12),
    bolsa: offer.bolsa,
    status: "formalizacao",
  }
  return { ok: true, contractId, db: { ...db, people, contracts: [...db.contracts, contract] } }
}

export function signContract(db: DB, contractId: string, party: string, today = HOJE): DB {
  return {
    ...db,
    contracts: db.contracts.map((contract) => {
      if (contract.id !== contractId) return contract
      const signatures = contract.signatures.map((item) =>
        item.party === party ? { ...item, signed: true, signedAt: today } : item,
      )
      const complete = signatures.every((item) => item.signed)
      const status = contract.status === "ativo" || contract.status === "encerrado" ? contract.status : complete ? "assinado" : "formalizacao"
      return { ...contract, signatures, status }
    }),
  }
}

export function activateContract(
  db: DB,
  contractId: string,
): { ok: true; db: DB; internId: string; months: string[] } | { ok: false; error: string } {
  const contract = db.contracts.find((item) => item.id === contractId)
  if (!contract) return { ok: false, error: "TCE não encontrado." }
  if (contract.signatures.some((item) => !item.signed) || contract.status === "formalizacao" || contract.status === "rascunho") {
    return { ok: false, error: "Falta assinatura. O contrato permanece em formalização." }
  }
  if (contract.status === "ativo" && contract.internId) return { ok: false, error: "Contrato já está ativo." }
  const startMonth = contract.startDate.slice(0, 7)
  if (isMonthClosed(db, startMonth)) return { ok: false, error: "A competência de início está fechada e não muda." }
  const base = db.openedMonths.includes(startMonth) || !(MONTHS as readonly string[]).includes(startMonth) ? db : withCompetenceOpened(db, startMonth)
  const applicant = base.applicants.find((item) => item.id === contract.applicantId)
  const person = base.people.find((item) => item.id === contract.personId)
  const internId = contract.internId ?? `e-${contract.id}`
  const existing = base.interns.find((item) => item.id === internId)
  const intern: Intern = existing ?? {
    id: internId,
    name: person?.name ?? applicant?.name ?? "Estagiário",
    clientId: contract.clientId,
    course: db.offers.find((item) => item.id === contract.offerId)?.course ?? "",
    institution: applicant?.institution ?? "",
    phone: person?.phone ?? "",
    defaultBolsa: contract.bolsa,
    bank: "",
    agency: "",
    account: "",
    pixKey: "",
    entryDate: contract.startDate,
    endDate: contract.endDate,
    status: "ativo",
    recesso: { status: "sem_recesso" },
    originOfferId: contract.offerId,
    originApplicantId: contract.applicantId,
    personId: contract.personId,
    contractId: contract.id,
  }
  const months: string[] = []
  const lines = [...base.lines]
  for (const ym of base.openedMonths) {
    if (ym < startMonth || isMonthClosed(db, ym)) continue
    if (!activeInMonth(intern, ym)) continue
    if (lines.some((line) => line.internId === intern.id && line.competence === ym)) continue
    lines.push(makeLine(intern, ym))
    months.push(ym)
  }
  return {
    ok: true,
    internId,
    months,
    db: {
      ...base,
      interns: existing ? base.interns.map((item) => (item.id === internId ? { ...intern, status: "ativo", contractId: contract.id } : item)) : [...base.interns, intern],
      lines,
      contracts: base.contracts.map((item) => (item.id === contractId ? { ...item, status: "ativo", internId } : item)),
      openedMonths: base.openedMonths,
    },
  }
}

export type ContractAlert = "vence_em_breve" | "vencido"
export type RecessoTiming = "agora" | "em_breve"

export function contractAlert(intern: Pick<Intern, "status" | "endDate">, hoje = HOJE): ContractAlert | null {
  if (intern.status !== "ativo") return null
  if (intern.endDate < hoje) return "vencido"
  if (daysBetween(hoje, intern.endDate) <= 45) return "vence_em_breve"
  return null
}

export function recessoDue(entryDate: string): string {
  return addMonths(entryDate, 12)
}

export function needsRecessoPlan(intern: Pick<Intern, "status" | "entryDate" | "recesso">, hoje = HOJE): boolean {
  if (intern.status !== "ativo") return false
  if (intern.recesso.status !== "sem_recesso") return false
  return recessoDue(intern.entryDate) <= addDays(hoje, 60)
}

export function recessoTiming(recesso: Recesso, hoje = HOJE): RecessoTiming | null {
  if ((recesso.status === "em_recesso" || recesso.status === "agendado") && recesso.start && recesso.end) {
    if (recesso.start <= hoje && hoje <= recesso.end) return "agora"
    if (recesso.start > hoje && recesso.start <= addDays(hoje, 30)) return "em_breve"
  }
  if (recesso.status === "em_recesso") return "agora"
  return null
}

function expenseKey(expense: Pick<Expense, "categoryId" | "description">): string {
  return `${expense.categoryId}|${expense.description}`
}

function parseLocal(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number)
  return new Date(year, month - 1, day)
}

function toIso(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}
