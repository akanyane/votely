import { queryOptions } from '@tanstack/react-query'
import { ELEICAO } from '@/config/election'
import type { UF } from '@/lib/votely'
import type {
  ApuracaoMunicipios,
  CargoLive,
  EstadoLive,
  MalhaCidades,
  MapaCidades,
  MunicipiosUf,
  ResultadoCargo,
  Snapshot,
  UfNoMapa,
  VotosMunicipios,
} from './tipos'

/**
 * Tudo vem de arquivos fixos em public/resultados, gerados uma vez por
 * scripts/arquivo.ts. O site não consulta o TSE nem banco de dados.
 */
async function ler<T>(turno: 1 | 2, nome: string): Promise<T> {
  const r = await fetch(`/resultados/t${turno}/${nome}.json`)
  if (!r.ok) throw new Error(`${nome}: HTTP ${r.status}`)
  return r.json()
}

const fixo = {
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: 30 * 60_000,
} as const

const lugar = (cargo: CargoLive, uf: UF | null) =>
  cargo === 'pres' ? 'br' : uf

export const resultadoQuery = (
  cargo: CargoLive,
  uf: UF | null,
  turno: 1 | 2 = ELEICAO.turno,
) =>
  queryOptions({
    queryKey: ['resultado', turno, cargo, lugar(cargo, uf)],
    queryFn: () =>
      ler<EstadoLive<ResultadoCargo>>(turno, `${cargo}-${lugar(cargo, uf)}`),
    enabled: cargo === 'pres' || !!uf,
    // Mantém o cargo anterior na tela enquanto o próximo carrega
    placeholderData: (anterior: EstadoLive<ResultadoCargo> | undefined) =>
      anterior,
    ...fixo,
  })

export const mapaQuery = (turno: 1 | 2 = ELEICAO.turno) =>
  queryOptions({
    queryKey: ['mapa', turno],
    queryFn: () => ler<EstadoLive<UfNoMapa[]>>(turno, 'mapa'),
    ...fixo,
  })

/** Evolução da apuração: só presidente e governador foram gravados */
export const historicoQuery = (
  cargo: CargoLive,
  uf: UF | null,
  turno: 1 | 2 = ELEICAO.turno,
) =>
  queryOptions({
    queryKey: ['historico', turno, cargo, lugar(cargo, uf)],
    queryFn: () =>
      ler<Snapshot[]>(turno, `historico-${cargo}-${lugar(cargo, uf)}`),
    ...fixo,
  })

/** Contorno dos municípios (arquivo estático, não muda durante a apuração) */
export const malhaQuery = (uf: UF | 'BR') =>
  queryOptions({
    queryKey: ['municipios', 'malha', uf],
    queryFn: async (): Promise<MunicipiosUf> => {
      const r = await fetch(`/municipios/${uf}.json`)
      if (!r.ok) throw new Error(`malha ${uf}: ${r.status}`)
      return r.json()
    },
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 30 * 60_000,
  })

export const apuracaoMunicipiosQuery = (uf: UF, turno: 1 | 2 = ELEICAO.turno) =>
  queryOptions({
    queryKey: ['apuracao', turno, uf],
    queryFn: () => ler<EstadoLive<ApuracaoMunicipios>>(turno, `apuracao-${uf}`),
    ...fixo,
  })

/** Os mais votados de cada cidade do estado, num arquivo só por cargo */
export const votosMunicipiosQuery = (
  cargo: CargoLive,
  uf: UF,
  turno: 1 | 2 = ELEICAO.turno,
) =>
  queryOptions({
    queryKey: ['cidades', turno, cargo, uf],
    queryFn: () => ler<VotosMunicipios>(turno, `cidades-${cargo}-${uf}`),
    // Estado sem 2º turno para governador não tem arquivo
    retry: false,
    ...fixo,
  })

/** Presidente em todas as cidades */
export const mapaCidadesQuery = (turno: 1 | 2 = ELEICAO.turno) =>
  queryOptions({
    queryKey: ['mapa-cidades', turno],
    queryFn: () => ler<MapaCidades>(turno, 'mapa-cidades'),
    ...fixo,
  })

/** Contorno de todas as cidades do Brasil (estático, ~250 KB comprimido) */
export const malhaCidadesQuery = () =>
  queryOptions({
    queryKey: ['municipios', 'malha', 'BR-cidades'],
    queryFn: async (): Promise<MalhaCidades> => {
      const r = await fetch('/municipios/BR-cidades.json')
      if (!r.ok) throw new Error(`malha BR-cidades: ${r.status}`)
      return r.json()
    },
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 30 * 60_000,
  })
