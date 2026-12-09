import { useMemo, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { downloadCsv } from "../browser"
import { brl, formatPlain, monthLabel, norm, plural, ruleLabel } from "../format"
import { clientSummaries } from "../selectors"
import { useStore } from "../store"
import { ClosedBanner, PageHeader, Pill } from "../components/ui"

export function Clients() {
  const { db, competence, openCompetence } = useStore()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const opened = db.openedMonths.includes(competence)
  const [query, setQuery] = useState("")
  const [situacao, setSituacao] = useState(params.get("situacao") === "aberto" ? "aberto" : "todos")
  const rows = useMemo(() => clientSummaries(db, competence), [db, competence])
  const visible = rows.filter((row) => {
    if (situacao === "aberto" && (row.receipt !== "aberto" || row.total === 0)) return false
    if (situacao === "recebido" && row.receipt !== "recebido") return false
    if (!query.trim()) return true
    return norm(row.client.name).includes(norm(query))
  })

  const exportRows = () => {
    downloadCsv(`verde-clientes-${competence}.csv`, [
      ["Cliente", "CNPJ", "Cidade", "Regra", "Estagiários", "Bolsas", "Taxa", "Total", "Recebimento", "Pagos", "Pendentes", "Retidos"],
      ...visible.map((row) => [
        row.client.name,
        row.client.cnpj,
        row.client.city,
        ruleLabel(row.client.feeRule),
        String(row.count),
        formatPlain(row.bolsa),
        formatPlain(row.fee),
        formatPlain(row.total),
        row.receipt === "recebido" ? "Recebido" : "Em aberto",
        String(row.paidCount),
        String(row.pendingCount),
        String(row.retainedCount),
      ]),
    ])
  }

  return (
    <div className="page">
      <PageHeader
        title="Clientes e Repasses"
        lede="Um consolidado por cliente: bolsas mais a taxa. Abra a planilha para lançar os estagiários do mês."
        actions={
          <button className="btn" type="button" onClick={exportRows} disabled={!opened}>
            Exportar CSV
          </button>
        }
      />
      {!opened ? <ClosedBanner ymLabel={monthLabel(competence)} onOpen={() => openCompetence(competence)} /> : null}
      <div className="filters">
        <input className="input grow" placeholder="Buscar cliente" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Buscar cliente" />
        <select className="input" aria-label="Situação do recebimento" value={situacao} onChange={(event) => setSituacao(event.target.value)}>
          <option value="todos">Todos</option>
          <option value="aberto">Em aberto</option>
          <option value="recebido">Recebidos</option>
        </select>
      </div>
      {!opened ? null : visible.length === 0 ? (
        <p className="hint">Nenhum cliente neste filtro.</p>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Cliente</th>
                <th className="num">Estagiários</th>
                <th className="num">Bolsas</th>
                <th className="num">Taxa</th>
                <th className="num">Total</th>
                <th>Recebimento</th>
                <th>Repasses</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.client.id} className="clickable" onClick={() => navigate(`/clientes/${row.client.id}`)}>
                  <td>
                    <Link to={`/clientes/${row.client.id}`} onClick={(event) => event.stopPropagation()}>
                      {row.client.name}
                    </Link>
                    <small className="muted block">
                      {row.client.city} · {ruleLabel(row.client.feeRule)} · dia {row.client.payDay}
                    </small>
                  </td>
                  <td className="num">{row.count}</td>
                  <td className="num">{brl(row.bolsa)}</td>
                  <td className="num">{brl(row.fee)}</td>
                  <td className="num">{brl(row.total)}</td>
                  <td>
                    {row.count === 0 ? (
                      <span className="muted">Sem estagiários</span>
                    ) : (
                      <Pill tone={row.receipt === "recebido" ? "ok" : row.receipt === "parcial" ? "hold" : "wait"}>
                        {row.receipt === "recebido" ? "Recebido" : row.receipt === "parcial" ? "Parcial" : "Em aberto"}
                      </Pill>
                    )}
                  </td>
                  <td>
                    <small>
                      {plural(row.paidCount, "pago", "pagos")} · {plural(row.pendingCount, "pendente", "pendentes")} · {plural(row.retainedCount, "retido", "retidos")}
                    </small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
