import { useMemo, useState, type FormEvent } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Drawer, MoneyInput, PageHeader, Tabs, useToast } from "../components/ui"
import { OFFER_STAGES } from "../domain"
import { brl, monthLabel, norm } from "../format"
import { useStore } from "../store"
import type { OfferStage } from "../types"

export function Offers() {
  const { db, setOfferStage, updateOffer, addOffer, indicate, approveApplicant, prepareContract, activateContract, signContract } = useStore()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const tab = params.get("aba") === "inscritos" ? "inscritos" : "pipeline"
  const [selected, setSelected] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [query, setQuery] = useState("")
  const clients = new Map(db.clients.map((client) => [client.id, client.name]))
  const offer = db.offers.find((item) => item.id === selected) ?? null

  const setTab = (id: string) => {
    const next = new URLSearchParams(params)
    if (id === "pipeline") next.delete("aba")
    else next.set("aba", id)
    setParams(next)
  }

  return (
    <div className="page">
      <PageHeader
        title="Ofertas"
        lede="Vagas que o cliente envia para começar a seleção. A base de inscritos fica nesta tela. A competência do menu vale para o financeiro, não para o funil."
        actions={
          tab === "pipeline" ? (
            <button className="btn primary" type="button" onClick={() => setCreating(true)}>
              Nova oferta
            </button>
          ) : null
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "pipeline", label: "Pipeline" },
          { id: "inscritos", label: "Base de inscritos" },
        ]}
      />
      {tab === "pipeline" ? (
        <div className="board">
          {OFFER_STAGES.map((stage) => (
            <section className="column" key={stage.id}>
              <h2>{stage.label}</h2>
              {db.offers
                .filter((item) => item.stage === stage.id)
                .map((item) => (
                  <button className="offer-card" type="button" key={item.id} onClick={() => setSelected(item.id)}>
                    <strong>{clients.get(item.clientId)}</strong>
                    <span>{item.course}</span>
                    <span>
                      {brl(item.bolsa)} · {item.schedule}
                    </span>
                    <span>
                      {item.filled}/{item.vacancies} vaga{item.vacancies === 1 ? "" : "s"}
                    </span>
                  </button>
                ))}
            </section>
          ))}
        </div>
      ) : (
        <Applicants query={query} setQuery={setQuery} />
      )}
      {offer ? (
        <Drawer title={`${clients.get(offer.clientId)} · ${offer.course}`} onClose={() => setSelected(null)}>
          <OfferDetail
            offerId={offer.id}
            onIndicate={(applicantId) => {
              const ok = indicate(offer.id, applicantId)
              toast(ok ? "Candidato indicado para a oferta." : "Este candidato já estava indicado.")
            }}
            onApprove={(applicantId, name) => {
              const result = approveApplicant(offer.id, applicantId)
              if (!result.ok) {
                toast(result.error)
                return
              }
              toast(`${name} foi aprovado na candidatura. Isso não ativa o estágio. O próximo passo é preparar o TCE.`)
            }}
            onPrepare={(applicantId) => {
              const result = prepareContract(offer.id, applicantId)
              toast(result.ok ? "TCE aberto em formalização. Falta assinatura, então ninguém é ativado." : result.error)
            }}
            onActivate={(contractId) => {
              const result = activateContract(contractId)
              if (!result.ok) {
                toast(result.error)
                return
              }
              const when = result.months.length ? result.months.map((ym) => monthLabel(ym)).join(", ") : "nenhuma competência aberta"
              toast(`Contrato ativo. O repasse entrou em ${when}. Mês fechado não foi alterado.`)
            }}
            onSign={(contractId, party) => signContract(contractId, party)}
            onStage={(stage) => setOfferStage(offer.id, stage)}
            onPatch={(patch) => updateOffer(offer.id, patch)}
          />
        </Drawer>
      ) : null}
      {creating ? (
        <Drawer title="Nova oferta" onClose={() => setCreating(false)}>
          <NewOffer
            onCreate={(values) => {
              addOffer({ ...values, stage: "triagem", receivedAt: "2026-12-09" })
              setCreating(false)
              toast("Oferta criada em Triagem.")
            }}
          />
        </Drawer>
      ) : null}
    </div>
  )
}

