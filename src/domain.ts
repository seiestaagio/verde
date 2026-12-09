import { round2, sum } from "./format"
import type {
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
  receipts: { clientId: string; status: "aberto" | "recebido" }[]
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

export function approveCandidate(
  db: DB,
  offerId: string,
  applicantId: string,
  entryDate: string,
): { ok: true; db: DB; internId: string; months: string[] } | { ok: false; error: string } {
  const offer = db.offers.find((item) => item.id === offerId)
  const applicant = db.applicants.find((item) => item.id === applicantId)
  if (!offer || !applicant) return { ok: false, error: "Oferta ou candidato não encontrado." }
  if (offer.filled >= offer.vacancies) return { ok: false, error: "As vagas desta oferta já foram preenchidas." }
  if (db.interns.some((intern) => intern.originOfferId === offerId && intern.originApplicantId === applicantId)) {
    return { ok: false, error: "Este candidato já foi aprovado nesta oferta." }
  }
  const internId = `e-${offerId}-${applicantId}`
  const intern: Intern = {
    id: internId,
    name: applicant.name,
    clientId: offer.clientId,
    course: offer.course,
    institution: applicant.institution,
    phone: applicant.phone,
    defaultBolsa: offer.bolsa,
    bank: "",
    agency: "",
    account: "",
    pixKey: "",
    entryDate,
    endDate: addMonths(entryDate, 12),
    status: "ativo",
    recesso: { status: "sem_recesso" },
    originOfferId: offerId,
    originApplicantId: applicantId,
  }
  const months: string[] = []
  const lines = [...db.lines]
  for (const ym of db.openedMonths) {
    if (!activeInMonth(intern, ym)) continue
    lines.push(makeLine(intern, ym))
    months.push(ym)
  }
  const indications = db.indications.some((item) => item.offerId === offerId && item.applicantId === applicantId)
    ? db.indications
    : [...db.indications, { id: `ind-${offerId}-${applicantId}`, offerId, applicantId }]
  return {
    ok: true,
    internId,
    months,
    db: {
      ...db,
      interns: [...db.interns, intern],
      lines,
      indications,
      offers: db.offers.map((item) =>
        item.id === offerId ? { ...item, filled: item.filled + 1, stage: "aprovado" } : item,
      ),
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
