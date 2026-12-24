/**
 * Soma os eleitos por partido a partir da cópia fixa em public/resultados.
 *
 * Uso: bun run partidos (depois de bun run arquivo)
 * Saída: public/resultados/partidos.json
 */
import { readFile, writeFile } from 'node:fs/promises'
import type { EstadoLive, ResultadoCargo } from '../src/lib/live/tipos'
import {
  CASAS,
  type Casa,
  type EleitosPorPartido,
  somarEleitos,
  totalEleitos,
} from '../src/lib/partidos'
import { type UF, UFS } from '../src/lib/votely'

async function ler(turno: 1 | 2, casa: Casa, uf: UF) {
  const r = JSON.parse(
    await readFile(`public/resultados/t${turno}/${casa}-${uf}.json`, 'utf8'),
  ) as EstadoLive<ResultadoCargo>
  return r.estado === 'ok' ? r.dados : null
}

const saida = {} as EleitosPorPartido
for (const casa of Object.keys(CASAS) as Casa[]) {
  let vagas = 0
  const resultados = await Promise.all(
    UFS.map(async ([uf]) => {
      // Governador decidido no 2º turno: vale o resultado do 2º
      const r =
        (casa === 'gov' ? await ler(2, casa, uf) : null) ??
        (await ler(1, casa, uf))
      if (!r) throw new Error(`sem resultado: ${casa} ${uf}`)
      vagas += r.vagas
      return { uf, candidatos: r.candidatos }
    }),
  )
  saida[casa] = somarEleitos(resultados)
  const total = totalEleitos(saida[casa])
  if (total !== vagas)
    throw new Error(`${casa}: ${total} eleitos para ${vagas} vagas`)
  console.log(
    `${CASAS[casa]}: ${total} eleitos, ${saida[casa].length} partidos`,
  )
}
await writeFile('public/resultados/partidos.json', JSON.stringify(saida))
