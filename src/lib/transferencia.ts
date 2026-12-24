/**
 * Estimativa de para onde foram os votos do 1º turno. O voto é secreto: o que
 * se faz aqui é comparar centenas de milhares de seções e achar as frações
 * que melhor explicam o 2º turno. Gerada por scripts/transferencia.ts em
 * src/config/transferencia.json e mostrada em /analise.
 */

/** Destinos no 2º turno: PT, PL, branco/nulo e não votou */
export const DESTINOS = 4

/** Faixa [menor, maior] entre as contas, em % do grupo */
export type Faixa = [number, number]

export type Origem = {
  nome: string
  /** Votos (ou eleitores) no 1º turno */
  votos: number
  a: Faixa
  b: Faixa
}

/** % do eleitorado, sem o exterior */
export type Eleitorado = { a: number; b: number; bn: number; faltou: number }

export type TransferenciaAno = {
  ano: number
  secoes: number
  origens: Origem[]
  turnos: [Eleitorado, Eleitorado]
}

export type Transferencia = {
  anos: TransferenciaAno[]
  /** Semelhança entre as cidades no 2º turno de 2022 e no de 2026 (0 a 1) */
  correlacao: number
  /**
   * Cidades em cinco grupos de mesmo eleitorado, do menor para o maior espaço
   * entre o 1º turno de a em 2026 e o 2º em 2022 (pontos do eleitorado)
   */
  volta: { faltava: number; ganho: number }[]
  /**
   * 2026: seções em seis grupos do mesmo tamanho, do menor para o maior valor
   * da cidade em cada critério
   */
  onde: Record<Criterio, GrupoOnde[]>
  /** Votação no 2º turno de 2026 em cada modelo de urna, contra URNA_BASE */
  urnas: Urna[]
}

/**
 * queda: quanto Lula perdeu do 1º turno de 2022 ao de 2026; forca: votação dele
 * no 1º turno de 2026; protesto: quanto cresceram os brancos e nulos
 */
export type Criterio = 'queda' | 'forca' | 'protesto'

export type GrupoOnde = {
  /** Média do critério no grupo, em % do eleitorado */
  media: number
  /** % dos brancos e nulos do 1º turno que foram para Lula (estimativa) */
  bnLula: number
  /** Quanto caíram brancos e nulos entre os turnos, em pontos do eleitorado */
  quedaBn: number
}

export const URNA_BASE = '2020'

/** Pontos do eleitorado a mais que a urna base; margem de 95% */
export type Urna = {
  modelo: string
  secoes: number
  dif: number
  margem: number
}

/** Ponto mais próximo com frações ≥ 0 que somam 1 */
export function projetar(v: number[]) {
  const u = [...v].sort((x, y) => y - x)
  let soma = 0
  let corte = 0
  u.forEach((x, i) => {
    soma += x
    const t = (soma - 1) / (i + 1)
    if (x > t) corte = t
  })
  return v.map((x) => Math.max(0, x - corte))
}

/** Somas de X'X e X'Y, com cada seção pesada pelo inverso do eleitorado */
export type Somas = { g: number[][]; h: number[][] }

export const somasVazias = (k: number): Somas => ({
  g: Array.from({ length: k }, () => Array<number>(k).fill(0)),
  h: Array.from({ length: k }, () => Array<number>(DESTINOS).fill(0)),
})

export function acumular({ g, h }: Somas, x: number[], y: number[]) {
  const w = 1 / x.reduce((t, n) => t + n, 0)
  for (let i = 0; i < x.length; i++) {
    if (!x[i]) continue
    for (let j = 0; j < x.length; j++) g[i][j] += w * x[i] * x[j]
    for (let j = 0; j < DESTINOS; j++) h[i][j] += w * x[i] * y[j]
  }
}

/**
 * Mínimos quadrados em que cada linha (origem) distribui 100% dos seus votos
 * entre os destinos, por gradiente projetado acelerado.
 */
