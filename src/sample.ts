import type { Boleto, Client, DB, FolhaLine, Intern, Nfse, PixLine } from "./types"

const clients: Client[] = [
  { id: "abaco", name: "Ábaco Ensino e Educação", cnpj: "43.787.033/0001-36", unit: "matriz", fee: "piso", boletoMode: "unico", issRetido: false, dueRule: "dia-2" },
  { id: "ocupacional", name: "Ocupacional", cnpj: "20.441.880/0001-10", unit: "matriz", fee: "piso", boletoMode: "unico", issRetido: false, dueRule: "dia-2" },
  { id: "scanner", name: "Scanner", cnpj: "08.221.440/0001-55", unit: "matriz", fee: "piso", boletoMode: "unico", issRetido: false, dueRule: "dia-2" },
  { id: "leitura", name: "Leitura BH Shopping", cnpj: "17.662.109/0001-40", unit: "matriz", fee: "fixa", feeAmount: 120, boletoMode: "unico", issRetido: false, dueRule: "dia-2" },
  { id: "cidade-nova", name: "Clínica Cidade Nova", cnpj: "26.880.441/0001-92", unit: "matriz", fee: "fixa", feeAmount: 60, boletoMode: "unico", issRetido: false, dueRule: "terceiro-util" },
  { id: "supremo", name: "Supremo TV Ensino Jurídico", cnpj: "18.540.533/0001-21", unit: "matriz", fee: "piso", boletoMode: "unico", issRetido: true, dueRule: "dia-2" },
  { id: "patense", name: "Indústria de Rações Patense", cnpj: "23.357.072/0007-81", unit: "patos", fee: "piso", boletoMode: "separado", issRetido: false, dueRule: "dia-2" },
  { id: "ibirite", name: "Amor Saúde Ibirité", cnpj: "31.220.774/0001-18", unit: "contagem", fee: "fixa", feeAmount: 110, boletoMode: "unico", issRetido: false, dueRule: "dia-2" },
  { id: "sindrede", name: "SindRede", cnpj: "11.504.228/0001-60", unit: "matriz", fee: "piso", boletoMode: "unico", issRetido: false, dueRule: "dia-2" },
]

function person(id: string, clientId: string, name: string, bolsa: number, bank: string, pix: string, course: string): Intern {
  return { id, clientId, name, bolsaCheia: bolsa, bank, pixKey: pix, course, cpf: cpf(id) }
}

const interns: Intern[] = [
  person("abaco-1", "abaco", "Helena Prado", 900, "Inter", "helena.prado@example.com", "Administração"),
  person("ocup-1", "ocupacional", "Marina Costa", 800, "Nubank", "11988001001", "Enfermagem"),
  person("ocup-2", "ocupacional", "Paulo Nogueira", 1200, "Itaú", "paulo.nogueira@example.com", "Administração"),
  person("ocup-3", "ocupacional", "Rita Campos", 1200, "PIC Pay", "11988001003", "Recursos Humanos"),
  person("scan-joao", "scanner", "João Pedro Lima", 1138.5, "Nubank", "11988002001", "Ensino Médio"),
  person("leit-stefani", "leitura", "Stefani Rocha", 996, "Inter", "stefani.rocha@example.com", "Administração"),
  person("leit-2", "leitura", "Caio Mendes", 900, "Itaú", "11988003002", "Logística"),
  person("leit-3", "leitura", "Lívia Prado", 850, "Inter", "livia.prado@example.com", "Administração"),
  person("leit-4", "leitura", "Bruno Teixeira", 1100, "Nubank", "11988003004", "Marketing"),
  person("leit-5", "leitura", "Helena Dias", 900, "Itaú", "11988003005", "Administração"),
  person("cn-clarice", "cidade-nova", "Clarice Andrade", 700, "Nubank", "clarice.andrade@example.com", "Enfermagem"),
  person("sup-1", "supremo", "Eduardo Martins", 1000, "Inter", "11988004001", "Direito"),
  person("sup-2", "supremo", "Davi Emanuel", 1200, "Itaú", "davi.emanuel@example.com", "Direito"),
  person("pat-1", "patense", "Camila Borges", 1000, "Inter", "camila.borges@example.com", "Administração"),
  person("ibi-analice", "ibirite", "Analice Souza", 690, "Nubank", "11988005001", "Enfermagem"),
  person("ibi-davi", "ibirite", "Davi Ribeiro", 690, "Inter", "davi.ribeiro@example.com", "Enfermagem"),
  person("ibi-3", "ibirite", "Ana Laura Melo", 690, "Itaú", "11988005003", "Enfermagem"),
  person("ibi-4", "ibirite", "Sara Nunes", 690, "Nubank", "sara.nunes@example.com", "Enfermagem"),
  person("ibi-5", "ibirite", "Victoria Lopes", 690, "Inter", "11988005005", "Ensino Médio"),
  person("sind-1", "sindrede", "Camila Ferreira", 1518, "Nubank", "camila.ferreira@example.com", "Administração"),
]

function line(partial: FolhaLine): FolhaLine {
  return partial
}

