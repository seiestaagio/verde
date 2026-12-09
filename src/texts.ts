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
  receipt: "aberto" | "parcial" | "recebido"
  receivedAt?: string
  receivedAmount?: number
  retainedCount: number
}): string {
  const receipt =
    input.receipt === "recebido"
      ? `Recebido${input.receivedAt ? ` em ${input.receivedAt.split("-").reverse().join("/")}` : ""}`
      : input.receipt === "parcial"
        ? `Parcial: ${brl(input.receivedAmount ?? 0)} de ${brl(input.total)}. Residual ${brl(input.total - (input.receivedAmount ?? 0))}.`
        : "Em aberto"
  const retained = input.retainedCount === 0 ? "Retidos: nenhum." : `Retidos: ${input.retainedCount}. O motivo fica na planilha.`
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
    retained,
    "",
    "As bolsas não entram na receita nem na despesa da Verde. Este resumo não traz chave, banco nem o motivo de cada retido.",
  ].join("\n")
}

export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(csvCell).join(";")).join("\r\n")
}

function csvCell(value: string): string {
  if (/[";\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}
