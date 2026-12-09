import { describe, expect, it } from "vitest"
import {
  activateContract,
  activeInMonth,
  addMonths,
  approveCandidate,
  batchPreview,
  clientMonthFigures,
  companyResult,
  daysBetween,
  giveBaixa,
  prepareContract,
  repeatFixed,
  reverseAllocation,
  withCompetenceOpened,
} from "./domain"
import { buildSeed } from "./sample"
import { invoiceSummary } from "./texts"
import { resultFor } from "./selectors"

describe("taxa e resultado", () => {
  it("cobra percentual e valor fixo inclusive sobre retido", () => {
    const percent = clientMonthFigures({ type: "percent", percent: 10 }, [
      { bolsa: 1000, paymentStatus: "pago" },
      { bolsa: 1500, paymentStatus: "retido" },
    ])
    expect(percent.fee).toBe(250)
    expect(percent.total).toBe(2750)
    expect(percent.retainedBolsa).toBe(1500)

    const fixed = clientMonthFigures({ type: "fixed", amount: 180 }, [
      { bolsa: 1000, paymentStatus: "pago" },
      { bolsa: 1200, paymentStatus: "pendente" },
      { bolsa: 900, paymentStatus: "retido" },
    ])
    expect(fixed.fee).toBe(540)
    expect(fixed.count).toBe(3)
  })

  it("fecha o centavo da taxa percentual na última linha", () => {
    const figures = clientMonthFigures({ type: "percent", percent: 10 }, [
      { bolsa: 100.33, paymentStatus: "pago" },
      { bolsa: 100.33, paymentStatus: "pago" },
    ])
    expect(figures.fee).toBe(20.07)
    expect(figures.shares.reduce((total, share) => total + share, 0)).toBeCloseTo(20.07, 2)
  })

  it("deixa a bolsa fora do resultado e separa competência de caixa", () => {
    const result = companyResult({
      clients: [{ id: "a", feeRule: { type: "percent", percent: 10 } }],
      lines: [
        { clientId: "a", bolsa: 1000, paymentStatus: "retido" },
        { clientId: "a", bolsa: 1000, paymentStatus: "pendente" },
      ],
      receipts: [{ clientId: "a", status: "aberto" }],
      extras: [
        { amount: 100, status: "recebido" },
        { amount: 50, status: "previsto" },
      ],
      expenses: [
        { amount: 80, status: "pago" },
        { amount: 40, status: "pendente" },
      ],
    })
    expect(result.feeExpected).toBe(200)
    expect(result.feeReceived).toBe(0)
    expect(result.feesToReceive).toBe(200)
    expect(result.resultCompetence).toBe(230)
    expect(result.resultCash).toBe(20)
    expect(result.bolsaRetida).toBe(1000)
    expect(result.resultCompetence).toBeLessThan(result.bolsaTotal)
  })
})

describe("competência", () => {
  it("calcula prazo, recesso de 12 meses e presença no mês", () => {
    expect(addMonths("2026-12-09", 12)).toBe("2027-12-09")
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28")
    expect(daysBetween("2026-12-09", "2027-01-16")).toBe(38)
    expect(activeInMonth({ entryDate: "2026-01-10", endDate: "2026-12-01", status: "ativo" }, "2026-12")).toBe(true)
    expect(activeInMonth({ entryDate: "2026-01-10", endDate: "2026-12-01", status: "ativo" }, "2027-01")).toBe(false)
    expect(
      activeInMonth(
        { entryDate: "2025-03-01", endDate: "2027-08-20", status: "baixa", baixaDate: "2026-10-31" },
        "2026-11",
      ),
    ).toBe(false)
    expect(
      activeInMonth(
        { entryDate: "2025-03-01", endDate: "2027-08-20", status: "baixa", baixaDate: "2026-11-20" },
        "2026-11",
      ),
    ).toBe(true)
  })

  it("abre o mês seguinte com bolsa padrão e não mexe no histórico", () => {
    const seed = buildSeed()
    const december = seed.lines.filter((line) => line.competence === "2026-12").length
    const opened = withCompetenceOpened(seed, "2027-01")
    const january = opened.lines.filter((line) => line.competence === "2027-01")
    expect(opened.openedMonths).toContain("2027-01")
    expect(january.length).toBeGreaterThan(150)
    expect(january.every((line) => line.paymentStatus === "pendente")).toBe(true)
    expect(opened.lines.filter((line) => line.competence === "2026-12")).toHaveLength(december)
    const sample = january[0]
    const intern = opened.interns.find((item) => item.id === sample.internId)
    expect(sample.bolsa).toBe(intern?.defaultBolsa)
    expect(withCompetenceOpened(opened, "2027-01")).toBe(opened)
  })

  it("dá baixa sem apagar mês passado e repete despesa fixa", () => {
    const seed = buildSeed()
    const intern = seed.interns.find((item) => item.status === "ativo" && item.clientId === "c01")
    expect(intern).toBeTruthy()
    const past = seed.lines.filter((line) => line.internId === intern!.id && line.competence < "2026-12")
    const after = giveBaixa(seed, intern!.id, "2026-12-09")
    expect(after.interns.find((item) => item.id === intern!.id)?.status).toBe("baixa")
    expect(after.lines.filter((line) => line.internId === intern!.id && line.competence === "2026-11")).toHaveLength(
      past.filter((line) => line.competence === "2026-11").length,
    )
    const opened = withCompetenceOpened(after, "2027-01")
    expect(opened.lines.some((line) => line.internId === intern!.id && line.competence === "2027-01")).toBe(false)

    const repeated = repeatFixed(opened, "2027-01")
    expect(repeated.count).toBeGreaterThan(0)
    expect(repeated.db.expenses.filter((expense) => expense.competence === "2027-01").every((expense) => expense.status === "pendente")).toBe(true)
    expect(repeatFixed(repeated.db, "2027-01").count).toBe(0)
  })
})

