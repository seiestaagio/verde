import { contarLinha, pixBloqueado } from "../domain"
import { brl, monthLabel, sum } from "../format"
import { useStore } from "../store"
import { PageHeader } from "../components/ui"

export function Pendencias() {
  const { db } = useStore()
  const rows = db.pix.filter((item) => item.pendencia)
  const abertas = rows.filter((item) => pixBloqueado(item) || !item.paidOn)
  const valor = (id: string, ym: string) => {
    const line = db.lines.find((item) => item.internId === id && item.competence === ym)
    const intern = db.interns.find((item) => item.id === id)
    const client = db.clients.find((item) => item.id === line?.clientId)
    if (!line || !intern || !client) return 0
    const conta = contarLinha(client, intern, line)
    return conta.receber + conta.descanso
  }
  const aPagar = sum(abertas.map((item) => valor(item.internId, item.refCompetence)))
  const pago = sum(rows.filter((item) => item.paidOn).map((item) => valor(item.internId, item.refCompetence)))

  return (
    <div className="page">
      <PageHeader
        title="Pendências"
        lede="O livro da bolsa que não saiu. Motivos do backup: TCE, encerramento, rescisão. Não é o ISS retido na nota, que é outro nome e outro dinheiro."
      />
      <div className="kpi-grid">
        <div className="kpi"><span>A pagar</span><strong>{brl(aPagar)}</strong><small>Linhas ainda sem pagamento.</small></div>
        <div className="kpi"><span>Pago depois da pendência</span><strong>{brl(pago)}</strong><small>A pendência explica a data. O valor pago não apaga o motivo.</small></div>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Estagiário</th>
              <th>Empresa</th>
              <th>Competência</th>
              <th>Pendência</th>
              <th>Regularização</th>
              <th className="num">Valor</th>
              <th>Pagamento</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => {
              const intern = db.interns.find((person) => person.id === item.internId)
              const client = db.clients.find((entry) => entry.id === item.clientId)
              return (
                <tr key={item.id}>
                  <td>{intern?.name}</td>
                  <td>{client?.name}</td>
                  <td>{monthLabel(item.refCompetence)}</td>
                  <td>{item.pendencia}</td>
                  <td>{item.regularizedOn ? item.regularizedOn.split("-").reverse().join("/") : "—"}</td>
                  <td className="num">{brl(valor(item.internId, item.refCompetence))}</td>
                  <td>{item.paidOn ? item.paidOn.split("-").reverse().join("/") : "Em branco"}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
