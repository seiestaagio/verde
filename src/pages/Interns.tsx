import { useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { copyText } from "../browser"
import { InternDrawer } from "../components/InternDrawer"
import { PageHeader, Pager, Pill, useToast } from "../components/ui"
import { activeInMonth } from "../domain"
import { brDate, brl, monthLabel, norm, plural } from "../format"
import { useStore } from "../store"

const PAGE = 25

export function Interns() {
  const { db, competence } = useStore()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState("")
  const [clientId, setClientId] = useState("todos")
  const [scope, setScope] = useState("competencia")
  const [status, setStatus] = useState("todos")
  const [page, setPage] = useState(0)
  const foco = params.get("foco")

  const rows = useMemo(() => {
    return db.interns
      .filter((intern) => (scope === "competencia" ? activeInMonth(intern, competence) : true))
      .filter((intern) => (status === "todos" ? true : intern.status === status))
      .filter((intern) => (clientId === "todos" ? true : intern.clientId === clientId))
      .filter((intern) => norm(`${intern.name} ${intern.course} ${intern.pixKey}`).includes(norm(query)))
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
  }, [db.interns, scope, competence, status, clientId, query])

  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const safePage = Math.min(page, pages - 1)
  const slice = rows.slice(safePage * PAGE, safePage * PAGE + PAGE)
  const clients = new Map(db.clients.map((client) => [client.id, client.name]))

  return (
    <div className="page">
      <PageHeader
        title="Estagiários"
        lede={`Cadastro no lugar da base do Access. O filtro “Na competência” mostra quem entra em ${monthLabel(competence).toLowerCase()}.`}
      />
      <div className="filters">
        <input
          className="input grow"
          placeholder="Buscar nome, curso ou Pix"
          aria-label="Buscar estagiário"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setPage(0)
          }}
        />
        <select
          className="input"
          aria-label="Cliente"
          value={clientId}
          onChange={(event) => {
            setClientId(event.target.value)
            setPage(0)
          }}
        >
          <option value="todos">Todos os clientes</option>
          {db.clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </select>
        <select className="input" aria-label="Recorte" value={scope} onChange={(event) => { setScope(event.target.value); setPage(0) }}>
          <option value="competencia">Na competência</option>
          <option value="todos">Todo o cadastro</option>
        </select>
        <select className="input" aria-label="Situação" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0) }}>
          <option value="todos">Ativos e baixas</option>
          <option value="ativo">Ativos</option>
          <option value="baixa">Com baixa</option>
        </select>
      </div>
      <p className="hint">{plural(rows.length, "estagiário neste filtro", "estagiários neste filtro")}.</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Cliente</th>
              <th className="num">Bolsa padrão</th>
              <th>Pix</th>
              <th>Admissão</th>
              <th>Término</th>
              <th>Situação</th>
              <th>Recesso</th>
            </tr>
          </thead>
          <tbody>
            {slice.map((intern) => (
              <tr key={intern.id}>
                <td>
                  <button className="linkish" type="button" onClick={() => setParams({ foco: intern.id })}>
                    {intern.name}
                  </button>
                  <small className="muted block">{intern.course}</small>
                </td>
                <td>{clients.get(intern.clientId)}</td>
                <td className="num">{brl(intern.defaultBolsa)}</td>
                <td>
                  {intern.pixKey ? (
                    <button
                      className="btn small"
                      type="button"
                      onClick={() => void copyText(intern.pixKey).then((ok) => toast(ok ? "Chave Pix copiada." : "Não foi possível copiar."))}
                    >
                      Copiar Pix
                    </button>
                  ) : (
                    <span className="muted">Sem Pix</span>
                  )}
                </td>
                <td>{brDate(intern.entryDate)}</td>
                <td>{brDate(intern.endDate)}</td>
                <td>
                  <Pill tone={intern.status === "ativo" ? "ok" : "muted"}>{intern.status === "ativo" ? "Ativo" : "Baixa"}</Pill>
                </td>
                <td>{recessoLabel(intern.recesso.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={safePage} pages={pages} onPage={setPage} />
      {foco ? <InternDrawer internId={foco} onClose={() => setParams({})} /> : null}
    </div>
  )
}

function recessoLabel(status: string): string {
  if (status === "agendado") return "Agendado"
  if (status === "em_recesso") return "Em recesso"
  if (status === "gozado") return "Gozado"
  return "Sem recesso"
}
