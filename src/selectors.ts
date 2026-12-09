import { activeAllocations, companyResult, contractAlert, needsRecessoPlan, recessoDue, recessoTiming } from "./domain"
import { norm, round2, sum } from "./format"
import type { Client, DB, Intern, PaymentStatus, RepasseLine } from "./types"
import type { ClientFigures } from "./domain"
import { clientMonthFigures } from "./domain"

export type ClientSummary = ClientFigures & {
  client: Client
  receipt: "aberto" | "parcial" | "recebido"
  receivedAmount: number
  receivedAt?: string
}

export type LineView = {
  line: RepasseLine
  intern: Intern
  client: Client
  feeShare: number
}

export type PersonAlert = {
  intern: Intern
  clientName: string
  detail: string
}

export function monthMoney(db: DB, ym: string) {
  const result = resultFor(db, ym)
  const allocations = activeAllocations(db).filter((item) => item.competence === ym)
  const lines = new Map(db.lines.map((line) => [line.id, line]))
  const feeAlloc = sum(allocations.filter((item) => item.target === "taxa").map((item) => item.amount))
  const thirdParty = sum(
    allocations
      .filter((item) => {
        if (item.target === "custodia") return true
        if (item.target !== "bolsa" || !item.lineId) return false
        return lines.get(item.lineId)?.paymentStatus !== "pago"
      })
      .map((item) => item.amount),
  )
  return {
    generated: result.resultCompetence,
    cashIn: round2(feeAlloc + result.extraReceived - result.expensePaid),
    thirdParty,
    feeAlloc,
    result,
  }
}

export function custodyAfterBaixa(db: DB) {
  const interns = new Map(db.interns.map((intern) => [intern.id, intern]))
  const clients = new Map(db.clients.map((client) => [client.id, client.name]))
  return db.lines
    .filter((line) => line.paymentStatus === "retido" && interns.get(line.internId)?.status === "baixa")
    .map((line) => ({
      line,
      name: interns.get(line.internId)?.name ?? "Estagiário",
      clientName: clients.get(line.clientId) ?? "Cliente",
    }))
}

export function resultFor(db: DB, ym: string) {
  return companyResult({
    clients: db.clients,
    lines: db.lines.filter((line) => line.competence === ym),
    receipts: db.receipts.filter((receipt) => receipt.competence === ym),
    extras: db.extras.filter((extra) => extra.competence === ym),
    expenses: db.expenses.filter((expense) => expense.competence === ym),
  })
}

export function clientSummaries(db: DB, ym: string): ClientSummary[] {
  const lines = db.lines.filter((line) => line.competence === ym)
  const receipts = new Map(db.receipts.filter((receipt) => receipt.competence === ym).map((receipt) => [receipt.clientId, receipt]))
  return db.clients
    .map((client) => {
      const figures = clientMonthFigures(
        client.feeRule,
        lines.filter((line) => line.clientId === client.id),
      )
      const receipt = receipts.get(client.id)
      return {
        client,
        ...figures,
        receipt: receipt?.status ?? "aberto",
        receivedAmount: receipt?.receivedAmount ?? (receipt?.status === "recebido" ? figures.total : 0),
        receivedAt: receipt?.receivedAt,
      }
    })
    .sort((a, b) => b.total - a.total || a.client.name.localeCompare(b.client.name, "pt-BR"))
}

export function sheetLines(db: DB, clientId: string, ym: string): LineView[] {
  const client = db.clients.find((item) => item.id === clientId)
  if (!client) return []
  const interns = new Map(db.interns.map((intern) => [intern.id, intern]))
  const lines = db.lines
    .filter((line) => line.clientId === clientId && line.competence === ym && interns.has(line.internId))
    .sort((a, b) => interns.get(a.internId)!.name.localeCompare(interns.get(b.internId)!.name, "pt-BR"))
  const figures = clientMonthFigures(client.feeRule, lines)
  return lines.map((line, index) => ({
    line,
    intern: interns.get(line.internId)!,
    client,
    feeShare: figures.shares[index] ?? 0,
  }))
}

export type RepasseRow = {
  line: RepasseLine
  internName: string
  clientId: string
  clientName: string
}

export function repasseRows(db: DB, ym: string, status: PaymentStatus): RepasseRow[] {
  const interns = new Map(db.interns.map((intern) => [intern.id, intern]))
  const clients = new Map(db.clients.map((client) => [client.id, client.name]))
  return db.lines
    .filter((line) => line.competence === ym && line.paymentStatus === status)
    .map((line) => ({
      line,
      internName: interns.get(line.internId)?.name ?? "Estagiário",
      clientId: line.clientId,
      clientName: clients.get(line.clientId) ?? "Cliente",
    }))
    .sort((a, b) => a.clientName.localeCompare(b.clientName, "pt-BR") || a.internName.localeCompare(b.internName, "pt-BR"))
}

export function advancedRepasses(db: DB, ym: string): number {
  const openClients = new Set(
    db.receipts.filter((receipt) => receipt.competence === ym && receipt.status !== "recebido").map((receipt) => receipt.clientId),
  )
  return db.lines.filter((line) => line.competence === ym && line.paymentStatus === "pago" && openClients.has(line.clientId)).length
}

export function contractAlerts(db: DB): PersonAlert[] {
  return db.interns
    .map((intern) => {
      const kind = contractAlert(intern)
      if (!kind) return null
      const clientName = db.clients.find((client) => client.id === intern.clientId)?.name ?? "Cliente"
      return {
        intern,
        clientName,
        detail: kind === "vencido" ? "Contrato vencido" : "Encerra em até 45 dias",
      }
    })
    .filter((item): item is PersonAlert => item !== null)
    .sort((a, b) => a.intern.endDate.localeCompare(b.intern.endDate))
}

export function recessoAlerts(db: DB): PersonAlert[] {
  return db.interns
    .filter((intern) => needsRecessoPlan(intern))
    .map((intern) => ({
      intern,
      clientName: db.clients.find((client) => client.id === intern.clientId)?.name ?? "Cliente",
      detail: `Direito a partir de ${recessoDue(intern.entryDate)}`,
    }))
    .sort((a, b) => recessoDue(a.intern.entryDate).localeCompare(recessoDue(b.intern.entryDate)))
}

export function recessoCalendar(db: DB): PersonAlert[] {
  return db.interns
    .map((intern) => {
      const timing = recessoTiming(intern.recesso)
      if (!timing || intern.status !== "ativo") return null
      return {
        intern,
        clientName: db.clients.find((client) => client.id === intern.clientId)?.name ?? "Cliente",
        detail: timing === "agora" ? "Em recesso agora" : "Recesso agendado nos próximos 30 dias",
      }
    })
    .filter((item): item is PersonAlert => item !== null)
    .sort((a, b) => (a.intern.recesso.start ?? "").localeCompare(b.intern.recesso.start ?? ""))
}

export function monthSeries(db: DB): { ym: string; competence: number; cash: number }[] {
  return db.openedMonths
    .slice()
    .sort()
    .map((ym) => {
      const result = resultFor(db, ym)
      return { ym, competence: result.resultCompetence, cash: result.resultCash }
    })
}

export function matchesQuery(values: string[], query: string): boolean {
  const needle = norm(query.trim())
  if (!needle) return true
  return norm(values.join(" ")).includes(needle)
}
