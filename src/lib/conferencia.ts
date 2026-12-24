/**
 * Conferência seção por seção: boletim de urna × votação oficial do TSE para
 * presidente. Gerada por scripts/conferencia.ts em src/config/conferencia.json.
 */

/** número do votável (95 = branco, 96 = nulo) → votos */
export type VotosSecao = Map<string, number>

export type SecaoDiferente = {
  uf: string
  cidade: string
  zona: number
  secao: number
  /** [número, votos no boletim, votos no oficial], só onde diferem */
  votos: [string, number, number][]
}

export type ConferenciaTurno = {
  turno: 1 | 2
  /** Seções com boletim e votação oficial, comparadas voto a voto */
  comparadas: number
  iguais: number
  /** Votos nos boletins comparados, com brancos e nulos */
  votos: number
  diferentes: SecaoDiferente[]
  /** Seções com votos em só uma das fontes */
  soNoBoletim: number
  soNoOficial: number
}

/** O que muda entre as duas fontes; vazio quando são idênticas */
export function diferencas(
  boletim: VotosSecao,
  oficial: VotosSecao,
): SecaoDiferente['votos'] {
  return [...new Set([...boletim.keys(), ...oficial.keys()])]
    .sort((a, b) => Number(a) - Number(b))
    .map((n): [string, number, number] => [
      n,
      boletim.get(n) ?? 0,
      oficial.get(n) ?? 0,
    ])
    .filter(([, x, y]) => x !== y)
}
