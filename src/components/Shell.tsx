import { NavLink, Outlet } from "react-router-dom"
import { MONTHS } from "../domain"
import { monthLabel } from "../format"
import { useStore } from "../store"
import { useToast } from "./ui"

const LINKS = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/clientes", label: "Clientes e Repasses", end: false },
  { to: "/estagiarios", label: "Estagiários", end: false },
  { to: "/ofertas", label: "Ofertas", end: false },
  { to: "/financeiro", label: "Financeiro", end: false },
]

export function Shell() {
  const { competence, setCompetence, session, logout, reset, role, setRole } = useStore()
  const toast = useToast()
  const index = (MONTHS as readonly string[]).indexOf(competence)

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="mark">V</span>
          <span>
            <strong>Verde</strong>
            <small>Agente de integração</small>
          </span>
        </div>
        <nav className="nav">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <p className="side-note">Protótipo local. Dados fictícios neste navegador. O login na nuvem fica na tela Entrar.</p>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="month-switch">
            <span>Competência</span>
            <button className="btn small" type="button" disabled={index <= 0} onClick={() => setCompetence(MONTHS[index - 1])} aria-label="Mês anterior">
              ‹
            </button>
            <select className="input" aria-label="Competência" value={competence} onChange={(event) => setCompetence(event.target.value)}>
              {MONTHS.map((ym) => (
                <option key={ym} value={ym}>
                  {monthLabel(ym)}
                </option>
              ))}
            </select>
            <button
              className="btn small"
              type="button"
              disabled={index < 0 || index >= MONTHS.length - 1}
              onClick={() => setCompetence(MONTHS[index + 1])}
              aria-label="Próximo mês"
            >
              ›
            </button>
          </div>
          <label className="role-switch">
            Papel
            <select className="input" aria-label="Papel de acesso" value={role} onChange={(event) => setRole(event.target.value as "operacao" | "financeiro")}>
              <option value="operacao">Operação</option>
              <option value="financeiro">Financeiro</option>
            </select>
          </label>
          <details className="userbox">
            <summary>{session?.name ?? "Conta"}</summary>
            <div>
              <p>{session?.email}</p>
              <p className="hint">Esta sessão vale só neste navegador. O acesso de qualquer computador entra na mesma tela de login.</p>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  if (window.confirm("Restaurar os dados de exemplo? As edições deste navegador serão desfeitas.")) {
                    reset()
                    toast("Dados de exemplo restaurados.")
                  }
                }}
              >
                Restaurar dados de exemplo
              </button>
              <button className="btn" type="button" onClick={logout}>
                Sair
              </button>
            </div>
          </details>
        </header>
        <div className="content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
