import { useEffect, useState, type ReactNode } from "react"
import { createContext, useContext } from "react"
import { formatPlain, parseBrl, round2, uid } from "../format"

const ToastContext = createContext<(message: string) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: string; text: string }[]>([])
  const push = (text: string) => {
    const id = uid("t")
    setItems((current) => [...current, { id, text }])
    window.setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id))
    }, 3600)
  }
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toast-wrap" aria-live="polite">
        {items.map((item) => (
          <div className="toast" key={item.id}>
            {item.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): (message: string) => void {
  return useContext(ToastContext)
}

export function PageHeader({ title, lede, actions }: { title: string; lede?: string; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {lede ? <p className="lede">{lede}</p> : null}
      </div>
      {actions ? <div className="actions">{actions}</div> : null}
    </header>
  )
}

export function Tabs({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: string; label: string }[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          className={tab.id === value ? "tab active" : "tab"}
          role="tab"
          aria-selected={tab.id === value}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

export function Pill({ tone, children }: { tone: "ok" | "wait" | "hold" | "muted" | "bad"; children: ReactNode }) {
  return <span className={`pill ${tone}`}>{children}</span>
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  )
}

export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])
  return (
    <div className="drawer-back" onMouseDown={onClose}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(event) => event.stopPropagation()}>
        <header className="drawer-head">
          <h2>{title}</h2>
          <button className="btn" type="button" onClick={onClose}>
            Fechar
          </button>
        </header>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>
  )
}

export function ClosedBanner({ ymLabel, onOpen }: { ymLabel: string; onOpen: () => void }) {
  return (
    <div className="banner">
      <div>
        <strong>Repasses de {ymLabel} ainda não foram gerados.</strong>
        <p>Abrir a competência lança os estagiários ativos como Pendente, com a bolsa padrão. O histórico dos meses anteriores fica.</p>
      </div>
      <button className="btn primary" type="button" onClick={onOpen}>
        Abrir {ymLabel}
      </button>
    </div>
  )
}

export function MoneyInput({
  value,
  onCommit,
  label,
  marker,
  onEnter,
}: {
  value: number
  onCommit: (value: number) => void
  label: string
  marker?: string
  onEnter?: () => void
}) {
  const [text, setText] = useState(formatPlain(value))
  useEffect(() => {
    setText(formatPlain(value))
  }, [value])
  return (
    <input
      className="input cell-input"
      aria-label={label}
      inputMode="decimal"
      data-bolsa={marker}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onFocus={(event) => event.target.select()}
      onBlur={() => {
        const parsed = parseBrl(text)
        if (parsed === null || parsed < 0) {
          setText(formatPlain(value))
          return
        }
        const rounded = round2(parsed)
        setText(formatPlain(rounded))
        if (rounded !== value) onCommit(rounded)
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return
        event.preventDefault()
        event.currentTarget.blur()
        onEnter?.()
      }}
    />
  )
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  if (pages <= 1) return null
  return (
    <div className="pager">
      <button className="btn" type="button" disabled={page === 0} onClick={() => onPage(page - 1)}>
        Anterior
      </button>
      <span>
        Página {page + 1} de {pages}
      </span>
      <button className="btn" type="button" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
        Próxima
      </button>
    </div>
  )
}
