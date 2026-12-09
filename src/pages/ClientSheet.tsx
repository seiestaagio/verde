import { useMemo, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { copyText, downloadCsv } from "../browser"
import { InternDrawer } from "../components/InternDrawer"
import { MoneyPanel, PasteBox, TrailPanel } from "../components/SheetExtras"
import { ClosedBanner, MoneyInput, PageHeader, Pill, useToast } from "../components/ui"
import { RETENTION_REASONS } from "../domain"
import { brDate, brl, feeFormula, formatPlain, maskPix, monthLabel, norm, parseBrl, plural, ruleLabel } from "../format"
import { clientSummaries, sheetLines } from "../selectors"
import { useStore } from "../store"
import type { FeeRule, PaymentStatus } from "../types"
import { invoiceSummary } from "../texts"

const FILTERS = [
  { id: "todos", label: "Todos" },
  { id: "pendente", label: "Pendentes" },
  { id: "pago", label: "Pagos" },
  { id: "retido", label: "Retidos" },
] as const

export function ClientSheet() {
  const { clientId = "" } = useParams()
  const [params] = useSearchParams()
  const { db, competence, role, openCompetence, setFeeRule, setLineBolsa, setLineStatus, setReceipt, correctClosedLine } = useStore()
  const toast = useToast()
  const client = db.clients.find((item) => item.id === clientId)
  const opened = db.openedMonths.includes(competence)
  const summary = useMemo(() => clientSummaries(db, competence).find((item) => item.client.id === clientId), [db, competence, clientId])
  const lines = useMemo(() => sheetLines(db, clientId, competence), [db, clientId, competence])
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>(initialFilter(params.get("foco")))
  const [sort, setSort] = useState<"nome" | "bolsa" | "status">("nome")
  const [internId, setInternId] = useState<string | null>(null)
  const [trailId, setTrailId] = useState<string | null>(null)
  const [correction, setCorrection] = useState({ bolsa: "", reason: "" })
  const closed = db.closedMonths.includes(competence)
  const revealPix = role === "financeiro"
  if (!client || !summary) {
    return (
      <div className="page">
        <PageHeader title="Cliente não encontrado" />
        <Link to="/clientes">Voltar para clientes</Link>
      </div>
    )
  }

  const visible = lines
    .filter((row) => (filter === "todos" ? true : row.line.paymentStatus === filter))
    .filter((row) => norm(`${row.intern.name} ${row.intern.course} ${row.intern.pixKey}`).includes(norm(query)))
    .slice()
    .sort((a, b) => {
      if (sort === "bolsa") return b.line.bolsa - a.line.bolsa || a.intern.name.localeCompare(b.intern.name, "pt-BR")
      if (sort === "status") return a.line.paymentStatus.localeCompare(b.line.paymentStatus) || a.intern.name.localeCompare(b.intern.name, "pt-BR")
      return a.intern.name.localeCompare(b.intern.name, "pt-BR")
    })
  const advanced = lines.filter((row) => row.line.paymentStatus === "pago" && summary.receipt === "aberto").length
  const formula = feeFormula(client.feeRule, summary.bolsa, summary.count, summary.fee)

  const copySummary = async () => {
    const text = invoiceSummary({
      clientName: client.name,
      cnpj: client.cnpj,
      competence,
      count: summary.count,
      bolsa: summary.bolsa,
      fee: summary.fee,
      total: summary.total,
      rule: client.feeRule,
      receipt: summary.receipt,
      receivedAt: summary.receivedAt,
      receivedAmount: summary.receivedAmount,
      retainedCount: summary.retainedCount,
    })
    const ok = await copyText(text)
    toast(ok ? "Resumo copiado. Pode colar no WhatsApp ou no e-mail." : "Não foi possível copiar.")
  }

  const exportSheet = () => {
    downloadCsv(`verde-${slug(client.name)}-${competence}.csv`, [
      ["Estagiário", "Curso", "Bolsa", "Taxa", "Banco", "Agência", "Conta", "Pix", "Situação", "Motivo", "Pago em"],
      ...lines.map((row) => [
        row.intern.name,
        row.intern.course,
        formatPlain(row.line.bolsa),
        formatPlain(row.feeShare),
        row.intern.bank,
        row.intern.agency,
        row.intern.account,
        row.intern.pixKey,
        labelStatus(row.line.paymentStatus),
        row.line.retentionReason ?? "",
        row.line.paidAt ? brDate(row.line.paidAt) : "",
      ]),
    ])
  }

  return (
    <div className="page">
      <PageHeader
        title={client.name}
        lede={`${client.city} · ${client.cnpj} · contato ${client.contact} · pagamento combinado no dia ${client.payDay}. ${monthLabel(competence)}.`}
        actions={
          <>
            <Link className="btn" to="/clientes">
              Todos os clientes
            </Link>
            <button className="btn" type="button" onClick={() => void copySummary()} disabled={!opened || summary.count === 0}>
              Copiar resumo
            </button>
            <button className="btn" type="button" onClick={exportSheet} disabled={!opened || summary.count === 0}>
              Exportar planilha
            </button>
            {summary.receipt === "recebido" ? (
              <button className="btn" type="button" onClick={() => setReceipt(client.id, competence, "aberto")}>
                Reabrir recebimento
              </button>
            ) : (
              <button className="btn primary" type="button" disabled={summary.total === 0} onClick={() => setReceipt(client.id, competence, "recebido")}>
                Marcar consolidado como recebido
              </button>
            )}
          </>
        }
      />
      {!opened ? <ClosedBanner ymLabel={monthLabel(competence)} onOpen={() => openCompetence(competence)} /> : null}
      {closed ? (
        <div className="banner slim">
          <div>
            <strong>Competência fechada.</strong>
            <p>A planilha não muda por edição direta. Uma correção posterior pede motivo e fica no histórico.</p>
            {db.corrections.filter((item) => item.competence === competence).map((item) => (
              <p key={item.id}>{item.internName}: {item.before} → {item.after}. {item.reason}</p>
            ))}
          </div>
        </div>
      ) : null}
      {role !== "financeiro" ? <p className="hint">Papel Operação: a chave Pix aparece mascarada. O papel Financeiro, no topo, mostra a chave inteira.</p> : null}
      {opened ? (
        <>
          <MoneyPanel clientId={client.id} />
          <PasteBox clientId={client.id} />
          {closed ? (
            <section className="card">
              <h2>Correção posterior</h2>
              <div className="filters">
                <input className="input" placeholder="Nova bolsa" value={correction.bolsa} onChange={(event) => setCorrection({ ...correction, bolsa: event.target.value })} />
                <input className="input grow" placeholder="Motivo obrigatório" value={correction.reason} onChange={(event) => setCorrection({ ...correction, reason: event.target.value })} />
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    const parsed = parseBrl(correction.bolsa)
                    const target = lines[0]
                    if (!target || parsed === null || !correction.reason.trim()) {
                      toast("Informe o valor e o motivo. A correção só vale em mês fechado.")
                      return
                    }
                    const ok = correctClosedLine(target.line.id, parsed, correction.reason)
                    toast(ok ? "Correção registrada com o motivo." : "A competência precisa estar fechada.")
                  }}
                >
                  Registrar correção
                </button>
              </div>
            </section>
          ) : null}
          <section className="card fee-card">
            <FeeEditor rule={client.feeRule} onChange={(rule) => setFeeRule(client.id, rule)} />
            <div>
              <p className="formula">{formula}</p>
              <p className="hint">
                Total do cliente {brl(summary.total)} = bolsas {brl(summary.bolsa)} + taxa {brl(summary.fee)}. A regra vale para os meses visíveis neste protótipo.
              </p>
              <p>
                {summary.receipt === "recebido" ? (
                  <Pill tone="ok">Recebido em {brDate(summary.receivedAt)}</Pill>
                ) : summary.receipt === "parcial" ? (
                  <Pill tone="hold">Parcial · residual {brl(summary.total - summary.receivedAmount)}</Pill>
                ) : (
                  <Pill tone="wait">Recebimento em aberto</Pill>
                )}
              </p>
            </div>
          </section>
          {advanced > 0 ? (
            <div className="banner slim">
              <p>
                {advanced} bolsa{advanced === 1 ? "" : "s"} já marcada{advanced === 1 ? "" : "s"} como paga e o cliente ainda não pagou o consolidado.
              </p>
            </div>
          ) : null}
          {summary.count === 0 ? (
            <div className="empty">
              <strong>Nenhum estagiário nesta competência.</strong>
              <p>Quem teve baixa ou contrato encerrado antes do mês não entra. O histórico continua nos meses anteriores.</p>
            </div>
          ) : (
            <>
              <div className="filters">
                <input className="input grow" placeholder="Buscar estagiário ou Pix" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Buscar na planilha" />
                {FILTERS.map((item) => (
                  <button key={item.id} className={filter === item.id ? "btn primary" : "btn"} type="button" onClick={() => setFilter(item.id)}>
                    {item.label}
                  </button>
                ))}
              </div>
              {filter !== "todos" || query ? <p className="hint">Os totais do rodapé são do cliente inteiro. O filtro só esconde linhas.</p> : null}
              <div className="table-wrap sheet-wrap">
                <table className="data sheet">
                  <thead>
                    <tr>
                      <th>
                        <button className="sort" type="button" onClick={() => setSort("nome")}>Estagiário</button>
                      </th>
                      <th className="num">
                        <button className="sort" type="button" onClick={() => setSort("bolsa")}>Bolsa</button>
                      </th>
                      <th className="num">Taxa</th>
                      <th>Banco</th>
                      <th>Pix</th>
                      <th>
                        <button className="sort" type="button" onClick={() => setSort("status")}>Situação</button>
                      </th>
                      <th>Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((row, index) => (
                      <SheetRow
                        key={row.line.id}
                        row={row}
                        index={index}
                        selected={trailId === row.line.id}
                        revealPix={revealPix}
                        onBolsa={(value) => setLineBolsa(row.line.id, value)}
                        onStatus={(status, reason) => setLineStatus(row.line.id, status, reason)}
                        onOpen={() => setInternId(row.intern.id)}
                        onTrail={() => setTrailId(row.line.id)}
                        onCopy={(text, message) => void copyText(text).then((ok) => toast(ok ? message : "Não foi possível copiar."))}
                      />
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>{plural(summary.count, "estagiário", "estagiários")}</td>
                      <td className="num">{brl(summary.bolsa)}</td>
                      <td className="num">{brl(summary.fee)}</td>
                      <td colSpan={4}>
                        Total a receber {brl(summary.total)} · {plural(summary.paidCount, "pago", "pagos")} · {plural(summary.pendingCount, "pendente", "pendentes")} · {plural(summary.retainedCount, "retido", "retidos")}
                        {summary.retainedBolsa > 0 ? ` · custódia ${brl(summary.retainedBolsa)}` : ""}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </>
      ) : null}
      {trailId ? <TrailPanel lineId={trailId} onClose={() => setTrailId(null)} /> : null}
      {internId ? <InternDrawer internId={internId} onClose={() => setInternId(null)} /> : null}
    </div>
  )
}

function SheetRow({
  row,
  index,
  selected,
  revealPix,
  onBolsa,
  onStatus,
  onOpen,
  onTrail,
  onCopy,
}: {
  row: ReturnType<typeof sheetLines>[number]
  index: number
  selected: boolean
  revealPix: boolean
  onBolsa: (value: number) => void
  onStatus: (status: PaymentStatus, reason?: string) => void
  onOpen: () => void
  onTrail: () => void
  onCopy: (text: string, message: string) => void
}) {
  const line = row.line
  const intern = row.intern
  const [reasonMode, setReasonMode] = useState(line.retentionReason && !RETENTION_REASONS.includes(line.retentionReason as (typeof RETENTION_REASONS)[number]) ? "outro" : "lista")
  const missingReason = line.paymentStatus !== "retido"
  return (
    <tr className={selected ? "selected" : undefined}>
      <td>
        <button className="linkish" type="button" onClick={onOpen}>
          {intern.name}
        </button>
        <button className="btn small" type="button" onClick={onTrail}>Trilha</button>
        <small className="muted block">{intern.course}</small>
      </td>
      <td className="num">
        <MoneyInput
          label={`Bolsa de ${intern.name}`}
          value={line.bolsa}
          marker={String(index)}
          onCommit={onBolsa}
          onEnter={() => document.querySelector<HTMLInputElement>(`[data-bolsa="${index + 1}"]`)?.focus()}
        />
      </td>
      <td className="num">{brl(row.feeShare)}</td>
      <td className="pay-cell">
        <small className="bank-line">
          {intern.bank || "Banco não cadastrado"}
          {intern.agency ? ` · Ag ${intern.agency}` : ""}
          {intern.account ? ` · Cc ${intern.account}` : ""}
        </small>
        <button
          className="btn small"
          type="button"
          onClick={() => onCopy([intern.bank, intern.agency && `Agência ${intern.agency}`, intern.account && `Conta ${intern.account}`, intern.pixKey && `Pix ${intern.pixKey}`].filter(Boolean).join("\n"), "Dados bancários copiados.")}
        >
          Copiar
        </button>
      </td>
      <td className="pay-cell">
        {intern.pixKey ? (
          <>
            <small title={revealPix ? intern.pixKey : "Chave oculta no papel Operação"}>{maskPix(intern.pixKey, revealPix)}</small>
            <button className="btn small" type="button" disabled={!revealPix} onClick={() => onCopy(intern.pixKey, "Chave Pix copiada.")}>
              Copiar Pix
            </button>
          </>
        ) : (
          <button className="linkish" type="button" onClick={onOpen}>
            Cadastrar Pix
          </button>
        )}
      </td>
      <td>
        <select
          className="input"
          aria-label={`Situação de ${intern.name}`}
          value={line.paymentStatus}
          onChange={(event) => {
            const next = event.target.value as PaymentStatus
            if (next === "retido") onStatus("retido", line.retentionReason || RETENTION_REASONS[0])
            else onStatus(next)
          }}
        >
          <option value="pendente">Pendente</option>
          <option value="pago">Pago</option>
          <option value="retido">Retido</option>
        </select>
        {line.paidAt ? <small className="muted block">em {brDate(line.paidAt)}</small> : null}
      </td>
      <td>
        {line.paymentStatus === "retido" ? (
          <div className="stack tight">
            <select
              className="input"
              aria-label={`Motivo da retenção de ${intern.name}`}
              value={reasonMode === "outro" ? "outro" : line.retentionReason || RETENTION_REASONS[0]}
              onChange={(event) => {
                if (event.target.value === "outro") {
                  setReasonMode("outro")
                  return
                }
                setReasonMode("lista")
                onStatus("retido", event.target.value)
              }}
            >
              {RETENTION_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
              <option value="outro">Outro motivo</option>
            </select>
            {reasonMode === "outro" ? (
              <input
                className="input"
                aria-label={`Motivo livre de ${intern.name}`}
                defaultValue={RETENTION_REASONS.includes(line.retentionReason as (typeof RETENTION_REASONS)[number]) ? "" : line.retentionReason}
                placeholder="Descreva o motivo"
                onBlur={(event) => {
                  const value = event.target.value.trim()
                  if (value) onStatus("retido", value)
                }}
              />
            ) : null}
          </div>
        ) : (
          <span className="muted">{missingReason ? "—" : ""}</span>
        )}
      </td>
    </tr>
  )
}

function FeeEditor({ rule, onChange }: { rule: FeeRule; onChange: (rule: FeeRule) => void }) {
  const [percent, setPercent] = useState(rule.type === "percent" ? String(rule.percent) : "10")
  const [fixed, setFixed] = useState(rule.type === "fixed" ? formatPlain(rule.amount) : formatPlain(150))
  return (
    <fieldset className="fee">
      <legend>Regra da taxa</legend>
      <label>
        <input type="radio" name="fee-type" checked={rule.type === "percent"} onChange={() => onChange({ type: "percent", percent: numberOr(percent, 10) })} />
        Percentual da bolsa
      </label>
      <label>
        <input type="radio" name="fee-type" checked={rule.type === "fixed"} onChange={() => onChange({ type: "fixed", amount: numberOr(fixed.replace(/\./g, "").replace(",", "."), 150) })} />
        Valor fixo por estagiário
      </label>
      {rule.type === "percent" ? (
        <label className="field">
          Percentual
          <input
            className="input cell-input"
            inputMode="decimal"
            value={percent}
            onChange={(event) => setPercent(event.target.value)}
            onBlur={() => {
              const value = Math.min(100, Math.max(0, numberOr(percent, rule.percent)))
              setPercent(String(value))
              onChange({ type: "percent", percent: value })
            }}
          />
        </label>
      ) : (
        <label className="field">
          Valor
          <input
            className="input cell-input"
            inputMode="decimal"
            value={fixed}
            onChange={(event) => setFixed(event.target.value)}
            onBlur={() => {
              const value = Math.max(0, numberOr(fixed.replace(/\./g, "").replace(",", "."), rule.type === "fixed" ? rule.amount : 0))
              setFixed(formatPlain(value))
              onChange({ type: "fixed", amount: value })
            }}
          />
        </label>
      )}
      <p className="hint">Agora: {ruleLabel(rule)}. Inclui estagiário retido.</p>
    </fieldset>
  )
}

function initialFilter(value: string | null): (typeof FILTERS)[number]["id"] {
  if (value === "pendente" || value === "pago" || value === "retido") return value
  return "todos"
}

function labelStatus(status: PaymentStatus): string {
  if (status === "pago") return "Pago"
  if (status === "retido") return "Retido"
  return "Pendente"
}

function slug(value: string): string {
  return norm(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cliente"
}

function numberOr(value: string, fallback: number): number {
  const parsed = Number(value.trim().replace(",", "."))
  return Number.isFinite(parsed) ? parsed : fallback
}
