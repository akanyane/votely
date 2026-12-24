/**
 * Comparação do presidente entre o 1º e o 2º turno, cidade por cidade e
 * seção por seção. Os cálculos ficam aqui (puros e testados); quem lê os
 * arquivos do TSE é scripts/turnos.ts, e quem mostra é a página /analise.
 *
 * "a" e "b" são os dois do 2º turno; a tem o menor número na urna. Toda conta
 * é feita igual para os dois.
 */

/** Votos de um lugar (cidade ou seção) nos dois turnos */
export type Votacao = {
  a1: number
  b1: number
  /** Válidos dos demais candidatos no 1º turno */
  outros1: number
  /** Brancos e nulos */
  bn1: number
  a2: number
  b2: number
  bn2: number
}

export type Cidade = Votacao & {
  uf: string
  nome: string
  /** % de a no 2º turno previsto só pela votação do 1º (0 a 100) */
  esperado: number
}

export type SecaoTroca = Votacao & {
  uf: string
  cidade: string
  zona: number
  secao: number
}

export type CandidatoResumo = {
  numero: string
  nome: string
  partido: string
  v1: number
  v2: number
}

export type AnaliseTurnos = {
  geradoEm: string
  /** DT_GERACAO do arquivo de votação por seção do TSE */
  dataTse: string
  a: CandidatoResumo
  b: CandidatoResumo
  brasil: Votacao
  /** Soma dos boletins de urna menos a votação oficial, por turno */
  conferencia: {
    turno: 1 | 2
    secoes: number
    votos: number
    diferenca: { a: number; b: number; outros: number; bn: number }
  }[]
  modelo: {
    /** Fração da variação entre as cidades explicada pelo 1º turno */
    r2: number
    /** Distância típica (mediana) entre o previsto e o ocorrido, em pontos */
    desvioTipico: number
  }
  /** Por ano do modelo da urna: % de a menos o % de a na própria cidade */
  urnas: { modelo: string; secoes: number; t1: number; t2: number }[]
  /** Seções com 100+ votantes nos dois turnos e trocas mínimas de lado */
  secoesComparadas: number
  trocas: { a: ResumoTroca; b: ResumoTroca }
  cidades: Cidade[]
  /** Seções com troca mínima de MIN_TROCA_SECAO ou mais */
  secoes: SecaoTroca[]
}

type ResumoTroca = { secoes: number; votos: number }

export const MIN_TROCA_SECAO = 10

export const validos1 = (v: Votacao) => v.a1 + v.b1 + v.outros1
export const validos2 = (v: Votacao) => v.a2 + v.b2
export const votantes1 = (v: Votacao) => validos1(v) + v.bn1
export const votantes2 = (v: Votacao) => validos2(v) + v.bn2

const pct = (n: number, d: number) => (d ? (100 * n) / d : 0)

export function percentuais(v: Votacao) {
  const t1 = validos1(v)
  const t2 = validos2(v)
  return {
    a1: pct(v.a1, t1),
    b1: pct(v.b1, t1),
    outros1: pct(v.outros1, t1),
    a2: pct(v.a2, t2),
    b2: pct(v.b2, t2),
  }
}

/** Quantos pontos o candidato subiu do 1º para o 2º turno */
export function salto(v: Votacao, lado: 'a' | 'b') {
  const p = percentuais(v)
  return lado === 'a' ? p.a2 - p.a1 : p.b2 - p.b1
}

/**
 * Votos que estavam disponíveis sem ninguém mudar de lado: os dos demais
 * candidatos, a queda de brancos e nulos e o aumento de votantes.
 */
export const disponiveis = (v: Votacao) =>
  v.outros1 +
  Math.max(0, v.bn1 - v.bn2) +
  Math.max(0, votantes2(v) - votantes1(v))

/**
 * Quanto o candidato ganhou além dos votos disponíveis. É o mínimo de votos
 * que só se explicam por troca de lado ou por outras pessoas votando.
 */
export function trocaMinima(v: Votacao, lado: 'a' | 'b') {
  const ganho = lado === 'a' ? v.a2 - v.a1 : v.b2 - v.b1
  return Math.max(0, ganho - disponiveis(v))
}

/** Mínimos quadrados com pesos: coeficientes de y ≈ X·β */
export function regressao(X: number[][], y: number[], pesos: number[]) {
  const k = X[0].length
  const m = Array.from({ length: k }, () => Array<number>(k + 1).fill(0))
  X.forEach((x, i) => {
    for (let r = 0; r < k; r++) {
      for (let c = 0; c < k; c++) m[r][c] += pesos[i] * x[r] * x[c]
      m[r][k] += pesos[i] * x[r] * y[i]
    }
  })
  for (let p = 0; p < k; p++) {
    let maior = p
    for (let r = p + 1; r < k; r++)
      if (Math.abs(m[r][p]) > Math.abs(m[maior][p])) maior = r
    const troca = m[p]
    m[p] = m[maior]
    m[maior] = troca
    if (Math.abs(m[p][p]) < 1e-12) throw new Error('regressão singular')
    for (let r = 0; r < k; r++) {
      if (r === p) continue
      const f = m[r][p] / m[p][p]
      for (let c = p; c <= k; c++) m[r][c] -= f * m[p][c]
    }
  }
  return m.map((linha, i) => linha[k] / linha[i])
}
