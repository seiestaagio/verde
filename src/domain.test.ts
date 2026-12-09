import { describe, expect, it } from "vitest"
import {
  boletosDoCliente,
  descansoRemunerado,
  fecharCliente,
  issDaTaxa,
  notaDaTaxa,
  partilhaTaxa,
  pisoDaCompetencia,
  pixBloqueado,
  receberBolsa,
} from "./domain"
import { buildSeed } from "./sample"

const db = buildSeed()

describe("folha da SEI", () => {
  it("proporciona a bolsa em 30 dias e não proporciona a taxa do piso", () => {
    expect(receberBolsa(1138.5, 11)).toBe(417.45)
    expect(receberBolsa(700, 9)).toBe(210)
    expect(receberBolsa(690, 20)).toBe(460)
    expect(receberBolsa(690, 21)).toBe(483)
    expect(pisoDaCompetencia("2025-12")).toBe(135.07)
    expect(pisoDaCompetencia("2026-01")).toBe(145.89)
    const scanner = fecharCliente(db, db.clients.find((item) => item.id === "scanner")!, "2026-01")
    expect(scanner.bolsa).toBe(417.45)
    expect(scanner.taxa).toBe(145.89)
  })

  it("paga o recesso na saída, bolsa vezes dias de férias sobre 360, com a taxa cheia", () => {
    expect(descansoRemunerado(996, 180)).toBe(498)
    const leitura = fecharCliente(db, db.clients.find((item) => item.id === "leitura")!, "2026-01")
    const stefani = leitura.linhas.find((item) => item.intern.id === "leit-stefani")
    expect(stefani?.descanso).toBe(498)
    expect(stefani?.receber).toBe(531.2)
    expect(stefani?.taxa).toBe(120)
    expect(stefani?.line.dias).toBe(16)
  })

  it("separa os dois boletos da Patense e emite nota só da taxa", () => {
    const dezembro = fecharCliente(db, db.clients.find((item) => item.id === "patense")!, "2025-12")
    const titulos = boletosDoCliente("separado", dezembro.bolsa, dezembro.taxa, dezembro.iss)
    expect(titulos.map((item) => item.amount)).toEqual([1000, 135.07])
    expect(notaDaTaxa(dezembro.taxa, false).service).toBe(135.07)
    const abaco = db.boletos.find((item) => item.id === "b-abaco")
    expect(abaco?.amount).toBe(1035.07)
    const folhaJaneiro = fecharCliente(db, db.clients.find((item) => item.id === "abaco")!, "2026-01")
    expect(folhaJaneiro.cobrar).toBe(1045.89)
  })

  it("tira o ISS retido só da taxa e reparte a taxa com a unidade", () => {
    expect(issDaTaxa(291.78, true)).toBe(5.84)
    expect(issDaTaxa(270.14, true)).toBe(5.4)
    const supremo = fecharCliente(db, db.clients.find((item) => item.id === "supremo")!, "2026-01")
    expect(supremo.taxa).toBe(291.78)
    expect(supremo.iss).toBe(5.84)
    expect(supremo.cobrar).toBe(2485.94)
    expect(partilhaTaxa("patos", 145.89)).toEqual({ unidade: 58.36, matriz: 87.53, regra: "40% Olivet / 60% SEI, só sobre a taxa" })
    const ibirite = fecharCliente(db, db.clients.find((item) => item.id === "ibirite")!, "2026-01")
    expect(ibirite.bolsa).toBe(2829)
    expect(ibirite.taxa).toBe(550)
    expect(ibirite.unidade).toBe(110)
    expect(ibirite.matriz).toBe(440)
  })

  it("trava o Pix por TCE, encerramento ou rescisão e zera a taxa do complemento", () => {
    const joao = db.pix.find((item) => item.id === "px-joao")
    expect(pixBloqueado(joao!)).toBe(true)
    const clarice = db.pix.find((item) => item.id === "px-clarice")
    expect(pixBloqueado(clarice!)).toBe(false)
    const sind = fecharCliente(db, db.clients.find((item) => item.id === "sindrede")!, "2026-01")
    expect(sind.bolsa).toBe(101.2)
    expect(sind.taxa).toBe(0)
  })
})
