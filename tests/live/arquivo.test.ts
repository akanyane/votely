import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import type {
  EstadoLive,
  MapaCidades,
  ResultadoCargo,
  Snapshot,
  UfNoMapa,
  VotosMunicipios,
} from '@/lib/live/tipos'
import { UFS } from '@/lib/votely'

const ler = <T>(turno: number, nome: string): T =>
  JSON.parse(readFileSync(`public/resultados/t${turno}/${nome}.json`, 'utf8'))

describe.each([1, 2])('cópia fixa dos resultados: %iº turno', (t) => {
  const pres = ler<EstadoLive<ResultadoCargo>>(t, 'pres-br')
  if (pres.estado !== 'ok') throw new Error('sem presidente')

  test('todos os cargos são oficiais e finais', () => {
    const cargos = t === 1 ? ['gov', 'sen', 'depfed', 'depest'] : ['gov']
    for (const [uf] of UFS)
      for (const c of cargos) {
        const r = ler<EstadoLive<ResultadoCargo>>(t, `${c}-${uf}`)
        if (r.estado === 'ok') {
          expect(r.dados).toMatchObject({ final: true, simulado: false })
          const cidades = ler<VotosMunicipios>(t, `cidades-${c}-${uf}`)
          expect(Object.keys(cidades.cidades).length).toBeGreaterThan(0)
        } else {
          expect(r.estado).toBe('sem_segundo_turno')
          expect(t).toBe(2)
        }
      }
  })

  test('mapas cobrem 27 estados e 5.571 cidades', () => {
    const mapa = ler<EstadoLive<UfNoMapa[]>>(t, 'mapa')
    expect(mapa.estado === 'ok' && mapa.dados.length).toBe(27)
    const cidades = ler<MapaCidades>(t, 'mapa-cidades')
    expect(Object.keys(cidades.cidades)).toHaveLength(5571)
  })

  test('histórico de presidente termina no resultado final', () => {
    const h = ler<Snapshot[]>(t, 'historico-pres-br')
    expect(h.length).toBeGreaterThan(10)
    const votos = new Map(h.at(-1)?.c.map(([sq, n]) => [sq, n]))
    for (const c of pres.dados.candidatos) expect(votos.get(c.sq)).toBe(c.votos)
  })
})
