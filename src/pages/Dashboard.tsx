import { useMemo, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { downloadCsv } from "../browser"
import { HOJE } from "../domain"
import { brDate, brl, competenceSlash, formatPlain, monthLabel, monthShort, plural } from "../format"
import {
  advancedRepasses,
  clientSummaries,
  contractAlerts,
  custodyAfterBaixa,
  monthMoney,
  monthSeries,
  recessoAlerts,
  recessoCalendar,
  repasseRows,
} from "../selectors"
import { useStore } from "../store"
import { ClosedBanner, PageHeader } from "../components/ui"

export function Dashboard() {
  const { db, competence, openCompetence } = useStore()
  const opened = db.openedMonths.includes(competence)
  const money = useMemo(() => monthMoney(db, competence), [db, competence])
  const result = money.result
  const oldCustody = useMemo(() => custodyAfterBaixa(db), [db])
  const clients = useMemo(() => clientSummaries(db, competence), [db, competence])
  const unpaid = clients.filter((item) => item.receipt === "aberto" && item.total > 0)
  const pending = useMemo(() => repasseRows(db, competence, "pendente"), [db, competence])
  const retained = useMemo(() => repasseRows(db, competence, "retido"), [db, competence])
  const contracts = useMemo(() => contractAlerts(db), [db])
  const recessos = useMemo(() => recessoAlerts(db), [db])
  const calendar = useMemo(() => recessoCalendar(db), [db])
  const series = useMemo(() => monthSeries(db), [db])
  const advanced = advancedRepasses(db, competence)
  const expenses = db.expenses.filter((item) => item.competence === competence)
  const maxBar = Math.max(1, ...series.flatMap((item) => [Math.abs(item.competence), Math.abs(item.cash)]))

  const exportMonth = () => {
    downloadCsv(`verde-clientes-${competence}.csv`, [
      ["Cliente", "CNPJ", "Estagiários", "Bolsas", "Taxa", "Total", "Recebimento", "Pagos", "Pendentes", "Retidos"],
      ...clients.map((item) => [
        item.client.name,
        item.client.cnpj,
        String(item.count),
        formatPlain(item.bolsa),
        formatPlain(item.fee),
        formatPlain(item.total),
        item.receipt === "recebido" ? "Recebido" : "Em aberto",
        String(item.paidCount),
        String(item.pendingCount),
        String(item.retainedCount),
      ]),
    ])
  }

  return (
    <div className="page">
      <PageHeader
        title="Dashboard"
        lede={`Competência de ${monthLabel(competence).toLowerCase()}. O resultado usa taxas, outras receitas e despesas da Verde. Bolsas ficam fora, mesmo que o caixa ande no mês seguinte.`}
        actions={
          <button className="btn" type="button" onClick={exportMonth} disabled={!opened}>
            Exportar resumo do mês
          </button>
        }
      />
      {!opened ? <ClosedBanner ymLabel={monthLabel(competence)} onOpen={() => openCompetence(competence)} /> : null}

      <p className="section-label">Três números do mês — independentes</p>
      <div className="kpi-grid">
        <a className="kpi" href="#dre">
          <span>Gerado</span>
          <strong className={money.generated < 0 ? "neg" : ""}>{brl(money.generated)}</strong>
          <small>Taxas da competência + outras receitas − despesas. Sem bolsa.</small>
        </a>
        <Link className="kpi" to="/financeiro?aba=extrato">
          <span>Entrou no caixa</span>
          <strong className={money.cashIn < 0 ? "neg" : ""}>{brl(money.cashIn)}</strong>
          <small>Só a taxa já alocada + receitas recebidas − despesas pagas.</small>
        </Link>
        <a className="kpi" href="#retidos">
          <span>Dinheiro de terceiros no banco</span>
          <strong>{brl(money.thirdParty)}</strong>
          <small>Bolsas e custódia de retido que já entraram. Não é lucro.</small>
        </a>
      </div>

      <p className="section-label">Dinheiro que passa pela Verde — fora do resultado</p>
      {opened ? (
        <div className="kpi-grid">
          <Link className="kpi" to="/clientes?situacao=aberto">
            <span>Clientes em aberto</span>
            <strong>{brl(unpaid.reduce((total, item) => total + item.total, 0))}</strong>
            <small>
              {unpaid.length} cliente{unpaid.length === 1 ? "" : "s"} · consolidado de bolsas + taxa
            </small>
          </Link>
          <a className="kpi" href="#pendentes">
            <span>Repasses pendentes</span>
            <strong>{brl(result.bolsaPendente)}</strong>
            <small>
              {plural(pending.length, "estagiário ainda não pago", "estagiários ainda não pagos")}
            </small>
          </a>
          <a className="kpi" href="#retidos">
            <span>Retidos em custódia</span>
            <strong>{brl(result.bolsaRetida)}</strong>
            <small>Não é lucro. Fica com a Verde até o pagamento.</small>
          </a>
        </div>
      ) : (
        <p className="hint">Os cartões de repasse aparecem depois de abrir a competência.</p>
      )}

      {oldCustody.length > 0 ? (
        <div className="banner slim">
          <p>
            Custódia depois da baixa: {oldCustody.slice(0, 3).map((item) => `${item.name} (${item.clientName}, ${item.line.competence}, ${brl(item.line.bolsa)})`).join("; ")}.
            A baixa não zerou o saldo retido.
          </p>
        </div>
      ) : null}

      {advanced > 0 ? (
        <div className="banner slim">
          <p>
            {advanced} repasse{advanced === 1 ? "" : "s"} marcado{advanced === 1 ? "" : "s"} como pago com o cliente ainda em aberto. A Verde
            adiantou a bolsa. Isso não muda o resultado, mas sai do caixa.
          </p>
        </div>
      ) : null}

      <div className="split">
        <section className="card" id="clientes-abertos">
          <h2>Clientes sem pagamento</h2>
          {unpaid.length === 0 ? (
            <p className="hint">{opened ? "Nenhum consolidado em aberto nesta competência." : "Competência ainda não aberta."}</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th className="num">Total</th>
                    <th className="num">Taxa</th>
                  </tr>
                </thead>
                <tbody>
                  {unpaid.map((item) => (
                    <tr key={item.client.id}>
                      <td>
                        <Link to={`/clientes/${item.client.id}`}>{item.client.name}</Link>
                        <small className="muted block">vence dia {item.client.payDay}</small>
                      </td>
                      <td className="num">{brl(item.total)}</td>
                      <td className="num">{brl(item.fee)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="card" id="pendentes">
          <h2>Repasses ainda pendentes</h2>
          <Expandable
            rows={pending}
            empty={opened ? "Nenhum repasse pendente." : "Competência ainda não aberta."}
            render={(item) => (
              <>
                <td>
                  <Link to={`/clientes/${item.clientId}?foco=pendente`}>{item.internName}</Link>
                  <small className="muted block">{item.clientName}</small>
                </td>
                <td className="num">{brl(item.line.bolsa)}</td>
              </>
            )}
          />
        </section>
      </div>

      <section className="card" id="retidos">
        <h2>Pagamentos retidos e o motivo</h2>
        {retained.length === 0 ? (
          <p className="hint">{opened ? "Nenhuma bolsa retida nesta competência." : "Competência ainda não aberta."}</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Estagiário</th>
                  <th>Cliente</th>
                  <th>Motivo</th>
                  <th className="num">Bolsa</th>
                </tr>
              </thead>
              <tbody>
                {retained.map((item) => (
                  <tr key={item.line.id}>
                    <td>
                      <Link to={`/clientes/${item.clientId}?foco=retido`}>{item.internName}</Link>
                    </td>
                    <td>{item.clientName}</td>
                    <td>{item.line.retentionReason}</td>
                    <td className="num">{brl(item.line.bolsa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Contratos e recesso</h2>
        <p className="hint">Referência do protótipo: {brDate(HOJE)}. Estes alertas vêm do cadastro, não da competência selecionada. O recesso de 30 dias é devido a cada 12 meses.</p>
        <div className="split">
          <AlertList title="Contratos" rows={contracts} empty="Nenhum contrato vencido ou a vencer em 45 dias." />
          <AlertList title="Recesso de 12 meses sem programação" rows={recessos} empty="Nenhum recesso de 12 meses pendente de programação." />
        </div>
        <h3>Recesso em andamento ou nos próximos 30 dias</h3>
        <AlertList title="" rows={calendar} empty="Ninguém em recesso neste intervalo." />
      </section>

      <section className="card" id="dre">
        <div className="card-head">
          <h2>Fechamento — comparativo e resultado</h2>
          <button className="btn" type="button" onClick={exportMonth} disabled={!opened}>
            Exportar CSV
          </button>
        </div>
        <div className="legend">
          <span><i className="swatch competence" /> Competência</span>
          <span><i className="swatch cash" /> Caixa</span>
        </div>
        <div className="chart" role="img" aria-label="Comparativo de resultado dos meses abertos">
          {series.map((item) => (
            <div className="chart-col" key={item.ym}>
              <div className="chart-bars">
                <div className={`chart-bar ${item.competence < 0 ? "neg" : ""}`} style={{ height: `${(Math.abs(item.competence) / maxBar) * 100}%` }} title={`Competência ${brl(item.competence)}`} />
                <div className={`chart-bar cash ${item.cash < 0 ? "neg" : ""}`} style={{ height: `${(Math.abs(item.cash) / maxBar) * 100}%` }} title={`Caixa ${brl(item.cash)}`} />
              </div>
              <div className="chart-label">
                <strong>{monthShort(item.ym)}</strong>
                <span>{brl(item.competence)}</span>
                <span className="muted">{brl(item.cash)}</span>
              </div>
            </div>
          ))}
        </div>
        <table className="data dre">
          <tbody>
            <tr className="group"><td colSpan={2}>Receitas da competência {competenceSlash(competence)}</td></tr>
            <tr><td>Taxas de serviço previstas</td><td className="num">{brl(result.feeExpected)}</td></tr>
            <tr><td>Outras receitas</td><td className="num">{brl(result.extraExpected)}</td></tr>
            <tr className="group"><td colSpan={2}>Despesas operacionais</td></tr>
            {db.categories.map((category) => {
              const total = expenses.filter((item) => item.categoryId === category.id).reduce((sum, item) => sum + item.amount, 0)
              if (total === 0) return null
              return (
                <tr key={category.id}>
                  <td className="indent">{category.name}</td>
                  <td className="num">{brl(total)}</td>
                </tr>
              )
            })}
            <tr><td>Total de despesas</td><td className="num">{brl(result.expenseExpected)}</td></tr>
            <tr className="total"><td>Resultado da competência</td><td className="num">{brl(result.resultCompetence)}</td></tr>
            <tr className="group"><td colSpan={2}>Realizado em caixa</td></tr>
            <tr><td>Taxas recebidas</td><td className="num">{brl(result.feeReceived)}</td></tr>
            <tr><td>Outras receitas recebidas</td><td className="num">{brl(result.extraReceived)}</td></tr>
            <tr><td>Despesas pagas</td><td className="num">{brl(result.expensePaid)}</td></tr>
            <tr className="total"><td>Resultado em caixa</td><td className="num">{brl(result.resultCash)}</td></tr>
          </tbody>
        </table>
        <p className="hint">Bolsas e repasses não entram neste demonstrativo. Valor retido é custódia, não lucro.</p>
      </section>
    </div>
  )
}

function Expandable<T extends { line: { id: string } }>({
  rows,
  empty,
  render,
}: {
  rows: T[]
  empty: string
  render: (row: T) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const visible = open ? rows : rows.slice(0, 8)
  if (rows.length === 0) return <p className="hint">{empty}</p>
  return (
    <>
      <div className="table-wrap">
        <table className="data">
          <tbody>{visible.map((row) => <tr key={row.line.id}>{render(row)}</tr>)}</tbody>
        </table>
      </div>
      {rows.length > 8 ? (
        <button className="btn small" type="button" onClick={() => setOpen((value) => !value)}>
          {open ? "Mostrar menos" : `Mostrar todos os ${rows.length}`}
        </button>
      ) : null}
    </>
  )
}

function AlertList({ title, rows, empty }: { title: string; rows: { intern: { id: string; name: string; endDate: string }; clientName: string; detail: string }[]; empty: string }) {
  const [open, setOpen] = useState(false)
  const visible = open ? rows : rows.slice(0, 6)
  return (
    <div>
      {title ? <h3>{title}</h3> : null}
      {rows.length === 0 ? <p className="hint">{empty}</p> : null}
      <ul className="alert-list">
        {visible.map((item) => (
          <li key={item.intern.id}>
            <Link to={`/estagiarios?foco=${item.intern.id}`}>{item.intern.name}</Link>
            <small>
              {item.clientName} · {item.detail} · término {brDate(item.intern.endDate)}
            </small>
          </li>
        ))}
      </ul>
      {rows.length > 6 ? (
        <button className="btn small" type="button" onClick={() => setOpen((value) => !value)}>
          {open ? "Mostrar menos" : `Mais ${rows.length - 6}`}
        </button>
      ) : null}
    </div>
  )
}
