import { useState, type FormEvent } from "react"
import { Navigate } from "react-router-dom"
import { useStore } from "../store"

export function Login() {
  const { session, login } = useStore()
  const [email, setEmail] = useState("ana.ribeiro@verde.example.com")
  const [password, setPassword] = useState("verde")
  const [error, setError] = useState("")
  if (session) return <Navigate to="/" replace />

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!email.includes("@")) {
      setError("Informe um e-mail.")
      return
    }
    if (password.trim().length < 4) {
      setError("Use uma senha com pelo menos 4 caracteres. Não há verificação no servidor.")
      return
    }
    login(email)
  }

  return (
    <div className="login">
      <section className="login-aside">
        <span className="mark">V</span>
        <h1>Verde</h1>
        <p>Agente de integração de estágios. A competência do mês, o repasse e a taxa — no mesmo lugar.</p>
      </section>
      <section className="login-panel">
        <form onSubmit={submit}>
          <h2>Entrar</h2>
          <p className="lede">O acesso na nuvem, de qualquer computador, fica nesta tela. Neste protótipo a sessão não sai do navegador.</p>
          <label className="field">
            E-mail
            <input className="input" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="field">
            Senha
            <input className="input" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {error ? <p className="form-error">{error}</p> : null}
          <button className="btn primary wide" type="submit">
            Entrar
          </button>
          <p className="hint">Dados fictícios. A senha sugerida já está preenchida: verde. Qualquer senha com 4 caracteres ou mais entra.</p>
        </form>
      </section>
    </div>
  )
}
