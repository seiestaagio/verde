import { fecharMes } from "../domain"
import { brl, monthLabel, sum } from "../format"
import { useStore } from "../store"
import { PageHeader } from "../components/ui"

const PATOS_EXTRAS = [
  { nome: "Cresa", estagiarios: 1, taxa: 145.89 },
  { nome: "Ótica Centro", estagiarios: 1, taxa: 145.89 },
  { nome: "Ótica Serra", estagiarios: 1, taxa: 145.89 },
  { nome: "Bernardão / Olaria", estagiarios: 1, taxa: 145.89 },
  { nome: "Supermercado Moderno", estagiarios: 5, taxa: 729.45 },
]

export function Unidades() {
  const { db, competence } = useStore()
  const folhas = fecharMes(db, competence)
  const contagem = folhas.filter((item) => item.client.unit === "contagem")
  const patosFolha = folhas.filter((item) => item.client.unit === "patos")

  return (
    <div className="page">
      <PageHeader
        title="Unidades"
        lede="A comissão é só sobre a taxa. A bolsa não entra. Patos reparte 40% Olivet e 60% SEI. Contagem, em janeiro/2026, lançou 20% para a UCS — uma linha só, e a regra ainda pode ser outra."
      />
      <section className="card">
        <h2>Patos de Minas · Olivet</h2>
        <Tabela
          rows={[
            ...patosFolha.map((item) => ({ nome: item.client.name, estagiarios: item.linhas.length, taxa: item.taxa })),
            ...(competence === "2026-01" ? PATOS_EXTRAS : []),
          ]}
          regra="40/60"
        />
      </section>
      <section className="card">
        <h2>Contagem · UCS</h2>
        {contagem.length === 0 ? <p className="hint">Sem folha de Contagem nesta competência.</p> : <Tabela rows={contagem.map((item) => ({ nome: item.client.name, estagiarios: item.linhas.length, taxa: item.taxa }))} regra="20/80" />}
        <p className="hint">Amor Saúde Ibirité, janeiro/2026: 5 estagiários, taxa R$ 550, UCS R$ 110, SEI R$ 440. 6,6% de R$ 1.621 daria outro número e não é o que foi lançado.</p>
      </section>
      <p className="hint">Competência {monthLabel(competence)}. Total de taxa nas folhas abertas: {brl(sum(folhas.map((item) => item.taxa)))}.</p>
    </div>
  )
}

function Tabela({ rows, regra }: { rows: { nome: string; estagiarios: number; taxa: number }[]; regra: "40/60" | "20/80" }) {
  const fator = regra === "40/60" ? 0.4 : 0.2
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            <th>Empresa</th>
            <th className="num">Estagiários</th>
            <th className="num">Taxa</th>
            <th className="num">Unidade</th>
            <th className="num">SEI</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const unidade = Math.round(row.taxa * fator * 100) / 100
            const sei = Math.round((row.taxa - unidade) * 100) / 100
            return (
              <tr key={row.nome}>
                <td>{row.nome}</td>
                <td className="num">{row.estagiarios}</td>
                <td className="num">{brl(row.taxa)}</td>
                <td className="num">{brl(unidade)}</td>
                <td className="num">{brl(sei)}</td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2}>Total</td>
            <td className="num">{brl(rows.reduce((total, row) => total + row.taxa, 0))}</td>
            <td className="num">{brl(rows.reduce((total, row) => total + Math.round(row.taxa * fator * 100) / 100, 0))}</td>
            <td className="num">{brl(rows.reduce((total, row) => total + (row.taxa - Math.round(row.taxa * fator * 100) / 100), 0))}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
