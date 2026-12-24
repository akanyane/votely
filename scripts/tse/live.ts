/** Resultados do TSE já normalizados, para os scripts */
import { ELEICAO } from '@/config/election'
import type {
  CargoLive,
  EstadoLive,
  ResultadoCargo,
  UfNoMapa,
} from '@/lib/live/tipos'
import { type UF, UFS } from '@/lib/votely'
import { obterEleicoes, obterResultadoArquivo, resolverAlvo } from './eleicoes'

export async function resultadoLive(
  cargo: CargoLive,
  abrangencia: UF | 'br',
  turno: 1 | 2 = ELEICAO.turno,
): Promise<EstadoLive<ResultadoCargo>> {
  try {
    const { dados: eleicoes } = await obterEleicoes()
    const alvo = resolverAlvo(eleicoes, cargo, abrangencia, turno)
    if (alvo.tipo !== 'arquivo') return { estado: alvo.tipo }
    const r = await obterResultadoArquivo(alvo.url, alvo.chave, cargo)
    return {
      estado: 'ok',
      dados: r.dados,
      obtidoEm: new Date(r.obtidoEm).toISOString(),
      desatualizado: r.desatualizado,
    }
  } catch (e) {
    console.error('[live]', cargo, abrangencia, e)
    return {
      estado: 'erro',
      mensagem: 'Não foi possível obter os dados do TSE agora.',
    }
  }
}

/** Presidente por UF, para o mapa: 27 arquivos, todos com o mesmo cache */
export async function mapaPresidente(
  turno: 1 | 2 = ELEICAO.turno,
): Promise<EstadoLive<UfNoMapa[]>> {
  const porUf = await Promise.all(
    UFS.map(
      async ([uf]) => [uf, await resultadoLive('pres', uf, turno)] as const,
    ),
  )
  const primeiro = porUf.find(([, r]) => r.estado !== 'ok')?.[1]
  if (porUf.every(([, r]) => r.estado !== 'ok')) {
    return primeiro && primeiro.estado !== 'ok'
      ? primeiro
      : { estado: 'erro', mensagem: 'Sem dados' }
  }
  let obtidoEm = ''
  let desatualizado = false
  const dados: UfNoMapa[] = []
  for (const [uf, r] of porUf) {
    if (r.estado !== 'ok') {
      desatualizado = true
      continue
    }
    if (r.obtidoEm > obtidoEm) obtidoEm = r.obtidoEm
    desatualizado ||= r.desatualizado
    dados.push({
      uf,
      pctSecoes: r.dados.secoes.pct,
      final: r.dados.final,
      validos: r.dados.totais.validos,
      comparecimento:
        r.dados.totais.validos +
        r.dados.totais.brancos.votos +
        r.dados.totais.nulos.votos,
      top: r.dados.candidatos.slice(0, 3).map((c) => ({
        sq: c.sq,
        nome: c.nome,
        partido: c.partido,
        pct: c.pct,
        votos: c.votos,
      })),
    })
  }
  return { estado: 'ok', dados, obtidoEm, desatualizado }
}
