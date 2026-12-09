import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { CURRENT_MONTH, MONTHS, pixBloqueado } from "./domain"
import { buildSeed } from "./sample"
import type { DB } from "./types"

const DB_KEY = "verde-sei-v3"
const SESSION_KEY = "verde-session-v1"
const MONTH_KEY = "verde-sei-month"

export type Session = { email: string; name: string }

type StoreValue = {
  db: DB
  competence: string
  session: Session | null
  setCompetence: (ym: string) => void
  login: (email: string) => void
  logout: () => void
  reset: () => void
  setDias: (lineId: string, dias: number) => void
  setFaltas: (lineId: string, faltas: number) => void
  regularizarPix: (id: string) => void
  pagarPix: (id: string) => string | null
}

const Ctx = createContext<StoreValue | null>(null)

function loadDb(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (!raw) return buildSeed()
    const parsed = JSON.parse(raw) as DB
    if (parsed.version !== 3 || !Array.isArray(parsed.lines)) return buildSeed()
    return parsed
  } catch {
    return buildSeed()
  }
}

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Session
    return parsed.email ? parsed : null
  } catch {
    return null
  }
}

function loadMonth(): string {
  const stored = localStorage.getItem(MONTH_KEY)
  return stored && (MONTHS as readonly string[]).includes(stored) ? stored : CURRENT_MONTH
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(loadDb)
  const [session, setSession] = useState<Session | null>(loadSession)
  const [competence, setCompetenceState] = useState(loadMonth)

  useEffect(() => {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  }, [db])
  useEffect(() => {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_KEY)
  }, [session])

  const api = useMemo<StoreValue>(() => {
    const update = (fn: (current: DB) => DB) => setDb((current) => fn(current))
    return {
      db,
      competence,
      session,
      setCompetence: (ym) => {
        setCompetenceState(ym)
        localStorage.setItem(MONTH_KEY, ym)
      },
      login: (email) => setSession({ email: email.trim(), name: "Elizete" }),
      logout: () => setSession(null),
      reset: () => {
        setDb(buildSeed())
        setCompetenceState(CURRENT_MONTH)
      },
      setDias: (lineId, dias) =>
        update((current) => ({
          ...current,
          lines: current.lines.map((line) => (line.id === lineId ? { ...line, dias: Math.max(0, Math.min(30, dias)) } : line)),
        })),
      setFaltas: (lineId, faltas) =>
        update((current) => ({
          ...current,
          lines: current.lines.map((line) => {
            if (line.id !== lineId) return line
            const nextFaltas = Math.max(0, faltas)
            return { ...line, faltas: nextFaltas, dias: Math.max(0, line.dias - (nextFaltas - line.faltas)) }
          }),
        })),
      regularizarPix: (id) =>
        update((current) => ({
          ...current,
          pix: current.pix.map((item) => (item.id === id ? { ...item, regularizedOn: "2026-02-07" } : item)),
        })),
      pagarPix: (id) => {
        const item = db.pix.find((line) => line.id === id)
        if (!item) return "Linha não encontrada."
        if (pixBloqueado(item)) return `Pix bloqueado por ${item.pendencia}. Regularize o papel antes de pagar.`
        if (item.paidOn) return null
        update((current) => ({
          ...current,
          pix: current.pix.map((line) => (line.id === id ? { ...line, paidOn: "2026-02-14", payer: "Elizete" } : line)),
        }))
        return null
      },
    }
  }, [competence, db, session])

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useStore(): StoreValue {
  const value = useContext(Ctx)
  if (!value) throw new Error("Store ausente")
  return value
}
