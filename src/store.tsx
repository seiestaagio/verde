import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import {
  CURRENT_MONTH,
  HOJE,
  MONTHS,
  approveCandidate,
  giveBaixa,
  moveInternClient,
  repeatFixed,
  setPayment,
  undoBaixa,
  withCompetenceOpened,
} from "./domain"
import { uid } from "./format"
import { buildSeed } from "./sample"
import type {
  Applicant,
  DB,
  Expense,
  ExtraRevenue,
  FeeRule,
  Intern,
  Offer,
  OfferStage,
  PaymentStatus,
  ReceiptStatus,
} from "./types"

const DB_KEY = "verde-db-v1"
const SESSION_KEY = "verde-session-v1"
const MONTH_KEY = "verde-competence-v1"

export type Session = { email: string; name: string }

type StoreValue = {
  db: DB
  competence: string
  session: Session | null
  setCompetence: (ym: string) => void
  login: (email: string) => void
  logout: () => void
  reset: () => void
  openCompetence: (ym: string) => void
  setFeeRule: (clientId: string, rule: FeeRule) => void
  setLineBolsa: (lineId: string, bolsa: number) => void
  setLineStatus: (lineId: string, status: PaymentStatus, reason?: string) => void
  setReceipt: (clientId: string, competence: string, status: ReceiptStatus) => void
  updateIntern: (id: string, patch: Partial<Intern>) => void
  giveBaixa: (id: string, date: string) => void
  undoBaixa: (id: string) => void
  addExpense: (expense: Omit<Expense, "id">) => void
  updateExpense: (id: string, patch: Partial<Expense>) => void
  removeExpense: (id: string) => void
  repeatFixedExpenses: (ym: string) => number
  addCategory: (name: string) => boolean
  renameCategory: (id: string, name: string) => void
  removeCategory: (id: string) => boolean
  addExtra: (extra: Omit<ExtraRevenue, "id">) => void
  updateExtra: (id: string, patch: Partial<ExtraRevenue>) => void
  removeExtra: (id: string) => void
  setOfferStage: (id: string, stage: OfferStage) => void
  updateOffer: (id: string, patch: Partial<Omit<Offer, "id">>) => void
  addOffer: (offer: Omit<Offer, "id" | "filled">) => void
  indicate: (offerId: string, applicantId: string) => boolean
  approveApplicant: (offerId: string, applicantId: string) =>
    | { ok: true; internId: string; months: string[] }
    | { ok: false; error: string }
  addApplicant: (applicant: Omit<Applicant, "id">) => void
}

const Ctx = createContext<StoreValue | null>(null)

