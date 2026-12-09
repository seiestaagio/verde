import { boletosDoCliente, fecharCliente, notaDaTaxa, pisoDaCompetencia, vencimentoBoleto } from "../domain"
import { brl, monthLabel } from "../format"
import { useStore } from "../store"
import { PageHeader, Pill, useToast } from "../components/ui"
import { copyText } from "../browser"

export function Boletos() {
  const { db, competence } = useStore()
  const toast = useToast()
  const emitidos = db.boletos.filter((item) => item.competence === competence)
  const notas = db.notas.filter((item) => item.competence === competence)
  const aEmitir = db.clients
    .map((client) => ({ client, fechamento: fecharCliente(db, client, competence) }))
    .filter((item) => item.fechamento.linhas.length > 0)

  return (
    <div className="page">
      <PageHeader
        title="Boletos e NFS-e"
        lede="A nota é só da taxa, descrição de gestão de programa de estágios. A bolsa ou vai no mesmo boleto, sem entrar na nota, ou num segundo boleto declarado isento. O vencimento não é o dia 30 da folha."
      />
      <section className="card">
        <h2>Já emitidos para a competência {monthLabel(competence).toLowerCase()}</h2>
        {emitidos.length === 0 ? <p className="hint">A pasta de notas de 2026 está vazia no backup. Abaixo está o que a folha deste mês geraria, ainda sem número de documento.</p> : null}
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Documento</th>
                <th>Emissão</th>
                <th>Vencimento</th>
                <th>Tipo</th>
                <th className="num">Valor</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {emitidos.map((item) => {
                const client = db.clients.find((entry) => entry.id === item.clientId)
                const nota = notas.find((entry) => entry.clientId === item.clientId)
                return (
                  <tr key={item.id}>
                    <td>
                      {client?.name}
                      <small className="muted block">{item.instruction}</small>
                      {item.kind !== "bolsa" && nota ? <small className="muted block">NFS-e {nota.number}: serviço {brl(nota.service)}{nota.issRetido ? `, ISS retido ${brl(nota.iss)}` : ", ISS não retido"}.</small> : null}
                      {item.kind === "bolsa" ? <small className="muted block">Sem NFS-e neste título.</small> : null}
                    </td>
                    <td>{item.documentNo}</td>
                    <td>{item.issuedOn.split("-").reverse().join("/")}</td>
                    <td>{item.dueOn.split("-").reverse().join("/")}</td>
                    <td>{item.kind === "unico" ? "Único" : item.kind === "bolsa" ? "Só bolsa" : "Só taxa"}</td>
                    <td className="num">{brl(item.amount)}</td>
                    <td>
                      <button className="btn small" type="button" onClick={() => void copyText(`${client?.name}\n${item.instruction}\n${brl(item.amount)}\nVenc. ${item.dueOn.split("-").reverse().join("/")}`).then((ok) => toast(ok ? "Texto do boleto copiado." : "Não foi possível copiar."))}>
                        Copiar
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>A emitir a partir da folha de {monthLabel(competence).toLowerCase()}</h2>
        <p className="hint">Vencimento em {monthLabel(vencimentoBoleto(competence, "dia-2").slice(0, 7)).toLowerCase()}, salvo quem pediu o 3º dia útil ou o dia 8. Piso usado na taxa: {brl(pisoDaCompetencia(competence))}.</p>
        {aEmitir.map(({ client, fechamento }) => {
          const titulos = boletosDoCliente(client.boletoMode, fechamento.bolsa, fechamento.taxa, fechamento.iss)
          const nota = notaDaTaxa(fechamento.taxa, client.issRetido)
          return (
            <article key={client.id} className="stack tight">
              <h3>{client.name}</h3>
              <p className="hint">NFS-e prevista: {brl(nota.service)} de serviço{client.issRetido ? `, ISS 2% retido ${brl(nota.iss)}, líquido ${brl(nota.liquido)}` : ", ISS não retido"}. Vencimento {vencimentoBoleto(competence, client.dueRule).split("-").reverse().join("/")}.</p>
              <ul className="alert-list">
                {titulos.map((item) => (
                  <li key={item.kind}>
                    <strong>{item.kind === "unico" ? "Boleto único" : item.kind === "bolsa" ? "Boleto da bolsa" : "Boleto da taxa"} · {brl(item.amount)}</strong>
                    <small>{item.note}</small>
                  </li>
                ))}
              </ul>
            </article>
          )
        })}
      </section>
      <p className="hint">Emissor: SEI-SISTEMA DE ESTAGIOS INTELIGENTE LTDA, CNPJ 60.999.427/0001-77, boleto no Inter. Mora e multa existem no título e vieram em branco.</p>
      <Pill tone="muted">Sem emissão real de NFS-e ou boleto neste protótipo.</Pill>
    </div>
  )
}
