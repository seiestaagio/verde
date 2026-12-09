import { Link } from "react-router-dom"
import { fecharMes, pastaPix, pisoDaCompetencia, proximoMes } from "../domain"
import { brl, monthLabel, sum } from "../format"
import { useStore } from "../store"

export function Dashboard() {
  const { db, competence } = useStore()
  const folhas = fecharMes(db, competence)
  const bolsa = sum(folhas.map((item) => item.bolsa))
  const taxa = sum(folhas.map((item) => item.taxa))
  const iss = sum(folhas.map((item) => item.iss))
  const unidade = sum(folhas.map((item) => item.unidade))
  const caixa = sum(folhas.map((item) => item.matriz))
  const pix = db.pix.filter((item) => item.refCompetence === competence)
  const bloqueados = pix.filter((item) => item.pendencia && !item.regularizedOn)
  const boletosDoMes = db.boletos.filter((item) => item.dueOn.startsWith(competence))
  const abaco = folhas.find((item) => item.client.id === "abaco")
  const boletoAbaco = db.boletos.find((item) => item.id === "b-abaco")

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Fechamento de {monthLabel(competence).toLowerCase()}</h1>
          <p className="lede">
            Três calendários. A folha fecha no dia 30, mês comercial de 30 dias. O boleto sai no fim do mês e vence no mês seguinte. O Pix do estagiário fica na pasta de {monthLabel(pastaPix(competence)).toLowerCase()}, referente a esta competência.
          </p>
        </div>
      </header>

      <div className="kpi-grid">
        <Link className="kpi" to="/folha">
          <span>Bolsa a repassar</span>
          <strong>{brl(bolsa)}</strong>
          <small>Receber da folha: bolsa × dias ÷ 30, mais o descanso. Não é receita.</small>
        </Link>
        <Link className="kpi" to="/boletos">
          <span>Taxa, base da nota</span>
          <strong>{brl(taxa)}</strong>
          <small>Piso deste mês {brl(pisoDaCompetencia(competence))}. A NFS-e sai só deste valor. ISS retido {brl(iss)}.</small>
        </Link>
        <Link className="kpi" to="/unidades">
          <span>Caixa da SEI</span>
          <strong>{brl(caixa)}</strong>
          <small>Taxa menos ISS e menos a parte da unidade ({brl(unidade)}). A bolsa não entra.</small>
        </Link>
      </div>

      {competence === "2026-01" && abaco && boletoAbaco ? (
        <section className="card">
          <h2>O boleto de janeiro não é a folha de janeiro</h2>
          <p>
            Ábaco, documento {boletoAbaco.documentNo}, emitido em 19/12/2025, vencimento 02/01/2026: <strong>{brl(boletoAbaco.amount)}</strong> (bolsa R$ 900 + piso antigo R$ 135,07). A folha de janeiro do mesmo cliente já está no piso novo: <strong>{brl(abaco.cobrar)}</strong> (900 + {brl(pisoDaCompetencia("2026-01"))}). Esse valor será o boleto seguinte, com vencimento em fevereiro.
          </p>
        </section>
      ) : null}

      <div className="split">
        <section className="card">
          <h2>Folha desta competência</h2>
          <table className="data">
            <thead>
              <tr>
                <th>Cliente</th>
                <th className="num">Bolsa</th>
                <th className="num">Taxa</th>
                <th className="num">A cobrar</th>
              </tr>
            </thead>
            <tbody>
              {folhas.map((item) => (
                <tr key={item.client.id}>
                  <td>
                    <Link to={`/folha/${item.client.id}`}>{item.client.name}</Link>
                    <small className="muted block">{item.client.fee === "piso" ? `Piso ${brl(pisoDaCompetencia(competence))}` : `Taxa fixa ${brl(item.client.feeAmount ?? 0)}`} · {item.client.boletoMode === "separado" ? "dois boletos" : "boleto único"}</small>
                  </td>
                  <td className="num">{brl(item.bolsa)}</td>
                  <td className="num">{brl(item.taxa)}</td>
                  <td className="num">{brl(item.cobrar)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="card">
          <h2>Pix da pasta {monthLabel(pastaPix(competence)).toLowerCase()}</h2>
          <p className="hint">{bloqueados.length} linha(s) travada(s) por TCE, encerramento ou rescisão. A pendência atrasa; não apaga o valor.</p>
          <ul className="alert-list">
            {pix.slice(0, 6).map((item) => {
              const intern = db.interns.find((person) => person.id === item.internId)
              return (
                <li key={item.id}>
                  <Link to="/pix">{intern?.name}</Link>
                  <small>
                    {item.pendencia ? `Pendência ${item.pendencia}` : "Sem pendência"}
                    {item.paidOn ? ` · pago em ${item.paidOn.split("-").reverse().join("/")}` : " · ainda não pago"}
                  </small>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      {boletosDoMes.length > 0 ? (
        <section className="card">
          <h2>Boletos que vencem em {monthLabel(competence).toLowerCase()}</h2>
          <p className="hint">Eles pagam a competência anterior ({monthLabel(boletosDoMes[0].competence).toLowerCase()}), não esta folha.</p>
          <ul className="alert-list">
            {boletosDoMes.map((item) => {
              const client = db.clients.find((entry) => entry.id === item.clientId)
              return (
                <li key={item.id}>
                  <Link to="/boletos">{client?.name} · {item.kind} · doc. {item.documentNo}</Link>
                  <small>{brl(item.amount)} · vence {item.dueOn.split("-").reverse().join("/")} · {item.instruction}</small>
                </li>
              )
            })}
          </ul>
        </section>
      ) : (
        <p className="hint">Nenhum boleto do backup vence em {monthLabel(competence).toLowerCase()}. A folha deste mês será cobrada em {monthLabel(proximoMes(competence)).toLowerCase()}.</p>
      )}
    </div>
  )
}