function loadDb(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (!raw) return buildSeed()
    const parsed = JSON.parse(raw) as DB
    if (parsed.version !== 1 || !Array.isArray(parsed.clients) || !Array.isArray(parsed.openedMonths)) return buildSeed()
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

function displayName(email: string): string {
  if (email.toLowerCase() === "ana.ribeiro@verde.example.com") return "Ana Ribeiro"
  const local = email.split("@")[0] || "Usuário"
  return local
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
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
      login: (email) => {
        const clean = email.trim()
        setSession({ email: clean, name: displayName(clean) })
      },
      logout: () => setSession(null),
      reset: () => {
        setDb(buildSeed())
        setCompetenceState(CURRENT_MONTH)
        localStorage.setItem(MONTH_KEY, CURRENT_MONTH)
      },
      openCompetence: (ym) => update((current) => withCompetenceOpened(current, ym)),
      setFeeRule: (clientId, rule) =>
        update((current) => ({
          ...current,
          clients: current.clients.map((client) => (client.id === clientId ? { ...client, feeRule: rule } : client)),
        })),
      setLineBolsa: (lineId, bolsa) =>
        update((current) => ({
          ...current,
          lines: current.lines.map((line) => (line.id === lineId ? { ...line, bolsa } : line)),
        })),
      setLineStatus: (lineId, status, reason) => update((current) => setPayment(current, lineId, status, reason)),
      setReceipt: (clientId, month, status) =>
        update((current) => {
          const exists = current.receipts.some((receipt) => receipt.clientId === clientId && receipt.competence === month)
          const receipts = exists
            ? current.receipts.map((receipt) =>
                receipt.clientId === clientId && receipt.competence === month
                  ? { ...receipt, status, receivedAt: status === "recebido" ? HOJE : undefined }
                  : receipt,
              )
            : [
                ...current.receipts,
                {
                  id: `rc-${clientId}-${month}`,
                  clientId,
                  competence: month,
                  status,
                  receivedAt: status === "recebido" ? HOJE : undefined,
                },
              ]
          return { ...current, receipts }
        }),
      updateIntern: (id, patch) =>
        update((current) => {
          const intern = current.interns.find((item) => item.id === id)
          if (!intern) return current
          const next: DB = {
            ...current,
            interns: current.interns.map((item) => (item.id === id ? { ...item, ...patch, id: item.id } : item)),
          }
          if (patch.clientId && patch.clientId !== intern.clientId) return moveInternClient(next, id, patch.clientId, competence)
          return next
        }),
      giveBaixa: (id, date) => update((current) => giveBaixa(current, id, date)),
      undoBaixa: (id) => update((current) => undoBaixa(current, id)),
      addExpense: (expense) =>
        update((current) => ({ ...current, expenses: [...current.expenses, { ...expense, id: uid("exp") }] })),
      updateExpense: (id, patch) =>
        update((current) => ({
          ...current,
          expenses: current.expenses.map((expense) => {
            if (expense.id !== id) return expense
            const next = { ...expense, ...patch }
            if (patch.status === "pago" && !next.paidAt) next.paidAt = HOJE
            if (patch.status === "pendente") next.paidAt = undefined
            return next
          }),
        })),
      removeExpense: (id) =>
        update((current) => ({ ...current, expenses: current.expenses.filter((expense) => expense.id !== id) })),
      repeatFixedExpenses: (ym) => {
        const result = repeatFixed(db, ym)
        if (result.count > 0) setDb(result.db)
        return result.count
      },
      addCategory: (name) => {
        const clean = name.trim()
        if (!clean) return false
        const exists = db.categories.some((category) => category.name.localeCompare(clean, "pt-BR", { sensitivity: "accent" }) === 0)
        if (exists) return false
        setDb({ ...db, categories: [...db.categories, { id: uid("cat"), name: clean }] })
        return true
      },
      renameCategory: (id, name) => {
        const clean = name.trim()
        if (!clean) return
        update((current) => ({
          ...current,
          categories: current.categories.map((category) => (category.id === id ? { ...category, name: clean } : category)),
        }))
      },
      removeCategory: (id) => {
        if (db.expenses.some((expense) => expense.categoryId === id)) return false
        update((current) => ({ ...current, categories: current.categories.filter((category) => category.id !== id) }))
        return true
      },
      addExtra: (extra) => update((current) => ({ ...current, extras: [...current.extras, { ...extra, id: uid("ex") }] })),
      updateExtra: (id, patch) =>
        update((current) => ({
          ...current,
          extras: current.extras.map((extra) => {
            if (extra.id !== id) return extra
            const next = { ...extra, ...patch }
            if (patch.status === "recebido" && !next.receivedAt) next.receivedAt = HOJE
            if (patch.status === "previsto") next.receivedAt = undefined
            return next
          }),
        })),
      removeExtra: (id) => update((current) => ({ ...current, extras: current.extras.filter((extra) => extra.id !== id) })),
      setOfferStage: (id, stage) =>
        update((current) => ({
          ...current,
          offers: current.offers.map((offer) => (offer.id === id ? { ...offer, stage } : offer)),
        })),
      updateOffer: (id, patch) =>
        update((current) => ({
          ...current,
          offers: current.offers.map((offer) => {
            if (offer.id !== id) return offer
            const next = { ...offer, ...patch }
            if (next.vacancies < next.filled) next.vacancies = next.filled
            return next
          }),
        })),
      addOffer: (offer) =>
        update((current) => ({ ...current, offers: [...current.offers, { ...offer, id: uid("o"), filled: 0 }] })),
      indicate: (offerId, applicantId) => {
        if (db.indications.some((item) => item.offerId === offerId && item.applicantId === applicantId)) return false
        update((current) => ({
          ...current,
          indications: [...current.indications, { id: uid("ind"), offerId, applicantId }],
        }))
        return true
      },
      approveApplicant: (offerId, applicantId) => {
        const result = approveCandidate(db, offerId, applicantId, HOJE)
        if (!result.ok) return result
        setDb(result.db)
        return { ok: true, internId: result.internId, months: result.months }
      },
      addApplicant: (applicant) =>
        update((current) => ({ ...current, applicants: [...current.applicants, { ...applicant, id: uid("a") }] })),
    }
  }, [competence, db, session])

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useStore(): StoreValue {
  const value = useContext(Ctx)
  if (!value) throw new Error("Store ausente")
  return value
}