describe("dados de exemplo", () => {
  const db = buildSeed()

  it("tem muitos clientes e alguns com dezenas de estagiários", () => {
    expect(db.clients).toHaveLength(22)
    expect(db.interns.length).toBeGreaterThan(200)
    const aurora = db.interns.filter((intern) => intern.clientId === "c01")
    const hospital = db.interns.filter((intern) => intern.clientId === "c02")
    expect(aurora.length).toBe(40)
    expect(hospital.length).toBe(34)
    expect(db.lines.filter((line) => line.paymentStatus === "retido").every((line) => line.retentionReason)).toBe(true)
    expect(db.openedMonths).not.toContain("2027-01")
    expect(db.lines.some((line) => line.clientId === "c21" && line.competence === "2026-12")).toBe(false)
    expect(db.receipts.find((receipt) => receipt.clientId === "c02" && receipt.competence === "2026-12")?.status).toBe("parcial")
    expect(db.closedMonths).toContain("2026-09")
    expect(db.corrections.some((item) => item.competence === "2026-09" && item.reason.length > 0)).toBe(true)
    expect(db.statements.some((item) => item.status === "diferenca")).toBe(true)
    expect(db.statements.some((item) => item.status === "devolvido")).toBe(true)
    expect(db.applicants.some((item) => item.duplicateOf)).toBe(true)
  })

  it("não mistura bolsa no resultado de dezembro", () => {
    const result = resultFor(db, "2026-12")
    expect(result.bolsaTotal).toBeGreaterThan(result.feeExpected * 3)
    expect(result.resultCompetence).toBeCloseTo(
      result.feeExpected + result.extraExpected - result.expenseExpected,
      2,
    )
    expect(result.feesToReceive).toBeGreaterThan(0)
    expect(result.bolsaRetida).toBeGreaterThan(0)
    expect(result.bolsaPendente).toBeGreaterThan(0)
  })
})

describe("aprovação e resumo", () => {
  it("aprova a candidatura sem ativar o estagiário", () => {
    const seed = buildSeed()
    const before = seed.interns.length
    const approved = approveCandidate(seed, "o07", "a01")
    expect(approved.ok).toBe(true)
    if (!approved.ok) return
    expect(approved.db.interns).toHaveLength(before)
    expect(approved.db.indications.some((item) => item.offerId === "o07" && item.applicantId === "a01" && item.approved)).toBe(true)
    const draft = prepareContract(approved.db, "o07", "a01")
    expect(draft.ok).toBe(true)
    if (!draft.ok) return
    expect(draft.db.contracts.find((item) => item.id === draft.contractId)?.status).toBe("formalizacao")
    expect(activateContract(draft.db, draft.contractId).ok).toBe(false)
  })

  it("não deixa a ativação mexer num mês fechado e exclui retido da alocação", () => {
    const seed = buildSeed()
    const ready = seed.contracts.find((item) => item.id === "tce-pronto")
    expect(ready?.status).toBe("assinado")
    const activated = activateContract(seed, "tce-pronto")
    expect(activated.ok).toBe(true)
    if (!activated.ok) return
    expect(activated.months).toContain("2027-01")
    expect(activated.months).not.toContain("2026-09")
    expect(activated.db.lines.some((line) => line.internId === activated.internId && line.competence === "2026-09")).toBe(false)
    const preview = batchPreview(seed, "c02", "2026-12")
    expect(preview.excluded.some((item) => item.why.toLowerCase().includes("custódia") || item.why.toLowerCase().includes("retido"))).toBe(true)
    const original = seed.allocations.find((item) => item.reversedAt)
    expect(original).toBeTruthy()
    const reversed = reverseAllocation(seed, original!.id, "teste")
    expect(reversed.allocations.filter((item) => item.reversalOf === original!.id || item.id === original!.id).length).toBeGreaterThan(0)
  })

  it("escreve o resumo sem tratar bolsa como receita", () => {
    const text = invoiceSummary({
      clientName: "Rede Mercantil Aurora",
      cnpj: "00.000.000/0001-00",
      competence: "2026-12",
      count: 2,
      bolsa: 2000,
      fee: 240,
      total: 2240,
      rule: { type: "percent", percent: 12 },
      receipt: "parcial",
      receivedAmount: 1000,
      retainedCount: 1,
    })
    expect(text).toContain("Taxa de serviço")
    expect(text).toContain("Total a receber")
    expect(text).toContain("não entram na receita")
    expect(text).toContain("Retidos: 1")
    expect(text.toLowerCase()).not.toContain("folha de ponto")
    expect(text.toLowerCase()).not.toContain("pix")
    expect(text.toLowerCase()).not.toContain("receita de bolsa")
  })
})
