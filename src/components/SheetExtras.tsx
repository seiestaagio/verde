import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { batchPreview } from "../domain"
import { brl, formatPlain, parseBrl, round2 } from "../format"
import { useStore } from "../store"
import { useToast } from "./ui"

export function MoneyPanel({ clientId }: { clientId: string }) {
  const { db, competence, setReceivedAmount, allocateBatch, reverseAllocation } = useStore()
  const toast = useToast()
  const [amount, setAmount] = useState("")
  const [reason, setReason] = useState("")
  const client = db.clients.find((item) => item.id === clientId)
  const closed = db.closedMonths.includes(competence)
  const preview = useMemo(() => batchPreview(db, clientId, competence), [db, clientId, competence])
  const receipt = db.receipts.find((item) => item.clientId === clientId && item.competence === competence)
  const lines = db.lines.filter((line) => line.clientId === clientId && line.competence === competence)
  const bolsa = lines.reduce((total, line) => total + line.bolsa, 0)
  const fee = client ? previewFee(client.feeRule, lines.map((line) => line.bolsa)) : 0
  const due = round2(bolsa + fee)
  const received = receipt?.receivedAmount ?? 0
  const residual = round2(Math.max(0, due - received))
  const history = db.allocations.filter((item) => item.clientId === clientId && item.competence === competence)
  const bank = db.statements.filter((item) => item.clientId === clientId && item.competence === competence)
  if (!client) return null

  return (
    <section className="card">
      <h2>Três estados do mesmo valor</h2>
      <p className="hint">Receber, alocar e conciliar não são o mesmo lançamento. Retido continua custódia.</p>
      <div className="split three">
        <div>
          <h3>1. Recebimento do cliente</h3>
          <p>
            {labelReceipt(receipt?.status)} · {brl(received)} de {brl(due)}
          </p>
          <p className="hint">Residual {brl(residual)}{residual > 0 ? ". Exceção: o consolidado não foi quitado." : "."}</p>
          <label className="field">
            Valor recebido
            <input className="input" value={amount} placeholder={formatPlain(received)} onChange={(event) => setAmount(event.target.value)} disabled={closed} />
          </label>
          <button
            className="btn"
            type="button"
            disabled={closed}
            onClick={() => {
              const parsed = parseBrl(amount)
              if (parsed === null) return
              setReceivedAmount(clientId, competence, parsed)
              toast(parsed + 0.01 < due ? "Recebimento parcial registrado. O residual continua em aberto." : "Recebimento atualizado.")
              setAmount("")
            }}
          >
            Lançar recebimento
          </button>
        </div>
        <div>
          <h3>2. Alocação</h3>
          <p className="hint">Elegíveis entram. Excluídos ficam de fora, com o motivo.</p>
          <ul className="alert-list">
            {preview.eligible.map((item) => (
              <li key={item.id}>
                <strong>{item.label}</strong>
                <small>Entra · {brl(item.amount)} · {item.why}</small>
              </li>
            ))}
            {preview.excluded.slice(0, 6).map((item) => (
              <li key={item.id}>
                <strong>{item.label}</strong>
                <small>Fora · {item.why}</small>
              </li>
            ))}
          </ul>
          <button className="btn primary" type="button" disabled={closed || preview.eligible.length === 0} onClick={() => { allocateBatch(clientId, competence); toast("Alocação em lote registrada.") }}>
            Alocar em lote
          </button>
        </div>
        <div>
          <h3>3. Banco</h3>
          {bank.length === 0 ? <p className="hint">Sem evidência bancária nesta competência.</p> : null}
          <ul className="alert-list">
            {bank.map((item) => (
              <li key={item.id}>
                <strong>{item.description}</strong>
                <small>
                  {brl(item.amount)} · {labelBank(item.status)}
                  {item.difference ? ` · diferença ${brl(item.difference)}` : ""} · {item.note}
                </small>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <h3>Histórico da alocação</h3>
      {history.length === 0 ? <p className="hint">Nada alocado ainda.</p> : null}
      <ul className="alert-list">
        {history.map((item) => (
          <li key={item.id}>
            <strong>
              {item.reversalOf ? "Estorno" : item.target === "taxa" ? "Taxa" : item.target === "custodia" ? "Custódia" : "Bolsa"} · {brl(item.amount)}
            </strong>
            <small>
              {item.createdAt} · {item.note}
              {item.reversalReason ? ` · ${item.reversalReason}` : ""}
              {item.reversedAt ? " · estornado, o lançamento original fica." : ""}
            </small>
            {!item.reversalOf && !item.reversedAt ? (
              <span className="actions">
                <input className="input" placeholder="Motivo do estorno" value={reason} onChange={(event) => setReason(event.target.value)} />
                <button
                  className="btn small"
                  type="button"
                  onClick={() => {
                    const ok = reverseAllocation(item.id, reason || "Estorno manual")
                    toast(ok ? "Estorno lançado. O histórico conserva os dois lados." : "Não foi possível estornar.")
                  }}
                >
                  Estornar
                </button>
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

export function TrailPanel({ lineId, onClose }: { lineId: string; onClose: () => void }) {
  const { db } = useStore()
  const line = db.lines.find((item) => item.id === lineId)
  const intern = db.interns.find((item) => item.id === line?.internId)
  const contract = db.contracts.find((item) => item.id === intern?.contractId) ?? db.contracts.find((item) => item.internId === intern?.id)
  const personContracts = db.contracts.filter((item) => item.personId && item.personId === intern?.personId)
  const receipt = db.receipts.find((item) => item.clientId === line?.clientId && item.competence === line?.competence)
  const bank = db.statements.filter((item) => item.clientId === line?.clientId && item.competence === line?.competence)
  const offer = db.offers.find((item) => item.id === contract?.offerId || item.id === intern?.originOfferId)
  const document = db.documents.find((item) => item.offerId === offer?.id)
  const applicant = db.applicants.find((item) => item.id === contract?.applicantId || item.id === intern?.originApplicantId)
  if (!line || !intern) return null
  return (
    <aside className="trail">
      <header className="drawer-head">
        <h2>Trilha de {intern.name}</h2>
        <button className="btn" type="button" onClick={onClose}>Fechar</button>
      </header>
      <div className="stack">
        <p className="hint">A linha da planilha continua selecionada. Esta trilha não troca de página.</p>
        <section>
          <h3>Contrato</h3>
          {contract ? (
            <>
              <p>{contract.enrollment} · {contract.status} · início {contract.startDate}</p>
              <p className="hint">{contract.plan}</p>
              <p className="hint">Partes: {contract.parties}. Jornada: {contract.schedule}. Seguro: {contract.insurance}.</p>
              <p className="hint">Assinaturas: {contract.signatures.map((item) => `${item.party} ${item.signed ? "assinou" : "pendente"}`).join(", ")}.</p>
            </>
          ) : (
            <p className="hint">Sem TCE ligado a esta linha.</p>
          )}
          {personContracts.length > 1 ? <p className="hint">A mesma pessoa tem {personContracts.length} contratos. A identidade não muda quando o contrato muda.</p> : null}
        </section>
        <section>
          <h3>Cobrança consolidada</h3>
          <p>
            Competência {line.competence}. Recebimento {receipt?.status ?? "aberto"} · {brl(receipt?.receivedAmount ?? 0)}.
          </p>
          <p className="hint">Bolsa desta linha {brl(line.bolsa)}. Situação {line.paymentStatus}. {line.paymentStatus === "retido" ? "Continua em custódia." : ""}</p>
        </section>
        <section>
          <h3>Evidência bancária</h3>
          {bank.length === 0 ? <p className="hint">Exceção: não há linha de extrato para este recebimento.</p> : bank.map((item) => (
            <p key={item.id}>{item.description} · {brl(item.amount)} · {item.status}. {item.note}</p>
          ))}
        </section>
        <section>
          <h3>De volta à seleção</h3>
          {applicant ? <p>Candidatura: {applicant.name}{applicant.duplicateOf ? " · inscrição duplicada" : ""}.</p> : <p className="hint">Sem candidatura ligada.</p>}
          {document ? (
            <p>Documento da oferta: {document.title} ({document.filename}). {document.note}</p>
          ) : (
            <p className="hint">Sem ofício da vaga.</p>
          )}
          {offer ? <Link to="/ofertas">Abrir a oferta {offer.course}</Link> : null}
        </section>
      </div>
    </aside>
  )
}

export function PasteBox({ clientId }: { clientId: string }) {
  const { db, competence, setLineBolsa } = useStore()
  const toast = useToast()
  const [text, setText] = useState("")
  const [preview, setPreview] = useState<{ name: string; lineId?: string; amount?: number; why: string }[] | null>(null)
  const closed = db.closedMonths.includes(competence)
  const lines = db.lines.filter((line) => line.clientId === clientId && line.competence === competence)
  const interns = new Map(db.interns.map((intern) => [intern.id, intern]))

  const build = () => {
    const rows = text.split(/\n/).map((row) => row.trim()).filter(Boolean)
    setPreview(rows.map((row) => {
      const [name, raw] = row.split(/[;\t]/)
      const amount = raw ? parseBrl(raw) : null
      const match = lines.find((line) => (interns.get(line.internId)?.name ?? "").toLowerCase().includes((name ?? "").trim().toLowerCase()))
      if (!name?.trim()) return { name: row, why: "Linha vazia." }
      if (amount === null) return { name, why: "Valor inválido. Nada será salvo." }
      if (!match) return { name, amount, why: "Nome não encontrado nesta planilha." }
      if (closed) return { name, lineId: match.id, amount, why: "Mês fechado. Excluído." }
      if (match.paymentStatus === "retido") return { name, lineId: match.id, amount, why: "Retido. Excluído da colagem para não mexer na custódia." }
      return { name: interns.get(match.internId)?.name ?? name, lineId: match.id, amount, why: `De ${formatPlain(match.bolsa)} para ${formatPlain(amount)}.` }
    }))
  }

  return (
    <section className="card">
      <h2>Colar bolsas</h2>
      <p className="hint">Uma pessoa por linha: nome; valor. A prévia aparece antes de salvar. Quem não casa, o mês fechado e o retido ficam de fora.</p>
      <textarea className="input area" value={text} onChange={(event) => { setText(event.target.value); setPreview(null) }} placeholder={"Ana Silva;1500"} />
      <div className="actions">
        <button className="btn" type="button" onClick={build}>Ver prévia</button>
        <button
          className="btn primary"
          type="button"
          disabled={!preview || preview.every((item) => !item.lineId || item.why.startsWith("Mês") || item.why.startsWith("Retido"))}
          onClick={() => {
            const applicable = (preview ?? []).filter((item) => item.lineId && item.amount !== undefined && !item.why.startsWith("Mês") && !item.why.startsWith("Retido") && !item.why.startsWith("Nome") && !item.why.startsWith("Valor"))
            for (const item of applicable) setLineBolsa(item.lineId!, item.amount!)
            toast(applicable.length ? `${applicable.length} bolsas atualizadas.` : "Nada aplicável na prévia.")
            setPreview(null)
            setText("")
          }}
        >
          Salvar o que a prévia aceitou
        </button>
      </div>
      {preview ? (
        <ul className="alert-list">
          {preview.map((item, index) => (
            <li key={`${item.name}-${index}`}>
              <strong>{item.name}</strong>
              <small>{item.why}</small>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function previewFee(rule: { type: "percent"; percent: number } | { type: "fixed"; amount: number }, bolsas: number[]): number {
  if (rule.type === "fixed") return round2(rule.amount * bolsas.length)
  return round2(bolsas.reduce((total, value) => total + value, 0) * (rule.percent / 100))
}

function labelReceipt(status?: string): string {
  if (status === "recebido") return "Recebido"
  if (status === "parcial") return "Parcial"
  return "Em aberto"
}

function labelBank(status: string): string {
  if (status === "conciliado") return "Conciliado"
  if (status === "diferenca") return "Diferença"
  if (status === "devolvido") return "Pix devolvido"
  return "Em aberto"
}