export function ajustar({ g, h }: Somas, maxPassos = 60_000) {
  const k = g.length
  // Limite de Gershgorin para o maior autovalor
  const L = Math.max(
    ...g.map((l) => l.reduce((t, n) => t + Math.abs(n), 0)),
    1e-9,
  )
  let b = h.map(() => Array<number>(DESTINOS).fill(1 / DESTINOS))
  let z = b
  let t = 1
  for (let passo = 0; passo < maxPassos; passo++) {
    const novo = z.map((linha, i) =>
      projetar(
        linha.map((v, d) => {
          let grad = -h[i][d]
          for (let j = 0; j < k; j++) grad += g[i][j] * z[j][d]
          return v - grad / L
        }),
      ),
    )
    let maior = 0
    let volta = 0
    for (let i = 0; i < k; i++)
      for (let d = 0; d < DESTINOS; d++) {
        const dif = novo[i][d] - b[i][d]
        maior = Math.max(maior, Math.abs(dif))
        volta += (z[i][d] - novo[i][d]) * dif
      }
    // Recomeça o impulso quando ele aponta para o lado errado
    const t2 = volta > 0 ? 1 : (1 + Math.sqrt(1 + 4 * t * t)) / 2
    const m = volta > 0 ? 0 : (t - 1) / t2
    const antes = b
    z = novo.map((l, i) => l.map((v, d) => v + m * (v - antes[i][d])))
    b = novo
    t = t2
    if (maior < 1e-10) break
  }
  return b
}

/** Resolve m·x = v por eliminação de Gauss, para cada coluna de v */
export function resolver(m: number[][], v: number[][]) {
  const n = m.length
  const t = m.map((l, i) => [...l, ...v[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let i = c + 1; i < n; i++)
      if (Math.abs(t[i][c]) > Math.abs(t[p][c])) p = i
    if (Math.abs(t[p][c]) < 1e-12) throw new Error('sistema sem solução única')
    ;[t[c], t[p]] = [t[p], t[c]]
    for (let i = 0; i < n; i++) {
      if (i === c) continue
      const f = t[i][c] / t[c][c]
      if (f) for (let j = c; j < t[i].length; j++) t[i][j] -= f * t[c][j]
    }
  }
  return t.map((l, i) => l.slice(n).map((x) => x / l[i]))
}

export type Observacao = {
  grupo: string
  peso: number
  x: number[]
  y: number
}

/**
 * Regressão que só compara seções do mesmo grupo (a cidade). O erro padrão
 * trata as seções de um grupo como parecidas entre si.
 */
export function regredirNoGrupo(obs: Observacao[]) {
  const k = obs[0].x.length
  const zeros = () => Array<number>(k).fill(0)
  const medias = new Map<string, { peso: number; x: number[]; y: number }>()
  for (const o of obs) {
    let m = medias.get(o.grupo)
    if (!m) {
      m = { peso: 0, x: zeros(), y: 0 }
      medias.set(o.grupo, m)
    }
    m.peso += o.peso
    m.y += o.peso * o.y
    for (let j = 0; j < k; j++) m.x[j] += o.peso * o.x[j]
  }
  const centrar = (o: Observacao) => {
    const m = medias.get(o.grupo)
    if (!m) throw new Error(`grupo ${o.grupo} sem média`)
    return { x: o.x.map((v, j) => v - m.x[j] / m.peso), y: o.y - m.y / m.peso }
  }
  const g = Array.from({ length: k }, zeros)
  const h = zeros()
  for (const o of obs) {
    const { x, y } = centrar(o)
    for (let i = 0; i < k; i++) {
      h[i] += o.peso * x[i] * y
      for (let j = 0; j < k; j++) g[i][j] += o.peso * x[i] * x[j]
    }
  }
  const inversa = resolver(
    g,
    g.map((_, i) => g.map((_, j) => Number(i === j))),
  )
  const b = inversa.map((l) => l.reduce((t, v, j) => t + v * h[j], 0))
  const residuos = new Map<string, number[]>()
  for (const o of obs) {
    const { x, y } = centrar(o)
    const e = o.peso * (y - x.reduce((t, v, j) => t + v * b[j], 0))
    let r = residuos.get(o.grupo)
    if (!r) {
      r = zeros()
      residuos.set(o.grupo, r)
    }
    for (let j = 0; j < k; j++) r[j] += e * x[j]
  }
  const variancia = zeros()
  for (const r of residuos.values())
    inversa.forEach((l, i) => {
      variancia[i] += l.reduce((t, v, j) => t + v * r[j], 0) ** 2
    })
  return { b, erro: variancia.map(Math.sqrt) }
}