const lines: FolhaLine[] = [
  line({ id: "f-abaco-dez", competence: "2025-12", clientId: "abaco", internId: "abaco-1", inicio: "2025-03-02", fechamento: "2025-12-30", vencimentoTce: "2026-03-01", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-pat-dez", competence: "2025-12", clientId: "patense", internId: "pat-1", inicio: "2025-02-10", fechamento: "2025-12-30", vencimentoTce: "2026-02-09", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-sup-1-dez", competence: "2025-12", clientId: "supremo", internId: "sup-1", inicio: "2025-06-01", fechamento: "2025-12-30", vencimentoTce: "2026-05-31", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-sup-2-dez", competence: "2025-12", clientId: "supremo", internId: "sup-2", inicio: "2025-06-01", fechamento: "2025-12-30", vencimentoTce: "2026-05-31", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),

  line({ id: "f-abaco-jan", competence: "2026-01", clientId: "abaco", internId: "abaco-1", inicio: "2025-03-02", fechamento: "2026-01-30", vencimentoTce: "2026-03-01", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-ocup-1", competence: "2026-01", clientId: "ocupacional", internId: "ocup-1", inicio: "2025-08-04", fechamento: "2026-01-30", vencimentoTce: "2026-08-03", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-ocup-2", competence: "2026-01", clientId: "ocupacional", internId: "ocup-2", inicio: "2025-04-01", fechamento: "2026-01-30", vencimentoTce: "2026-03-31", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-ocup-3", competence: "2026-01", clientId: "ocupacional", internId: "ocup-3", inicio: "2025-09-15", fechamento: "2026-01-30", vencimentoTce: "2026-09-14", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-joao", competence: "2026-01", clientId: "scanner", internId: "scan-joao", inicio: "2026-01-20", fechamento: "2026-01-30", vencimentoTce: "2027-01-19", faltas: 0, dias: 11, diasFerias: 0, complemento: false, pendencia: "TCE" }),
  line({ id: "f-stefani", competence: "2026-01", clientId: "leitura", internId: "leit-stefani", inicio: "2025-01-17", fechamento: "2026-01-16", vencimentoTce: "2026-01-16", faltas: 0, dias: 16, diasFerias: 180, complemento: false, pendencia: "Encerramento" }),
  line({ id: "f-leit-2", competence: "2026-01", clientId: "leitura", internId: "leit-2", inicio: "2025-05-02", fechamento: "2026-01-30", vencimentoTce: "2026-05-01", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-leit-3", competence: "2026-01", clientId: "leitura", internId: "leit-3", inicio: "2025-07-01", fechamento: "2026-01-30", vencimentoTce: "2026-06-30", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-leit-4", competence: "2026-01", clientId: "leitura", internId: "leit-4", inicio: "2025-03-10", fechamento: "2026-01-30", vencimentoTce: "2026-03-09", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-leit-5", competence: "2026-01", clientId: "leitura", internId: "leit-5", inicio: "2025-11-03", fechamento: "2026-01-30", vencimentoTce: "2026-11-02", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-clarice", competence: "2026-01", clientId: "cidade-nova", internId: "cn-clarice", inicio: "2026-01-22", fechamento: "2026-01-30", vencimentoTce: "2027-01-21", faltas: 0, dias: 9, diasFerias: 0, complemento: false, pendencia: "TCE" }),
  line({ id: "f-sup-1-jan", competence: "2026-01", clientId: "supremo", internId: "sup-1", inicio: "2025-06-01", fechamento: "2026-01-30", vencimentoTce: "2026-05-31", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-sup-2-jan", competence: "2026-01", clientId: "supremo", internId: "sup-2", inicio: "2025-06-01", fechamento: "2026-01-30", vencimentoTce: "2026-05-31", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-pat-jan", competence: "2026-01", clientId: "patense", internId: "pat-1", inicio: "2025-02-10", fechamento: "2026-01-30", vencimentoTce: "2026-02-09", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-analice", competence: "2026-01", clientId: "ibirite", internId: "ibi-analice", inicio: "2026-01-09", fechamento: "2026-01-30", vencimentoTce: "2027-01-08", faltas: 2, dias: 20, diasFerias: 0, complemento: false }),
  line({ id: "f-davi", competence: "2026-01", clientId: "ibirite", internId: "ibi-davi", inicio: "2025-04-02", fechamento: "2026-01-21", vencimentoTce: "2026-01-21", faltas: 0, dias: 21, diasFerias: 0, complemento: false, pendencia: "Rescisão" }),
  line({ id: "f-ibi-3", competence: "2026-01", clientId: "ibirite", internId: "ibi-3", inicio: "2025-08-01", fechamento: "2026-01-30", vencimentoTce: "2026-07-31", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-ibi-4", competence: "2026-01", clientId: "ibirite", internId: "ibi-4", inicio: "2025-09-01", fechamento: "2026-01-30", vencimentoTce: "2026-08-31", faltas: 0, dias: 30, diasFerias: 0, complemento: false }),
  line({ id: "f-ibi-5", competence: "2026-01", clientId: "ibirite", internId: "ibi-5", inicio: "2026-01-09", fechamento: "2026-01-30", vencimentoTce: "2027-01-08", faltas: 0, dias: 22, diasFerias: 0, complemento: false }),
  line({ id: "f-sind", competence: "2026-01", clientId: "sindrede", internId: "sind-1", inicio: "2025-03-01", fechamento: "2025-03-02", vencimentoTce: "2026-02-28", faltas: 0, dias: 2, diasFerias: 0, complemento: true, taxaForcada: 0 }),
]

const pix: PixLine[] = [
  { id: "px-abaco-dez", refCompetence: "2025-12", clientId: "abaco", internId: "abaco-1", paidOn: "2026-01-14", payer: "Elizete", note: "Agendado em 13/01/2026" },
  { id: "px-pat-dez", refCompetence: "2025-12", clientId: "patense", internId: "pat-1", paidOn: "2026-01-15", payer: "Elizete", note: "Agendado em 14/01/2026" },
  { id: "px-sup-1-dez", refCompetence: "2025-12", clientId: "supremo", internId: "sup-1", paidOn: "2026-01-15", payer: "Elizete" },
  { id: "px-sup-2-dez", refCompetence: "2025-12", clientId: "supremo", internId: "sup-2", pendencia: "Rescisão", regularizedOn: "2025-12-03", paidOn: "2026-01-15", payer: "Elizete", note: "Pendência explica o atraso. A linha não some." },
  { id: "px-abaco-jan", refCompetence: "2026-01", clientId: "abaco", internId: "abaco-1", paidOn: "2026-02-13", payer: "Elizete", note: "Agendado em 13/02/2026" },
  { id: "px-joao", refCompetence: "2026-01", clientId: "scanner", internId: "scan-joao", pendencia: "TCE", note: "Pix parado. O TCE ainda não regularizou." },
  { id: "px-stefani", refCompetence: "2026-01", clientId: "leitura", internId: "leit-stefani", pendencia: "Encerramento", note: "TCE venceu em 16/01. O descanso remunerado espera o encerramento." },
  { id: "px-clarice", refCompetence: "2026-01", clientId: "cidade-nova", internId: "cn-clarice", pendencia: "TCE", regularizedOn: "2026-02-07", paidOn: "2026-02-14", payer: "Elizete", note: "Regularizada em 07/02 e paga em 14/02." },
  { id: "px-davi", refCompetence: "2026-01", clientId: "ibirite", internId: "ibi-davi", pendencia: "Rescisão", note: "Rescisão sem data de regularização. O valor continua a pagar." },
  { id: "px-pat-jan", refCompetence: "2026-01", clientId: "patense", internId: "pat-1", paidOn: "2026-02-14", payer: "Elizete" },
]

const boletos: Boleto[] = [
  { id: "b-abaco", clientId: "abaco", competence: "2025-12", kind: "unico", documentNo: "10185", issuedOn: "2025-12-19", dueOn: "2026-01-02", amount: 1035.07, instruction: "Bolsa auxílio de complementação educacional e taxa de administração." },
  { id: "b-pat-bolsa", clientId: "patense", competence: "2025-12", kind: "bolsa", documentNo: "10197", issuedOn: "2025-12-23", dueOn: "2026-01-02", amount: 1000, instruction: "Valor referente a bolsa auxílio, isento de emissão de nota fiscal." },
  { id: "b-pat-taxa", clientId: "patense", competence: "2025-12", kind: "taxa", documentNo: "10198", issuedOn: "2025-12-23", dueOn: "2026-01-02", amount: 135.07, instruction: "Taxa de administração de gestão de programa de estágios." },
  { id: "b-sup", clientId: "supremo", competence: "2025-12", kind: "unico", documentNo: "10170", issuedOn: "2025-12-17", dueOn: "2026-01-02", amount: 2464.74, instruction: "Bolsa e taxa. O ISS de R$ 5,40 ficou retido pelo tomador e não entra neste boleto." },
]

const notas: Nfse[] = [
  { id: "n-abaco", clientId: "abaco", competence: "2025-12", number: "37", issuedOn: "2025-12-23", service: 135.07, issRetido: false, iss: 0 },
  { id: "n-pat", clientId: "patense", competence: "2025-12", number: "54", issuedOn: "2025-12-23", service: 135.07, issRetido: false, iss: 0 },
  { id: "n-sup", clientId: "supremo", competence: "2025-12", number: "36", issuedOn: "2025-12-17", service: 270.14, issRetido: true, iss: 5.4 },
]

export function buildSeed(): DB {
  return { version: 3, clients, interns, lines, pix, boletos, notas }
}

function cpf(id: string): string {
  const n = Math.abs(hash(id) % 900000000) + 100000000
  const body = String(n).padStart(9, "0")
  return `${body.slice(0, 3)}.${body.slice(3, 6)}.${body.slice(6, 9)}-00`
}

function hash(value: string): number {
  let h = 0
  for (let i = 0; i < value.length; i += 1) h = Math.imul(h ^ value.charCodeAt(i), 16777619)
  return h
}
