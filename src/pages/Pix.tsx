import { contarLinha, fecharMes, pastaPix, pixBloqueado } from "../domain"
import { brl, monthLabel } from "../format"
import { useStore } from "../store"
import { PageHeader, Pill, useToast } from "../components/ui"

export function Pix() {
  const { db, competence, regularizarPix, pagarPix } = useStore()
  const toast = useToast()
  const pasta = pastaPix(competence)
  const linhas = db.pix.filter((item) => item.refCompetence === competence)
  const valores = new Map<string, number>()
  for (const fechamento of fecharMes(db, competence)) {
    for (const item of fechamento.linhas) valores.set(item.intern.id, item.receber + item.descanso)
  }

  return (
    <div className="page">
      <PageHeader
        title={`Pix · ${monthLabel(pasta).toLowerCase()} ref. ${monthLabel(competence).toLowerCase()}`}
        lede="A pasta do Pix tem o nome do mês em que se paga e a referência da competência anterior. TCE, encerramento e rescisão travam o pagamento. A linha continua na lista, com valor a pagar."
      />
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Estagiário</th>
              <th>Cliente</th>
              <th>Banco</th>
              <th>Chave</th>
              <th className="num">Valor</th>
              <th>Pendência</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((item) => {
              const intern = db.interns.find((person) => person.id === item.internId)
              const client = db.clients.find((entry) => entry.id === item.clientId)
              const line = db.lines.find((entry) => entry.internId === item.internId && entry.competence === competence)
              const valor = intern && client && line ? contarLinha(client, intern, line).receber + contarLinha(client, intern, line).descanso : valores.get(item.internId) ?? 0
              const bloqueado = pixBloqueado(item)
              return (
                <tr key={item.id}>
                  <td>{intern?.name}</td>
                  <td>{client?.name}</td>
                  <td>{intern?.bank}</td>
                  <td>{intern?.pixKey}</td>
                  <td className="num">{brl(valor)}</td>
                  <td>
                    {item.pendencia ? <Pill tone={item.regularizedOn ? "ok" : "hold"}>{item.pendencia}{item.regularizedOn ? " regularizada" : ""}</Pill> : <span className="muted">—</span>}
                    {item.paidOn ? <small className="muted block">Pago em {item.paidOn.split("-").reverse().join("/")} · {item.payer}</small> : null}
                    {item.note ? <small className="muted block">{item.note}</small> : null}
                  </td>
                  <td>
                    {bloqueado ? (
                      <button className="btn small" type="button" onClick={() => regularizarPix(item.id)}>Regularizar</button>
                    ) : (
                      <button
                        className="btn small"
                        type="button"
                        disabled={Boolean(item.paidOn)}
                        onClick={() => {
                          const erro = pagarPix(item.id)
                          toast(erro ?? "Pix marcado como pago.")
                        }}
                      >
                        {item.paidOn ? "Pago" : "Marcar pago"}
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {linhas.length === 0 ? <p className="hint">Não há lista de Pix para esta referência.</p> : null}
    </div>
  )
}
