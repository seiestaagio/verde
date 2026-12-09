import { round2, sum } from "./format"
import type { BoletoMode, Client, DB, DueRule, FeeKind, FolhaLine, Intern, PixLine, UnitId } from "./types"

export const HOJE = "2026-03-30"
export const CURRENT_MONTH = "2026-01"
export const MONTHS = ["2025-12", "2026-01", "2026-02"] as const
export const SALARIO_MINIMO = 1621
export const ISS = 0.02

export function pisoDaCompetencia(ym: string): number {
  return ym <= "2025-12" ? 135.07 : 145.89
}

export function taxaDaLinha(fee: FeeKind, amount: number | undefined, ym: string, forcada?: number): number {
  if (forcada !== undefined) return forcada
  if (fee === "fixa") return amount ?? 0
  return pisoDaCompetencia(ym)
}

export function receberBolsa(bolsaCheia: number, dias: number): number {
  return round2((bolsaCheia * dias) / 30)
}

export function descansoRemunerado(bolsaCheia: number, diasFerias: number): number {
  return round2((bolsaCheia * diasFerias) / 360)
}

export function issDaTaxa(taxa: number, retido: boolean): number {
  return retido ? round2(taxa * ISS) : 0
}

export function partilhaTaxa(unit: UnitId, taxa: number): { unidade: number; matriz: number; regra: string } {
  if (unit === "patos") {
    const unidade = round2(taxa * 0.4)
    return { unidade, matriz: round2(taxa - unidade), regra: "40% Olivet / 60% SEI, só sobre a taxa" }
  }
  if (unit === "contagem") {
    const unidade = round2(taxa * 0.2)
    return {
      unidade,
      matriz: round2(taxa - unidade),
      regra: "Leitura de janeiro/2026: 20% UCS / 80% SEI. Uma linha não fecha a regra.",
    }
  }
  return { unidade: 0, matriz: taxa, regra: "Matriz. A taxa fica na SEI, depois do ISS." }
}

export type LinhaConta = {
  line: FolhaLine
  intern: Intern
  receber: number
  descanso: number
  taxa: number
  total: number
}

export function contarLinha(client: Client, intern: Intern, line: FolhaLine): LinhaConta {
  const receber = receberBolsa(intern.bolsaCheia, line.dias)
  const descanso = descansoRemunerado(intern.bolsaCheia, line.diasFerias)
  const taxa = taxaDaLinha(client.fee, client.feeAmount, line.competence, line.taxaForcada)
  return { line, intern, receber, descanso, taxa, total: round2(receber + descanso + taxa) }
}

export type FechamentoCliente = {
  client: Client
  linhas: LinhaConta[]
  bolsa: number
  taxa: number
  iss: number
  cobrar: number
  unidade: number
  matriz: number
}

export function fecharCliente(db: DB, client: Client, ym: string): FechamentoCliente {
  const linhas = db.lines
    .filter((line) => line.clientId === client.id && line.competence === ym)
    .map((line) => {
      const intern = db.interns.find((item) => item.id === line.internId)
      if (!intern) return null
      return contarLinha(client, intern, line)
    })
    .filter((item): item is LinhaConta => item !== null)
  const bolsa = sum(linhas.map((item) => item.receber + item.descanso))
  const taxa = sum(linhas.map((item) => item.taxa))
  const iss = issDaTaxa(taxa, client.issRetido)
  const split = partilhaTaxa(client.unit, taxa)
  return {
    client,
    linhas,
    bolsa,
    taxa,
    iss,
    cobrar: round2(bolsa + taxa - iss),
    unidade: split.unidade,
    matriz: round2(split.matriz - (client.unit === "matriz" ? iss : 0)),
  }
}

export function fecharMes(db: DB, ym: string): FechamentoCliente[] {
  return db.clients
    .map((client) => fecharCliente(db, client, ym))
    .filter((item) => item.linhas.length > 0)
}

export function proximoMes(ym: string): string {
  const [year, month] = ym.split("-").map(Number)
  const date = new Date(year, month, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
}

export function vencimentoBoleto(ym: string, rule: DueRule): string {
  const next = proximoMes(ym)
  if (rule === "dia-8") return `${next}-08`
  if (rule === "terceiro-util") return `${next}-06`
  return `${next}-02`
}

export function pastaPix(ym: string): string {
  return proximoMes(ym)
}

export function pixBloqueado(line: PixLine): boolean {
  return Boolean(line.pendencia) && !line.regularizedOn
}

export function boletosDoCliente(mode: BoletoMode, bolsa: number, taxa: number, iss: number): { kind: "unico" | "bolsa" | "taxa"; amount: number; note: string }[] {
  if (mode === "separado") {
    return [
      { kind: "bolsa", amount: bolsa, note: "Bolsa-auxílio isenta de nota fiscal." },
      { kind: "taxa", amount: round2(taxa - iss), note: "A NFS-e cobre só este valor." },
    ]
  }
  return [{ kind: "unico", amount: round2(bolsa + taxa - iss), note: "Um boleto. A nota, mesmo assim, é só da taxa." }]
}

export function notaDaTaxa(taxa: number, retido: boolean): { service: number; iss: number; liquido: number } {
  const iss = issDaTaxa(taxa, retido)
  return { service: taxa, iss, liquido: round2(taxa - iss) }
}
