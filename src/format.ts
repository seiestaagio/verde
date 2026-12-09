import type { FeeRule } from "./types"

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function brl(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

export function formatPlain(value: number): string {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function parseBrl(input: string): number | null {
  const text = input.trim().replace(/\s/g, "").replace(/^R\$\s?/, "")
  if (!text) return null
  const normalized = text.includes(",") ? text.replace(/\./g, "").replace(",", ".") : text
  const value = Number(normalized)
  if (!Number.isFinite(value)) return null
  return value
}

export function brDate(iso?: string): string {
  if (!iso) return "—"
  const [year, month, day] = iso.split("-")
  if (!year || !month || !day) return iso
  return `${day}/${month}/${year}`
}

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
]

export function monthLabel(ym: string): string {
  const [year, month] = ym.split("-").map(Number)
  const name = MONTH_NAMES[month - 1] ?? ym
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`
}

export function monthShort(ym: string): string {
  const [year, month] = ym.split("-").map(Number)
  const name = MONTH_NAMES[month - 1] ?? ym
  return `${name.slice(0, 3)}/${year}`
}

export function competenceSlash(ym: string): string {
  const [year, month] = ym.split("-")
  return `${month}/${year}`
}

export function feeFormula(rule: FeeRule, bolsa: number, count: number, fee: number): string {
  if (count === 0) return "Sem estagiário neste mês, a taxa fica zerada."
  if (rule.type === "percent") return `${formatPlain(rule.percent)}% × ${brl(bolsa)} em bolsas = ${brl(fee)}. Retidos entram na conta.`
  return `${brl(rule.amount)} × ${count} estagiários = ${brl(fee)}. Retidos entram na conta.`
}

export function ruleLabel(rule: FeeRule): string {
  if (rule.type === "percent") return `${formatPlain(rule.percent)}% da bolsa`
  return `${brl(rule.amount)} por estagiário`
}

export function norm(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
}

export function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`
}

export function maskPix(key: string, reveal: boolean): string {
  if (!key) return ""
  if (reveal) return key
  if (key.length <= 4) return "••••"
  return `•••• ${key.slice(-4)}`
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

export function sum(values: number[]): number {
  return round2(values.reduce((total, value) => total + value, 0))
}
