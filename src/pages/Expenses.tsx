import { useMemo, useState, type FormEvent } from "react"
import { useSearchParams } from "react-router-dom"
import { ClosedBanner, MoneyInput, PageHeader, Pill, Tabs, useToast } from "../components/ui"
import { brDate, brl, monthLabel, sum } from "../format"
import { useStore } from "../store"
import type { ExpenseStatus, ExtraStatus } from "../types"

export function Expenses() {
  const { db, competence, openCompetence, addExpense, updateExpense, removeExpense, repeatFixedExpenses, addCategory, renameCategory, removeCategory, addExtra, updateExtra, removeExtra } = useStore()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const tab = params.get("aba") === "categorias" || params.get("aba") === "receitas" || params.get("aba") === "extrato" ? params.get("aba")! : "lancamentos"
  const statements = db.statements.filter((item) => item.competence === competence)
  const rows = db.expenses.filter((expense) => expense.competence === competence)
  const extras = db.extras.filter((extra) => extra.competence === competence)
  const totals = useMemo(() => {
    return db.categories
      .map((category) => ({
        id: category.id,
        name: category.name,
        total: sum(rows.filter((expense) => expense.categoryId === category.id).map((expense) => expense.amount)),
      }))
      .filter((item) => item.total > 0)
  }, [db.categories, rows])
  const max = Math.max(1, ...totals.map((item) => item.total))

  const setTab = (id: string) => {
    const next = new URLSearchParams(params)
    if (id === "lancamentos") next.delete("aba")
    else next.set("aba", id)
    setParams(next)
  }

  return (
    <div className="page">
      <PageHeader
        title="Financeiro"
        lede={`Contas da própria Verde em ${monthLabel(competence).toLowerCase()}: despesas, categorias, receitas extras e o extrato manual. Bolsa não entra aqui.`}
        actions={
          <button
            className="btn"
            type="button"
            onClick={() => {
              const count = repeatFixedExpenses(competence)
              toast(count ? `${count} despesas fixas copiadas do mês anterior, como pendentes.` : "Nada novo para repetir. As fixas deste mês já estão aqui, ou o mês anterior não tem despesas fixas.")
            }}
          >
            Repetir despesas fixas do mês anterior
          </button>
        }
      />
      {!db.openedMonths.includes(competence) ? (
        <ClosedBanner ymLabel={monthLabel(competence)} onOpen={() => openCompetence(competence)} />
      ) : null}
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "lancamentos", label: "Contas a pagar" },
          { id: "categorias", label: "Categorias" },
          { id: "receitas", label: "Receitas extras" },
          { id: "extrato", label: "Extrato" },
        ]}
      />
      {tab === "lancamentos" ? (
        <div className="stack">
          <ExpenseForm
            categories={db.categories}
            onAdd={(expense) => {
              addExpense({ ...expense, competence })
              toast("Despesa lançada.")
            }}
          />
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>Categoria</th>
                  <th className="num">Valor</th>
                  <th>Fixa</th>
                  <th>Situação</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((expense) => (
                  <tr key={expense.id}>
                    <td>
                      <input className="input" aria-label="Descrição" value={expense.description} onChange={(event) => updateExpense(expense.id, { description: event.target.value })} />
                    </td>
                    <td>
                      <select className="input" aria-label="Categoria" value={expense.categoryId} onChange={(event) => updateExpense(expense.id, { categoryId: event.target.value })}>
                        {db.categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="num">
                      <MoneyInput label="Valor da despesa" value={expense.amount} onCommit={(value) => updateExpense(expense.id, { amount: value })} />
                    </td>
                    <td>
                      <input type="checkbox" checked={expense.fixed} aria-label="Despesa fixa" onChange={(event) => updateExpense(expense.id, { fixed: event.target.checked })} />
                    </td>
                    <td>
                      <select className="input" aria-label="Situação da despesa" value={expense.status} onChange={(event) => updateExpense(expense.id, { status: event.target.value as ExpenseStatus })}>
                        <option value="pendente">Pendente</option>
                        <option value="pago">Pago</option>
                      </select>
                      {expense.paidAt ? <small className="muted block">em {brDate(expense.paidAt)}</small> : null}
                    </td>
                    <td>
                      <button className="btn small" type="button" onClick={() => removeExpense(expense.id)}>
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>Total lançado</td>
                  <td className="num">{brl(sum(rows.map((expense) => expense.amount)))}</td>
                  <td colSpan={3}>
                    Pago {brl(sum(rows.filter((expense) => expense.status === "pago").map((expense) => expense.amount)))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          {rows.length === 0 ? <p className="hint">Nenhuma despesa nesta competência. Repita as fixas do mês anterior ou lance uma nova.</p> : null}
          {totals.length > 0 ? (
            <section className="card">
              <h2>Por categoria</h2>
              <ul className="cat-list">
                {totals.map((item) => (
                  <li key={item.id}>
                    <span>{item.name}</span>
                    <span className="bar-track"><span className="bar-fill" style={{ width: `${(item.total / max) * 100}%` }} /></span>
                    <strong>{brl(item.total)}</strong>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}
      {tab === "categorias" ? (
        <Categories
          onAdd={(name) => {
            const ok = addCategory(name)
            toast(ok ? "Categoria criada." : "Já existe uma categoria com esse nome.")
          }}
          onRename={renameCategory}
          onRemove={(id) => {
            const ok = removeCategory(id)
            toast(ok ? "Categoria excluída." : "Esta categoria já tem lançamentos.")
          }}
        />
      ) : null}
      {tab === "extrato" ? (
        <section className="card">
          <h2>Extrato manual</h2>
          <p className="hint">Não há importação de OFX. Cada linha é lançada à mão. Uma está conciliada, uma tem diferença e uma é Pix devolvido.</p>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Descrição</th>
                  <th className="num">Valor</th>
                  <th>Estado</th>
                  <th>Nota</th>
                </tr>
              </thead>
              <tbody>
                {statements.map((item) => (
                  <tr key={item.id}>
                    <td>{brDate(item.date)}</td>
                    <td>{item.description}</td>
                    <td className="num">{brl(item.amount)}</td>
                    <td>{item.status === "diferenca" ? `Diferença ${brl(item.difference ?? 0)}` : item.status === "devolvido" ? "Pix devolvido" : item.status === "conciliado" ? "Conciliado" : "Em aberto"}</td>
                    <td>{item.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {statements.length === 0 ? <p className="hint">Nenhuma linha de extrato nesta competência.</p> : null}
        </section>
      ) : null}
      {tab === "receitas" ? (
        <div className="stack">
          <p className="hint">Use para receita que não é taxa de estágio: palestra, processo seletivo avulso, consultoria. Não lance bolsa aqui.</p>
          <ExtraForm
            onAdd={(extra) => {
              addExtra({ ...extra, competence })
              toast("Receita extra lançada.")
            }}
          />
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th className="num">Valor</th>
                  <th>Situação</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {extras.map((extra) => (
                  <tr key={extra.id}>
                    <td>
                      <input className="input" aria-label="Descrição da receita" value={extra.description} onChange={(event) => updateExtra(extra.id, { description: event.target.value })} />
                    </td>
                    <td className="num">
                      <MoneyInput label="Valor da receita" value={extra.amount} onCommit={(value) => updateExtra(extra.id, { amount: value })} />
                    </td>
                    <td>
                      <select className="input" aria-label="Situação da receita" value={extra.status} onChange={(event) => updateExtra(extra.id, { status: event.target.value as ExtraStatus })}>
                        <option value="previsto">Previsto</option>
                        <option value="recebido">Recebido</option>
                      </select>
                      {extra.status === "recebido" ? <Pill tone="ok">Recebido</Pill> : <Pill tone="wait">Previsto</Pill>}
                    </td>
                    <td>
                      <button className="btn small" type="button" onClick={() => removeExtra(extra.id)}>
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {extras.length === 0 ? <p className="hint">Nenhuma receita extra nesta competência.</p> : null}
        </div>
      ) : null}
    </div>
  )
}

function ExpenseForm({
  categories,
  onAdd,
}: {
  categories: { id: string; name: string }[]
  onAdd: (expense: { categoryId: string; description: string; amount: number; status: ExpenseStatus; fixed: boolean }) => void
}) {
  const [amount, setAmount] = useState(0)
  const [status, setStatus] = useState<ExpenseStatus>("pendente")
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const description = String(data.get("description") ?? "").trim()
    if (!description || amount <= 0) return
    onAdd({
      description,
      categoryId: String(data.get("categoryId")),
      amount,
      status,
      fixed: data.get("fixed") === "on",
    })
    event.currentTarget.reset()
    setAmount(0)
    setStatus("pendente")
  }
  return (
    <form className="card form-grid" onSubmit={submit}>
      <label className="field">Descrição<input className="input" name="description" required /></label>
      <label className="field">
        Categoria
        <select className="input" name="categoryId" defaultValue={categories[0]?.id}>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
      </label>
      <label className="field">
        Valor
        <MoneyInput label="Valor da nova despesa" value={amount} onCommit={setAmount} />
      </label>
      <label className="field">
        Situação
        <select className="input" value={status} onChange={(event) => setStatus(event.target.value as ExpenseStatus)}>
          <option value="pendente">Pendente</option>
          <option value="pago">Pago</option>
        </select>
      </label>
      <label className="check">
        <input type="checkbox" name="fixed" /> Despesa fixa, repetível no mês seguinte
      </label>
      <button className="btn primary" type="submit">Lançar despesa</button>
    </form>
  )
}

function ExtraForm({ onAdd }: { onAdd: (extra: { description: string; amount: number; status: ExtraStatus }) => void }) {
  const [amount, setAmount] = useState(0)
  const [status, setStatus] = useState<ExtraStatus>("previsto")
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const description = String(data.get("description") ?? "").trim()
    if (!description || amount <= 0) return
    onAdd({ description, amount, status })
    event.currentTarget.reset()
    setAmount(0)
  }
  return (
    <form className="card form-grid" onSubmit={submit}>
      <label className="field">Descrição<input className="input" name="description" required /></label>
      <label className="field">Valor<MoneyInput label="Valor da receita extra" value={amount} onCommit={setAmount} /></label>
      <label className="field">
        Situação
        <select className="input" value={status} onChange={(event) => setStatus(event.target.value as ExtraStatus)}>
          <option value="previsto">Previsto</option>
          <option value="recebido">Recebido</option>
        </select>
      </label>
      <button className="btn primary" type="submit">Lançar receita</button>
    </form>
  )
}

function Categories({
  onAdd,
  onRename,
  onRemove,
}: {
  onAdd: (name: string) => void
  onRename: (id: string, name: string) => void
  onRemove: (id: string) => void
}) {
  const { db } = useStore()
  const [name, setName] = useState("")
  return (
    <div className="stack">
      <form
        className="filters"
        onSubmit={(event) => {
          event.preventDefault()
          onAdd(name)
          setName("")
        }}
      >
        <input className="input grow" placeholder="Nova categoria" aria-label="Nova categoria" value={name} onChange={(event) => setName(event.target.value)} />
        <button className="btn primary" type="submit">Adicionar</button>
      </form>
      <ul className="plain-list">
        {db.categories.map((category) => {
          const used = db.expenses.filter((expense) => expense.categoryId === category.id).length
          return (
            <li key={category.id}>
              <input className="input" aria-label={`Nome da categoria ${category.name}`} defaultValue={category.name} onBlur={(event) => onRename(category.id, event.target.value)} />
              <span className="muted">{used} lançamento{used === 1 ? "" : "s"}</span>
              <button className="btn small" type="button" onClick={() => onRemove(category.id)}>Excluir</button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
