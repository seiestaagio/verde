export type UnitId = "matriz" | "contagem" | "patos"

export type FeeKind = "piso" | "fixa"

export type BoletoMode = "unico" | "separado"

export type DueRule = "dia-2" | "terceiro-util" | "dia-8"

export type Pendencia = "TCE" | "Encerramento" | "Rescisão"

export type Client = {
  id: string
  name: string
  cnpj: string
  unit: UnitId
  fee: FeeKind
  feeAmount?: number
  boletoMode: BoletoMode
  issRetido: boolean
  dueRule: DueRule
}

export type Intern = {
  id: string
  name: string
  clientId: string
  cpf: string
  course: string
  bank: string
  pixKey: string
  bolsaCheia: number
}

export type FolhaLine = {
  id: string
  competence: string
  clientId: string
  internId: string
  inicio: string
  fechamento: string
  vencimentoTce: string
  faltas: number
  dias: number
  diasFerias: number
  complemento: boolean
  taxaForcada?: number
  pendencia?: Pendencia
}

export type PixLine = {
  id: string
  refCompetence: string
  internId: string
  clientId: string
  pendencia?: Pendencia
  regularizedOn?: string
  paidOn?: string
  payer?: string
  note?: string
}

export type Boleto = {
  id: string
  clientId: string
  competence: string
  kind: "unico" | "bolsa" | "taxa"
  documentNo: string
  issuedOn: string
  dueOn: string
  amount: number
  instruction: string
}

export type Nfse = {
  id: string
  clientId: string
  competence: string
  number: string
  issuedOn: string
  service: number
  issRetido: boolean
  iss: number
}

export type DB = {
  version: 3
  clients: Client[]
  interns: Intern[]
  lines: FolhaLine[]
  pix: PixLine[]
  boletos: Boleto[]
  notas: Nfse[]
}
