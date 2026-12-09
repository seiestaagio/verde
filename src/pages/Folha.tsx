import { Link, useParams } from "react-router-dom"
import { contarLinha, fecharCliente, fecharMes, pisoDaCompetencia } from "../domain"
import { brl, monthLabel } from "../format"
import { useStore } from "../store"
import { PageHeader } from "../components/ui"

export function FolhaLista() {
  const { db, competence } = useStore()
  const folhas = fecharMes(db, competence)
  return (
    <div className="page">
      <PageHeader
        title={`Folha de ${monthLabel(competence).toLowerCase()}`}
        lede="Uma grade por cliente, no desenho do Access: dias no mês comercial de 30, bolsa proporcional, taxa em geral cheia. O piso de dezembro/2025 é R$ 135,07. A partir de janeiro/2026, R$ 145,89."
      />
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Unidade</th>
              <th>Taxa</th>
              <th className="num">Bolsas</th>
              <th className="num">Taxa adm.</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {folhas.map((item) => (
              <tr key={item.client.id}>
                <td><Link to={`/folha/${item.client.id}`}>{item.client.name}</Link></td>
                <td>{rotuloUnidade(item.client.unit)}</td>
                <td>{item.client.fee === "piso" ? `Piso ${brl(pisoDaCompetencia(competence))}` : brl(item.client.feeAmount ?? 0)}</td>
                <td className="num">{brl(item.bolsa)}</td>
                <td className="num">{brl(item.taxa)}</td>
                <td className="num">{brl(item.cobrar)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function FolhaCliente() {
  const { clientId = "" } = useParams()
  const { db, competence, setDias, setFaltas } = useStore()
  const client = db.clients.find((item) => item.id === clientId)
  if (!client) return <div className="page"><PageHeader title="Cliente não encontrado" /></div>
  const fechamento = fecharCliente(db, client, competence)
  return (
    <div className="page">
      <PageHeader
        title={client.name}
        lede={`${client.cnpj} · ${rotuloUnidade(client.unit)} · ${client.boletoMode === "separado" ? "boleto da bolsa separado do boleto da taxa" : "um boleto, e a nota só da taxa"}. Mude os dias: a bolsa muda, a taxa não.`}
      />
      <div className="kpi-grid">
        <div className="kpi"><span>Bolsas a receber</span><strong>{brl(fechamento.bolsa)}</strong><small>Inclui descanso remunerado, se houver.</small></div>
        <div className="kpi"><span>Taxa administrativa</span><strong>{brl(fechamento.taxa)}</strong><small>{client.fee === "piso" ? `Piso ${brl(pisoDaCompetencia(competence))}, não proporcional aos dias.` : "Valor fixo do contrato, também cheio."}</small></div>
        <div className="kpi"><span>Total do cliente</span><strong>{brl(fechamento.cobrar)}</strong><small>{client.issRetido ? `ISS 2% retido ${brl(fechamento.iss)} já saiu da taxa.` : "ISS não retido neste tomador."}</small></div>
      </div>
      <div className="table-wrap sheet-wrap">
        <table className="data sheet">
          <thead>
            <tr>
              <th>Estagiário</th>
              <th>Venc. TCE</th>
              <th>Pend.</th>
              <th className="num">Faltas</th>
              <th className="num">Dias</th>
              <th className="num">Bolsa cheia</th>
              <th className="num">Férias</th>
              <th className="num">Descanso</th>
              <th className="num">Receber</th>
              <th className="num">Taxa</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {fechamento.linhas.map((item) => (
              <tr key={item.line.id}>
                <td>
                  {item.intern.name}
                  {item.line.complemento ? <small className="muted block">Complemento. Taxa forçada, não segue o piso.</small> : null}
                  <small className="muted block">Início {item.line.inicio.split("-").reverse().join("/")}</small>
                </td>
                <td>{item.line.vencimentoTce.split("-").reverse().join("/")}</td>
                <td>{item.line.pendencia ?? "—"}</td>
                <td className="num"><input className="input cell-input" type="number" min={0} value={item.line.faltas} aria-label={`Faltas de ${item.intern.name}`} onChange={(event) => setFaltas(item.line.id, Number(event.target.value))} /></td>
                <td className="num"><input className="input cell-input" type="number" min={0} max={30} value={item.line.dias} aria-label={`Dias de ${item.intern.name}`} onChange={(event) => setDias(item.line.id, Number(event.target.value))} /></td>
                <td className="num">{brl(item.intern.bolsaCheia)}</td>
                <td className="num">{item.line.diasFerias || "—"}</td>
                <td className="num">{item.descanso ? brl(item.descanso) : "—"}</td>
                <td className="num">{brl(item.receber + item.descanso)}</td>
                <td className="num">{brl(item.taxa)}</td>
                <td className="num">{brl(contarLinha(client, item.intern, item.line).total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {fechamento.linhas.length === 0 ? <p className="hint">Esta competência não tem folha deste cliente no recorte. Fevereiro/2026, no backup, ainda não fechou.</p> : null}
    </div>
  )
}

function rotuloUnidade(unit: string): string {
  if (unit === "patos") return "Patos de Minas"
  if (unit === "contagem") return "Contagem"
  return "Matriz BH"
}