function OfferDetail({
  offerId,
  onIndicate,
  onApprove,
  onPrepare,
  onActivate,
  onSign,
  onStage,
  onPatch,
}: {
  offerId: string
  onIndicate: (applicantId: string) => void
  onApprove: (applicantId: string, name: string) => void
  onPrepare: (applicantId: string) => void
  onActivate: (contractId: string) => void
  onSign: (contractId: string, party: string) => void
  onStage: (stage: OfferStage) => void
  onPatch: (patch: { course?: string; bolsa?: number; schedule?: string; vacancies?: number }) => void
}) {
  const { db } = useStore()
  const offer = db.offers.find((item) => item.id === offerId)
  const [search, setSearch] = useState("")
  if (!offer) return null
  const indicated = db.indications.filter((item) => item.offerId === offer.id)
  const found = db.applicants.filter((applicant) => norm(`${applicant.name} ${applicant.course} ${applicant.city}`).includes(norm(search))).slice(0, 8)
  return (
    <div className="stack">
      <div className="stage-row">
        {OFFER_STAGES.map((stage) => (
          <button key={stage.id} className={offer.stage === stage.id ? "btn primary" : "btn"} type="button" onClick={() => onStage(stage.id)}>
            {stage.label}
          </button>
        ))}
      </div>
      <label className="field">
        Curso
        <input className="input" value={offer.course} onChange={(event) => onPatch({ course: event.target.value })} />
      </label>
      <label className="field">
        Bolsa da vaga
        <MoneyInput label="Bolsa da oferta" value={offer.bolsa} onCommit={(value) => onPatch({ bolsa: value })} />
      </label>
      <label className="field">
        Horário
        <input className="input" value={offer.schedule} onChange={(event) => onPatch({ schedule: event.target.value })} />
      </label>
      <label className="field">
        Vagas
        <input
          className="input"
          type="number"
          min={offer.filled}
          value={offer.vacancies}
          onChange={(event) => onPatch({ vacancies: Number(event.target.value) })}
        />
      </label>
      <p className="hint">
        {offer.filled} de {offer.vacancies} preenchida{offer.vacancies === 1 ? "" : "s"}. Aprovar não ativa. A ativação só ocorre depois do TCE assinado, na data de início.
      </p>
      <h3>Indicados</h3>
      {indicated.length === 0 ? <p className="hint">Ninguém indicado ainda. Busque na base abaixo.</p> : null}
      <ul className="alert-list">
        {indicated.map((item) => {
          const applicant = db.applicants.find((person) => person.id === item.applicantId)
          if (!applicant) return null
          const intern = db.interns.find((person) => person.originOfferId === offer.id && person.originApplicantId === applicant.id)
          return (
            <li key={item.id}>
              <strong>{applicant.name}</strong>
              <small>
                {applicant.course} · {applicant.city} · {applicant.shift}
              </small>
              {applicant.duplicateOf ? <small>Inscrição duplicada de outro cadastro.</small> : null}
              {db.indications.filter((other) => other.applicantId === applicant.id).length > 1 ? <small>Esta pessoa também está em outra oferta.</small> : null}
              {intern ? (
                <Link to={`/estagiarios?foco=${intern.id}`}>Estagiário ativo</Link>
              ) : (
                <span className="actions">
                  <button className="btn" type="button" disabled={item.approved} onClick={() => onApprove(applicant.id, applicant.name)}>
                    {item.approved ? "Candidatura aprovada" : "Aprovar candidatura"}
                  </button>
                  <button className="btn" type="button" onClick={() => onPrepare(applicant.id)}>Preparar contratação</button>
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <h3>TCE desta vaga</h3>
      {db.contracts.filter((contract) => contract.offerId === offer.id).length === 0 ? <p className="hint">Nenhum TCE ainda.</p> : null}
      <ul className="alert-list">
        {db.contracts.filter((contract) => contract.offerId === offer.id).map((contract) => (
          <li key={contract.id}>
            <strong>{contract.enrollment} · {contract.status}</strong>
            <small>Matrícula {contract.enrollment}. Plano: {contract.plan}</small>
            <small>Partes: {contract.parties}. Jornada: {contract.schedule}. Seguro: {contract.insurance}.</small>
            <small>Início {contract.startDate}. {contract.signatures.map((sign) => `${sign.party}: ${sign.signed ? "assinou" : "falta"}`).join(" · ")}</small>
            {db.documents.filter((doc) => doc.offerId === offer.id).map((doc) => (
              <small key={doc.id}>Documento da oferta: {doc.title} ({doc.filename}). {doc.note}</small>
            ))}
            <span className="actions">
              {contract.signatures.filter((sign) => !sign.signed).map((sign) => (
                <button key={sign.party} className="btn small" type="button" onClick={() => onSign(contract.id, sign.party)}>Assinar {sign.party}</button>
              ))}
              <button className="btn primary" type="button" disabled={contract.status !== "assinado"} onClick={() => onActivate(contract.id)}>
                Ativar na data de início
              </button>
            </span>
          </li>
        ))}
      </ul>
      <h3>Buscar na base de inscritos</h3>
      <input className="input" placeholder="Nome, curso ou cidade" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Buscar inscrito" />
      <ul className="alert-list">
        {found.map((applicant) => (
          <li key={applicant.id}>
            <strong>{applicant.name}</strong>
            <small>
              {applicant.course} · {applicant.city}
            </small>
            <button className="btn" type="button" onClick={() => onIndicate(applicant.id)}>
              Indicar
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Applicants({ query, setQuery }: { query: string; setQuery: (value: string) => void }) {
  const { db, indicate, addApplicant } = useStore()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const rows = useMemo(
    () => db.applicants.filter((applicant) => norm(`${applicant.name} ${applicant.course} ${applicant.city} ${applicant.institution}`).includes(norm(query))),
    [db.applicants, query],
  )
  return (
    <div className="stack">
      <div className="filters">
        <input className="input grow" placeholder="Buscar inscrito" aria-label="Buscar inscrito" value={query} onChange={(event) => setQuery(event.target.value)} />
        <button className="btn" type="button" onClick={() => setOpen((value) => !value)}>
          Nova inscrição
        </button>
      </div>
      {open ? (
        <form
          className="card form-grid"
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            const name = String(data.get("name") ?? "").trim()
            if (!name) return
            addApplicant({
              name,
              course: String(data.get("course") ?? "").trim() || "Administração",
              institution: String(data.get("institution") ?? "").trim() || "Faculdade Serra Alta",
              city: String(data.get("city") ?? "").trim() || "Ribeirão Preto",
              phone: String(data.get("phone") ?? "").trim(),
              email: String(data.get("email") ?? "").trim(),
              shift: String(data.get("shift") ?? "Manhã"),
            })
            event.currentTarget.reset()
            setOpen(false)
            toast("Inscrição adicionada à base.")
          }}
        >
          <label className="field">Nome<input className="input" name="name" required /></label>
          <label className="field">Curso<input className="input" name="course" /></label>
          <label className="field">Cidade<input className="input" name="city" /></label>
          <label className="field">Telefone<input className="input" name="phone" /></label>
          <label className="field">E-mail<input className="input" name="email" type="email" /></label>
          <label className="field">
            Turno
            <select className="input" name="shift" defaultValue="Manhã">
              <option>Manhã</option>
              <option>Tarde</option>
              <option>Manhã ou tarde</option>
            </select>
          </label>
          <label className="field">Instituição<input className="input" name="institution" /></label>
          <button className="btn primary" type="submit">Salvar inscrição</button>
        </form>
      ) : null}
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Curso</th>
              <th>Cidade</th>
              <th>Turno</th>
              <th>Contato</th>
              <th>Indicar</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((applicant) => (
              <tr key={applicant.id}>
                <td>
                  {applicant.name}
                  <small className="muted block">{applicant.institution}</small>
                </td>
                <td>
                  {applicant.course}
                  {applicant.duplicateOf ? <small className="muted block">Inscrição duplicada</small> : null}
                  {db.interns.some((intern) => intern.originApplicantId === applicant.id) ? (
                    <small className="muted block">Já é estagiário</small>
                  ) : null}
                </td>
                <td>{applicant.city}</td>
                <td>{applicant.shift}</td>
                <td>
                  <small>
                    {applicant.phone}
                    <span className="muted block">{applicant.email}</span>
                  </small>
                </td>
                <td>
                  <select
                    className="input"
                    aria-label={`Indicar ${applicant.name}`}
                    value=""
                    onChange={(event) => {
                      if (!event.target.value) return
                      const ok = indicate(event.target.value, applicant.id)
                      toast(ok ? `${applicant.name} indicado.` : "Já estava indicado para esta oferta.")
                    }}
                  >
                    <option value="">Indicar para…</option>
                    {db.offers.map((item) => (
                      <option key={item.id} value={item.id}>
                        {db.clients.find((client) => client.id === item.clientId)?.name} · {item.course}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function NewOffer({
  onCreate,
}: {
  onCreate: (values: { clientId: string; course: string; bolsa: number; schedule: string; vacancies: number }) => void
}) {
  const { db } = useStore()
  const [bolsa, setBolsa] = useState(1400)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    onCreate({
      clientId: String(data.get("clientId")),
      course: String(data.get("course") ?? "").trim() || "Administração",
      bolsa,
      schedule: String(data.get("schedule") ?? "").trim() || "6h, manhã",
      vacancies: Math.max(1, Number(data.get("vacancies") ?? 1)),
    })
  }
  return (
    <form className="stack" onSubmit={submit}>
      <label className="field">
        Cliente
        <select className="input" name="clientId" defaultValue={db.clients[0]?.id}>
          {db.clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">Curso<input className="input" name="course" required /></label>
      <label className="field">
        Bolsa
        <MoneyInput label="Bolsa da nova oferta" value={bolsa} onCommit={setBolsa} />
      </label>
      <label className="field">Horário<input className="input" name="schedule" placeholder="6h, manhã" /></label>
      <label className="field">Vagas<input className="input" name="vacancies" type="number" min={1} defaultValue={1} /></label>
      <button className="btn primary" type="submit">Criar oferta</button>
    </form>
  )
}
