import { NavLink, Outlet } from "react-router-dom"
import { MONTHS } from "../domain"
import { monthLabel } from "../format"
import { useStore } from "../store"
import { useToast } from "./ui"

const LINKS = [
  { to: "/", label: "Início", end: true },
  { to: "/folha", label: "Folha", end: false },
  { to: "/boletos", label: "Boletos e NFS-e", end: false },
  { to: "/pix", label: "Pix", end: false },
  { to: "/pendencias", label: "Pendências", end: false },
  { to: "/unidades", label: "Unidades", end: false },
]

export function Shell() {
  const { competence, setCompetence, session, logout, reset } = useStore()
  const toast = useToast()
  const index = (MONTHS as readonly string[]).indexOf(competence)

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="mark">S</span>
          <span>
            <strong>SEI</strong>
            <small>Fechamento</small>
          </span>
        </div>
        <nav className="nav">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <p className="side-note">Protótipo Verde com o fechamento real da SEI. Dados de exemplo no padrão do backup, neste navegador.</p>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="month-switch">
            <span>Folha</span>
            <button className="btn small" type="button" disabled={index <= 0} onClick={() => setCompetence(MONTHS[index - 1])} aria-label="Competência anterior">‹</button>
            <select className="input" aria-label="Competência da folha" value={competence} onChange={(event) => setCompetence(event.target.value)}>
              {MONTHS.map((ym) => (
                <option key={ym} value={ym}>{monthLabel(ym)}</option>
              ))}
            </select>
            <button className="btn small" type="button" disabled={index < 0 || index >= MONTHS.length - 1} onClick={() => setCompetence(MONTHS[index + 1])} aria-label="Próxima competência">›</button>
          </div>
          <details className="userbox">
            <summary>{session?.name ?? "Conta"}</summary>
            <div>
              <p>{session?.email}</p>
              <p className="hint">Sessão só neste navegador. O acesso na nuvem continua na tela Entrar.</p>
              <button className="btn" type="button" onClick={() => { if (window.confirm("Restaurar os dados de exemplo?")) { reset(); toast("Dados restaurados.") } }}>Restaurar dados de exemplo</button>
              <button className="btn" type="button" onClick={logout}>Sair</button>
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
