import { brl, competenceSlash, ruleLabel } from "./format"
import type { FeeRule } from "./types"

export function invoiceSummary(input: {
  clientName: string
  cnpj: string
  competence: string
  count: number
  bolsa: number
  fee: number
  total: number
  rule: FeeRule
  receipt: "aberto" | "recebido"
  receivedAt?: string
  retained: { name: string; reason: string; bolsa: number }[]
}): string {
  const receipt =
    input.receipt === "recebido"
      ? `Recebido${input.receivedAt ? ` em ${input.receivedAt.split("-").reverse().join("/")}` : ""}`
      : "Em aberto"
  const retained =
    input.retained.length === 0
      ? "Retidos: nenhum."
      : [
          `Retidos (${input.retained.length}) — a bolsa continua no total e fica em custódia:`,
          ...input.retained.map((item) => `- ${item.name} — ${item.reason} — ${brl(item.bolsa)}`),
        ].join("\n")
  return [
    `*Verde — competência ${competenceSlash(input.competence)}*`,
    `Cliente: ${input.clientName}`,
    `CNPJ: ${input.cnpj}`,
    "",
    `Estagiários: ${input.count}`,
    `Bolsas: ${brl(input.bolsa)}`,
    `Taxa de serviço (${ruleLabel(input.rule)}): ${brl(input.fee)}`,
    `*Total a receber: ${brl(input.total)}*`,
    "",
    `Recebimento: ${receipt}`,
    "",
    retained,
    "",
    "As bolsas não entram na receita nem na despesa da Verde. A taxa é o serviço. Estagiário retido segue no total.",
  ].join("\n")
}

export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(csvCell).join(";")).join("\r\n")
}

function csvCell(value: string): string {
  if (/[";\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}
