export type FeeRule =
  | { type: "percent"; percent: number }
  | { type: "fixed"; amount: number }

export type PaymentStatus = "pendente" | "pago" | "retido"
export type ReceiptStatus = "aberto" | "parcial" | "recebido"
export type AllocationTarget = "taxa" | "bolsa" | "custodia"
export type ContractStatus = "rascunho" | "formalizacao" | "assinado" | "ativo" | "encerrado"
export type StatementStatus = "conciliado" | "diferenca" | "devolvido" | "em_aberto"
export type AppRole = "operacao" | "financeiro"
export type InternStatus = "ativo" | "baixa"
export type RecessoStatus = "sem_recesso" | "agendado" | "em_recesso" | "gozado"
export type OfferStage = "triagem" | "encaminhado" | "entrevista" | "aprovado"
export type ExtraStatus = "previsto" | "recebido"
export type ExpenseStatus = "pendente" | "pago"

export type Recesso = {
  status: RecessoStatus
  start?: string
  end?: string
}

export type Client = {
  id: string
  name: string
  cnpj: string
  city: string
  contact: string
  email: string
  phone: string
  feeRule: FeeRule
  payDay: number
}

export type Intern = {
  id: string
  name: string
  clientId: string
  course: string
  institution: string
  phone: string
  defaultBolsa: number
  bank: string
  agency: string
  account: string
  pixKey: string
  entryDate: string
  endDate: string
  status: InternStatus
  baixaDate?: string
  recesso: Recesso
  originOfferId?: string
  originApplicantId?: string
  personId?: string
  contractId?: string
}

export type RepasseLine = {
  id: string
  competence: string
  clientId: string
  internId: string
  bolsa: number
  paymentStatus: PaymentStatus
  retentionReason?: string
  paidAt?: string
}

export type ClientReceipt = {
  id: string
  clientId: string
  competence: string
  status: ReceiptStatus
  receivedAt?: string
  receivedAmount?: number
}

export type Category = {
  id: string
  name: string
}

export type Expense = {
  id: string
  competence: string
  categoryId: string
  description: string
  amount: number
  status: ExpenseStatus
  paidAt?: string
  fixed: boolean
}

export type ExtraRevenue = {
  id: string
  competence: string
  description: string
  amount: number
  status: ExtraStatus
  receivedAt?: string
}

export type Offer = {
  id: string
  clientId: string
  course: string
  bolsa: number
  schedule: string
  vacancies: number
  filled: number
  stage: OfferStage
  receivedAt: string
}

export type Applicant = {
  id: string
  name: string
  course: string
  institution: string
  city: string
  phone: string
  email: string
  shift: string
  personId?: string
  cpf?: string
  duplicateOf?: string
}

export type Indication = {
  id: string
  offerId: string
  applicantId: string
  approved?: boolean
}

export type Person = {
  id: string
  name: string
  cpf: string
  email: string
  phone: string
}

export type Signature = {
  party: string
  signed: boolean
  signedAt?: string
}

export type Contract = {
  id: string
  personId: string
  internId?: string
  offerId?: string
  applicantId?: string
  clientId: string
  enrollment: string
  plan: string
  parties: string
  schedule: string
  insurance: string
  signatures: Signature[]
  startDate: string
  endDate: string
  bolsa: number
  status: ContractStatus
}

export type OfferDocument = {
  id: string
  offerId: string
  title: string
  filename: string
  receivedAt: string
  note: string
}

export type Allocation = {
  id: string
  clientId: string
  competence: string
  target: AllocationTarget
  lineId?: string
  amount: number
  createdAt: string
  note?: string
  reversalOf?: string
  reversedAt?: string
  reversalReason?: string
}

export type StatementLine = {
  id: string
  date: string
  description: string
  amount: number
  kind: "entrada" | "saida" | "estorno"
  competence: string
  clientId?: string
  receiptId?: string
  status: StatementStatus
  difference?: number
  note: string
}

export type Correction = {
  id: string
  competence: string
  lineId: string
  internName: string
  reason: string
  before: string
  after: string
  createdAt: string
}

export type DB = {
  version: 2
  clients: Client[]
  interns: Intern[]
  lines: RepasseLine[]
  receipts: ClientReceipt[]
  categories: Category[]
  expenses: Expense[]
  extras: ExtraRevenue[]
  offers: Offer[]
  applicants: Applicant[]
  indications: Indication[]
  openedMonths: string[]
  people: Person[]
  contracts: Contract[]
  documents: OfferDocument[]
  allocations: Allocation[]
  statements: StatementLine[]
  corrections: Correction[]
  closedMonths: string[]
}
