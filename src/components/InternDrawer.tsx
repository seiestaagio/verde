import { useState } from "react"
import { copyText } from "../browser"
import { HOJE, contractAlert } from "../domain"
import { brDate, brl } from "../format"
import { useStore } from "../store"
import type { RecessoStatus } from "../types"
import { Drawer, MoneyInput, Pill, useToast } from "./ui"

const RECESSO: { id: RecessoStatus; label: string }[] = [
  { id: "sem_recesso", label: "Sem recesso" },
  { id: "agendado", label: "Agendado" },
  { id: "em_recesso", label: "Em recesso" },
  { id: "gozado", label: "Gozado" },
]

export function InternDrawer({ internId, onClose }: { internId: string; onClose: () => void }) {
  const { db, updateIntern, giveBaixa, undoBaixa } = useStore()
  const toast = useToast()
  const intern = db.interns.find((item) => item.id === internId)
  const [baixaDate, setBaixaDate] = useState(HOJE)
  if (!intern) return null
  const client = db.clients.find((item) => item.id === intern.clientId)
  const alert = contractAlert(intern)
  const bankText = [intern.bank, intern.agency ? `Agência ${intern.agency}` : "", intern.account ? `Conta ${intern.account}` : "", intern.pixKey ? `Pix ${intern.pixKey}` : ""]
    .filter(Boolean)
    .join("\n")

  return (
    <Drawer title={intern.name} onClose={onClose}>
      <div className="stack">
        <div className="row-pills">
          <Pill tone={intern.status === "ativo" ? "ok" : "muted"}>{intern.status === "ativo" ? "Ativo" : "Baixa"}</Pill>
          {alert === "vencido" ? <Pill tone="bad">Contrato vencido</Pill> : null}
          {alert === "vence_em_breve" ? <Pill tone="wait">Contrato perto do fim</Pill> : null}
          {client ? <span className="muted">{client.name}</span> : null}
        </div>
        <label className="field">
          Nome
          <input className="input" defaultValue={intern.name} onBlur={(event) => updateIntern(intern.id, { name: event.target.value.trim() || intern.name })} />
        </label>
        <label className="field">
          Cliente
          <select
            className="input"
            value={intern.clientId}
            onChange={(event) => {
              updateIntern(intern.id, { clientId: event.target.value })
              toast("Cliente atualizado nesta competência e nas seguintes. Meses anteriores permanecem no cliente antigo.")
            }}
          >
            {db.clients.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Bolsa padrão
          <MoneyInput label="Bolsa padrão" value={intern.defaultBolsa} onCommit={(value) => updateIntern(intern.id, { defaultBolsa: value })} />
          <small className="hint">Entra nas competências novas. A planilha do mês guarda o valor daquela competência. Agora: {brl(intern.defaultBolsa)}.</small>
        </label>
        <div className="split-fields">
          <label className="field">
            Curso
            <input className="input" value={intern.course} onChange={(event) => updateIntern(intern.id, { course: event.target.value })} />
          </label>
          <label className="field">
            Instituição
            <input className="input" value={intern.institution} onChange={(event) => updateIntern(intern.id, { institution: event.target.value })} />
          </label>
        </div>
        <label className="field">
          Telefone
          <input className="input" value={intern.phone} onChange={(event) => updateIntern(intern.id, { phone: event.target.value })} />
        </label>
        <div className="bank-box">
          <strong>Banco e Pix</strong>
          <div className="split-fields">
            <label className="field">
              Banco
              <input className="input" value={intern.bank} onChange={(event) => updateIntern(intern.id, { bank: event.target.value })} />
            </label>
            <label className="field">
              Agência
              <input className="input" value={intern.agency} onChange={(event) => updateIntern(intern.id, { agency: event.target.value })} />
            </label>
            <label className="field">
              Conta
              <input className="input" value={intern.account} onChange={(event) => updateIntern(intern.id, { account: event.target.value })} />
            </label>
          </div>
          <label className="field">
            Chave Pix
            <input className="input" value={intern.pixKey} placeholder="CPF, e-mail, telefone ou aleatória" onChange={(event) => updateIntern(intern.id, { pixKey: event.target.value })} />
          </label>
          <div className="actions">
            <button
              className="btn"
              type="button"
              disabled={!intern.pixKey}
              onClick={() => void copyText(intern.pixKey).then((ok) => toast(ok ? "Chave Pix copiada." : "Não foi possível copiar."))}
            >
              Copiar Pix
            </button>
            <button
              className="btn"
              type="button"
              onClick={() => void copyText(bankText).then((ok) => toast(ok ? "Dados bancários copiados." : "Não foi possível copiar."))}
            >
              Copiar banco
            </button>
          </div>
        </div>
        <div className="split-fields">
          <label className="field">
            Admissão
            <input className="input" type="date" value={intern.entryDate} onChange={(event) => updateIntern(intern.id, { entryDate: event.target.value })} />
          </label>
          <label className="field">
            Término do contrato
            <input className="input" type="date" value={intern.endDate} onChange={(event) => updateIntern(intern.id, { endDate: event.target.value })} />
          </label>
        </div>
        <label className="field">
          Recesso
          <select
            className="input"
            value={intern.recesso.status}
            onChange={(event) => updateIntern(intern.id, { recesso: { ...intern.recesso, status: event.target.value as RecessoStatus } })}
          >
            {RECESSO.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          <small className="hint">O alerta de 12 meses usa a admissão. O protótipo não recalcula a bolsa do mês de recesso.</small>
        </label>
        {intern.recesso.status !== "sem_recesso" ? (
          <div className="split-fields">
            <label className="field">
              Início do recesso
              <input
                className="input"
                type="date"
                value={intern.recesso.start ?? ""}
                onChange={(event) => updateIntern(intern.id, { recesso: { ...intern.recesso, start: event.target.value } })}
              />
            </label>
            <label className="field">
              Fim do recesso
              <input
                className="input"
                type="date"
                value={intern.recesso.end ?? ""}
                onChange={(event) => updateIntern(intern.id, { recesso: { ...intern.recesso, end: event.target.value } })}
              />
            </label>
          </div>
        ) : null}
        <div className="bank-box">
          {intern.status === "ativo" ? (
            <>
              <strong>Dar baixa</strong>
              <p className="hint">A baixa tira o estagiário das competências seguintes. O histórico deste mês e dos anteriores fica.</p>
              <div className="actions">
                <input className="input" type="date" value={baixaDate} onChange={(event) => setBaixaDate(event.target.value)} aria-label="Data da baixa" />
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    if (!baixaDate) return
                    giveBaixa(intern.id, baixaDate)
                    toast(`Baixa registrada em ${brDate(baixaDate)}.`)
                  }}
                >
                  Confirmar baixa
                </button>
              </div>
            </>
          ) : (
            <>
              <strong>Baixa em {brDate(intern.baixaDate)}</strong>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  undoBaixa(intern.id)
                  toast("Baixa desfeita. As competências já abertas receberam o estagiário de volta, se a data permitir.")
                }}
              >
                Desfazer baixa
              </button>
            </>
          )}
        </div>
        {intern.originOfferId ? <p className="hint">Entrou por uma oferta aprovada na base de inscritos.</p> : null}
        {db.lines.some((line) => line.internId === intern.id && line.paymentStatus === "retido" && intern.status === "baixa") ? (
          <p className="hint">
            Baixa registrada, mas ainda há custódia: {db.lines.filter((line) => line.internId === intern.id && line.paymentStatus === "retido").map((line) => `${line.competence} ${line.bolsa.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`).join(", ")}. A baixa não zerou esse saldo.
          </p>
        ) : null}
        {db.contracts.filter((contract) => contract.personId === intern.personId).length > 1 ? (
          <p className="hint">Esta pessoa tem mais de um contrato. O cadastro da pessoa permanece o mesmo.</p>
        ) : null}
      </div>
    </Drawer>
  )
}
