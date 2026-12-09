import { clientMonthFigures } from "./domain"
import { round2 } from "./format"
import type { Allocation, Contract, DB, Person, StatementLine } from "./types"

export function applySimulation(db: DB): DB {
  const people: Person[] = db.interns.map((intern) => ({
    id: `p-${intern.id}`,
    name: intern.name,
    cpf: cpfFrom(intern.id),
    email: emailFrom(intern.name, intern.id),
    phone: intern.phone,
  }))
  for (const applicant of db.applicants) {
    people.push({
      id: `p-${applicant.id}`,
      name: applicant.name,
      cpf: cpfFrom(applicant.id),
      email: applicant.email,
      phone: applicant.phone,
    })
  }

  const interns = db.interns.map((intern) => ({ ...intern, personId: `p-${intern.id}` }))
  const applicants = db.applicants.map((applicant) => ({
    ...applicant,
    personId: `p-${applicant.id}`,
    cpf: cpfFrom(applicant.id),
  }))

  const duplicate = applicants.find((item) => item.id === "a04")
  if (duplicate) {
    applicants.push({
      ...duplicate,
      id: "a25",
      personId: "p-a25",
      email: duplicate.email,
      cpf: duplicate.cpf,
      duplicateOf: "a04",
      name: duplicate.name,
    })
    people.push({
      id: "p-a25",
      name: duplicate.name,
      cpf: duplicate.cpf ?? cpfFrom("a04"),
      email: duplicate.email,
      phone: duplicate.phone,
    })
  }

  const indications = db.indications.map((item) => ({ ...item }))
  indications.push({ id: "ind-two-offers", offerId: "o04", applicantId: "a03" })

  const documents = db.offers.map((offer) => ({
    id: `doc-${offer.id}`,
    offerId: offer.id,
    title: "Ofício de abertura de vaga",
    filename: `oficio-${offer.id}.pdf`,
    receivedAt: offer.receivedAt,
    note: "Documento que o cliente enviou para iniciar a seleção. Não é nota fiscal.",
  }))

  const padaria = interns.find((intern) => intern.clientId === "c21")
  const aurora = interns.find((intern) => intern.clientId === "c01" && intern.status === "ativo")
  const lines = db.lines.map((line) => ({ ...line }))
  if (padaria) {
    const old = lines.find((line) => line.internId === padaria.id && line.competence === "2026-10")
    if (old) {
      old.paymentStatus = "retido"
      old.retentionReason = "Folha de ponto não enviada"
      old.paidAt = undefined
    }
  }

  const hospitalPending = lines.find((line) => line.clientId === "c02" && line.competence === "2026-12" && line.paymentStatus !== "retido")
  if (hospitalPending) {
    hospitalPending.paymentStatus = "retido"
    hospitalPending.retentionReason = "Folha de ponto não enviada"
    hospitalPending.paidAt = undefined
  }

  const corrections = []
  const september = lines.find((line) => line.competence === "2026-09" && line.clientId === "c01")
  if (september && aurora) {
    const before = september.bolsa
    september.bolsa = round2(before + 50)
    corrections.push({
      id: "cor-set",
      competence: "2026-09",
      lineId: september.id,
      internName: interns.find((intern) => intern.id === september.internId)?.name ?? "Estagiário",
      reason: "Folha de ponto corrigida depois do fechamento. O mês não reabre; a correção fica registrada.",
      before: before.toFixed(2),
      after: september.bolsa.toFixed(2),
      createdAt: "2026-10-06",
    })
  }

  let receipts = db.receipts.map((receipt) => {
    const due = dueFor({ ...db, lines, interns }, receipt.clientId, receipt.competence)
    const receivedAmount = receipt.status === "recebido" ? due : 0
    return { ...receipt, receivedAmount }
  })

  const hospitalDue = dueFor({ ...db, lines, interns }, "c02", "2026-12")
  const hospitalReceived = round2(hospitalDue * 0.45)
  receipts = receipts.map((receipt) =>
    receipt.clientId === "c02" && receipt.competence === "2026-12"
      ? { ...receipt, status: "parcial" as const, receivedAmount: hospitalReceived, receivedAt: "2026-12-08" }
      : receipt,
  )

  const oficinaDue = dueFor({ ...db, lines, interns }, "c16", "2026-12")
  const returned = 350
  receipts = receipts.map((receipt) =>
    receipt.clientId === "c16" && receipt.competence === "2026-12"
      ? {
          ...receipt,
          status: "parcial" as const,
          receivedAmount: round2(Math.max(0, oficinaDue - returned)),
          receivedAt: "2026-12-03",
        }
      : receipt,
  )

  const allocations: Allocation[] = []
  const auroraReceipt = receipts.find((receipt) => receipt.clientId === "c01" && receipt.competence === "2026-12")
  if (auroraReceipt && aurora) {
    const figures = clientMonthFigures(
      db.clients.find((client) => client.id === "c01")!.feeRule,
      lines.filter((line) => line.clientId === "c01" && line.competence === "2026-12"),
    )
    allocations.push({
      id: "al-aurora-taxa",
      clientId: "c01",
      competence: "2026-12",
      target: "taxa",
      amount: figures.fee,
      createdAt: "2026-12-04",
      note: "Taxa alocada a partir do consolidado recebido.",
    })
    const auroraLines = lines.filter((line) => line.clientId === "c01" && line.competence === "2026-12")
    const retido = auroraLines.find((line) => line.paymentStatus === "retido")
    if (retido) {
      allocations.push({
        id: "al-aurora-custodia",
        clientId: "c01",
        competence: "2026-12",
        target: "custodia",
        lineId: retido.id,
        amount: retido.bolsa,
        createdAt: "2026-12-04",
        note: "Bolsa retida. Entrou no banco e continua em custódia, sem virar receita.",
      })
    }
    const payable = auroraLines.find((line) => line.paymentStatus === "pago" && line.id !== retido?.id)
    if (payable) {
      allocations.push({
        id: "al-aurora-bolsa",
        clientId: "c01",
        competence: "2026-12",
        target: "bolsa",
        lineId: payable.id,
        amount: payable.bolsa,
        createdAt: "2026-12-04",
        note: "Alocada à bolsa e depois estornada.",
        reversedAt: "2026-12-07",
        reversalReason: "Pix do estagiário devolvido pelo banco. O histórico permanece.",
      })
      allocations.push({
        id: "al-aurora-bolsa-estorno",
        clientId: "c01",
        competence: "2026-12",
        target: "bolsa",
        lineId: payable.id,
        amount: -payable.bolsa,
        createdAt: "2026-12-07",
        reversalOf: "al-aurora-bolsa",
        note: "Estorno da alocação. Não apaga o lançamento original.",
      })
    }
  }

  if (hospitalReceived > 0) {
    const fee = clientMonthFigures(
      db.clients.find((client) => client.id === "c02")!.feeRule,
      lines.filter((line) => line.clientId === "c02" && line.competence === "2026-12"),
    ).fee
    const allocatedFee = round2(Math.min(fee, hospitalReceived * 0.5))
    allocations.push({
      id: "al-hospital-taxa",
      clientId: "c02",
      competence: "2026-12",
      target: "taxa",
      amount: allocatedFee,
      createdAt: "2026-12-08",
      note: "Só uma parte do que entrou virou taxa. O restante do recebimento segue sem alocação.",
    })
  }

  const statements: StatementLine[] = []
  if (auroraReceipt) {
    statements.push({
      id: "st-aurora",
      date: "2026-12-04",
      description: "Pix Recebido — Rede Mercantil Aurora",
      amount: auroraReceipt.receivedAmount ?? 0,
      kind: "entrada",
      competence: "2026-12",
      clientId: "c01",
      receiptId: auroraReceipt.id,
      status: "conciliado",
      note: "Valor do banco igual ao recebimento registrado.",
    })
  }
  const hospitalReceipt = receipts.find((receipt) => receipt.clientId === "c02" && receipt.competence === "2026-12")
  if (hospitalReceipt) {
    const bank = round2((hospitalReceipt.receivedAmount ?? 0) - 80)
    statements.push({
      id: "st-hospital",
      date: "2026-12-08",
      description: "Ted — Hospital Vida Serra",
      amount: bank,
      kind: "entrada",
      competence: "2026-12",
      clientId: "c02",
      receiptId: hospitalReceipt.id,
      status: "diferenca",
      difference: 80,
      note: "O banco creditou R$ 80,00 a menos do que o recebimento lançado. A diferença fica em aberto.",
    })
  }
  statements.push({
    id: "st-oficina",
    date: "2026-12-08",
    description: "Pix devolvido — Oficina Sul Automotiva",
    amount: -returned,
    kind: "estorno",
    competence: "2026-12",
    clientId: "c16",
    receiptId: "rc-c16-2026-12",
    status: "devolvido",
    note: "Pix estornado. O recebimento voltou a ficar parcial e o estorno não apaga o histórico.",
  })
  statements.push({
    id: "st-manual",
    date: "2026-12-06",
    description: "Ted sem identificação",
    amount: 640,
    kind: "entrada",
    competence: "2026-12",
    status: "em_aberto",
    note: "Lançamento manual do extrato. Não há OFX. Ninguém assumiu esta entrada.",
  })

  const missingSign = (party: string, signed: boolean) => ({ party, signed, signedAt: signed ? "2026-12-02" : undefined })
  const contracts: Contract[] = []
  const a03 = applicants.find((item) => item.id === "a03")
  if (a03?.personId) {
    contracts.push({
      id: "tce-form",
      personId: a03.personId,
      offerId: "o03",
      applicantId: "a03",
      clientId: "c02",
      enrollment: "MAT-2026-1844",
      plan: "Apoio de enfermagem na clínica médica, com supervisão do enfermeiro responsável.",
      parties: "Verde Integração de Estágios, Hospital Vida Serra e o estudante.",
      schedule: "6h, manhã, segunda a sexta",
      insurance: "Apólice 44921 — Seguradora do Interior",
      signatures: [missingSign("Verde", true), missingSign("Concedente", true), missingSign("Estudante", false)],
      startDate: "2027-01-12",
      endDate: "2028-01-11",
      bolsa: 1600,
      status: "formalizacao",
    })
  }
  const a02 = applicants.find((item) => item.id === "a02")
  if (a02?.personId) {
    indications.forEach((item) => {
      if (item.offerId === "o09" && item.applicantId === "a02") item.approved = true
    })
    contracts.push({
      id: "tce-pronto",
      personId: a02.personId,
      offerId: "o09",
      applicantId: "a02",
      clientId: "c04",
      enrollment: "MAT-2026-1902",
      plan: "Apoio em projetos de arquitetura e atualização de pranchas.",
      parties: "Verde Integração de Estágios, Construtora Vale Verde e o estudante.",
      schedule: "6h, manhã",
      insurance: "Apólice 44922 — Seguradora do Interior",
      signatures: [missingSign("Verde", true), missingSign("Concedente", true), missingSign("Estudante", true)],
      startDate: "2027-01-12",
      endDate: "2028-01-11",
      bolsa: 1600,
      status: "assinado",
    })
  }
  if (padaria?.personId) {
    contracts.push({
      id: "tce-encerrado",
      personId: padaria.personId,
      internId: padaria.id,
      clientId: "c21",
      enrollment: "MAT-2025-0771",
      plan: "Apoio administrativo na padaria.",
      parties: "Verde, Padaria Estrela do Sul e o estudante.",
      schedule: "6h, tarde",
      insurance: "Apólice 33010",
      signatures: [missingSign("Verde", true), missingSign("Concedente", true), missingSign("Estudante", true)],
      startDate: padaria.entryDate,
      endDate: padaria.baixaDate ?? padaria.endDate,
      bolsa: padaria.defaultBolsa,
      status: "encerrado",
    })
    contracts.push({
      id: "tce-novo",
      personId: padaria.personId,
      offerId: "o01",
      clientId: "c01",
      enrollment: "MAT-2027-0108",
      plan: "Reposição no varejo da Rede Aurora. Mesma pessoa, outro contrato.",
      parties: "Verde, Rede Mercantil Aurora e o estudante.",
      schedule: "6h, manhã",
      insurance: "Apólice a emitir",
      signatures: [missingSign("Verde", true), missingSign("Concedente", false), missingSign("Estudante", false)],
      startDate: "2027-02-02",
      endDate: "2028-02-01",
      bolsa: 1200,
      status: "formalizacao",
    })
    const internIndex = interns.findIndex((intern) => intern.id === padaria.id)
    if (internIndex >= 0) interns[internIndex] = { ...interns[internIndex], contractId: "tce-encerrado" }
  }
  if (aurora) {
    const contractId = "tce-aurora-ativo"
    contracts.push({
      id: contractId,
      personId: aurora.personId ?? `p-${aurora.id}`,
      internId: aurora.id,
      clientId: "c01",
      enrollment: "MAT-2026-1100",
      plan: "Apoio na loja e no controle de estoque.",
      parties: "Verde, Rede Mercantil Aurora e o estudante.",
      schedule: "6h, tarde",
      insurance: "Apólice 44900",
      signatures: [missingSign("Verde", true), missingSign("Concedente", true), missingSign("Estudante", true)],
      startDate: aurora.entryDate,
      endDate: aurora.endDate,
      bolsa: aurora.defaultBolsa,
      status: "ativo",
    })
    const internIndex = interns.findIndex((intern) => intern.id === aurora.id)
    if (internIndex >= 0) interns[internIndex] = { ...interns[internIndex], contractId }
  }

  return {
    ...db,
    interns,
    applicants,
    lines,
    receipts,
    indications,
    people,
    contracts,
    documents,
    allocations,
    statements,
    corrections,
    closedMonths: ["2026-09"],
  }
}

function dueFor(db: Pick<DB, "clients" | "lines" | "interns">, clientId: string, ym: string): number {
  const client = db.clients.find((item) => item.id === clientId)
  if (!client) return 0
  const group = db.lines.filter((line) => line.clientId === clientId && line.competence === ym)
  return clientMonthFigures(client.feeRule, group).total
}

function cpfFrom(id: string): string {
  const digits = id.replace(/\D/g, "").padStart(9, "0").slice(-9)
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-00`
}

function emailFrom(name: string, id: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(" ")
    .slice(0, 2)
    .join(".")
  return `${slug}.${id}@example.com`
}
