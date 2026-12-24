import type { ReactNode } from 'react'
import { Cabeca, Cartao, num, pct } from '@/components/painel/partes'
import dados from '@/config/transferencia.json'
import type {
  Transferencia as Dados,
  Faixa,
  TransferenciaAno,
} from '@/lib/transferencia'
import { Linha, Tabela, TEXTO } from './pecas'

const D = dados as unknown as Dados
const [A22, A26] = D.anos

const p1 = (n: number) => pct(n, 1)
const faixa = ([de, ate]: Faixa) =>
  Math.round(de) === Math.round(ate)
    ? `${Math.round(de)}%`
    : `${Math.round(de)}–${Math.round(ate)}%`

const origem = (ano: TransferenciaAno, nome: string) => {
  const o = ano.origens.find((x) => x.nome === nome)
  if (!o) throw new Error(`origem ${nome} não achada`)
  return o
}
const milhoes = (votos: number, [de, ate]: Faixa) =>
  `${pct((votos * de) / 1e8, 1).slice(0, -1)} a ${pct((votos * ate) / 1e8, 1).slice(0, -1)} milhões`

/** Lula × Flávio, Quaest de 17 a 20/10/2026 (via Exame) */
const QUAEST: Record<string, string> = {
  'Augusto Cury': '48 × 33',
  'Renan Santos': '25 × 51',
  'Ronaldo Caiado': '21 × 57',
}
const CANDIDATOS = [
  'Augusto Cury',
  'Renan Santos',
  'Ronaldo Caiado',
  'Romeu Zema',
]
const FORA = ['Branco ou nulo', 'Não votou']

/** Quem votou em cada candidato no 1º turno, e em quem votou no 2º */
export function Transferencia() {
  const bn = origem(A26, 'Branco ou nulo')
  const faltou = origem(A26, 'Não votou')
  const [t1, t2] = A26.turnos
  const antes = A22.turnos[1]
  const primeiro = D.volta[0]
  const ultimo = D.volta[D.volta.length - 1]

  return (
    <Cartao className="flex flex-col gap-5 p-5">
      <Cabeca
        numero="02"
        rotulo="ESTIMATIVA"
        titulo="Para onde foram os votos do 1º turno"
      />
      <p className={TEXTO}>
        O voto é secreto, então ninguém sabe o caminho de cada um. Comparando{' '}
        {num(A26.secoes)} seções, dá para estimar. Fizemos três contas e
        mostramos do menor ao maior resultado; uma faixa larga quer dizer menos
        certeza.
      </p>

      <Tabela colunas={['Votou em', 'Lula', 'Flávio', 'Pesquisa']}>
        {CANDIDATOS.map((nome) => {
          const o = origem(A26, nome)
          return (
            <Linha
              key={nome}
              titulo={nome}
              sub={`${num(o.votos)} votos`}
              celulas={[faixa(o.a), faixa(o.b), QUAEST[nome] ?? '–']}
            />
          )
        })}
      </Tabela>
      <p className={TEXTO}>
        O restante foi para branco, nulo ou não votou. A pesquisa é a Quaest de
        17 a 20 de outubro, com a intenção de voto em Lula × Flávio. Os votos de
        Cury, Renan e Caiado se dividiram, e as pesquisas já mostravam isso,
        embora a estimativa dê a Lula um pouco mais do que elas.
      </p>

      <Titulo>O que mais chama atenção: brancos, nulos e quem faltou</Titulo>
      <p className={TEXTO}>
        Pela estimativa, Lula recebeu de {milhoes(bn.votos, bn.a)} de votos de
        quem tinha votado branco ou nulo, e de {milhoes(faltou.votos, faltou.a)}{' '}
        de quem tinha faltado. Flávio recebeu bem menos dos dois grupos. Na
        mesma Quaest, eles estavam quase empatados: 40% para Lula e 36% para
        Flávio. Em 2022, o mesmo cálculo mostra uma divisão bem mais parelha.
      </p>
      <Tabela colunas={['1º turno', 'PT 22', 'PL 22', 'PT 26', 'PL 26']}>
        {FORA.map((nome) => {
          const [x, y] = [origem(A22, nome), origem(A26, nome)]
          return (
            <Linha
              key={nome}
              titulo={nome}
              celulas={[faixa(x.a), faixa(x.b), faixa(y.a), faixa(y.b)]}
            />
          )
        })}
      </Tabela>

      <Titulo>Uma explicação possível: eleitores de Lula que voltaram</Titulo>
      <p className={TEXTO}>
        No 1º turno de 2026, Lula teve {p1(t1.a)} do eleitorado, bem abaixo dos{' '}
        {p1(antes.a)} do 2º turno de 2022. No 2º turno, chegou a {p1(t2.a)}. Ele
        cresceu mais onde estava mais longe da votação de 2022:{' '}
        {p1(ultimo.ganho).slice(0, -1)} pontos nas cidades mais distantes e{' '}
        {p1(primeiro.ganho).slice(0, -1)} nas mais próximas. E o mapa do 2º
        turno ficou muito parecido com o de 2022: semelhança de{' '}
        {num(Math.round(100 * D.correlacao))} em 100 entre as cidades. A tabela
        mostra o % do eleitorado.
      </p>
      <Tabela colunas={['Turno/ano', '1º/22', '2º/22', '1º/26', '2º/26']}>
        {(
          [
            ['Lula', 'a'],
            ['Bolsonaro / Flávio', 'b'],
            ['Branco ou nulo', 'bn'],
            ['Não votou', 'faltou'],
          ] as const
        ).map(([nome, k]) => (
          <Linha
            key={k}
            titulo={nome}
            celulas={[...A22.turnos, ...A26.turnos].map((t) => p1(t[k]))}
          />
        ))}
      </Tabela>

      <div className="grid gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.08] md:grid-cols-2">
        <Lado titulo="O que segue sem resposta">
          <li>
            As sete pesquisas encerradas na véspera davam Flávio à frente, por
            0,3 a 3 pontos. Lula venceu por 3,6.
          </li>
          <li>
            A volta de eleitores de 2022 explica só parte do crescimento, e o
            cálculo não diz por que eles tinham ficado de fora.
          </li>
        </Lado>
        <Lado titulo="O que pesa contra a suspeita">
          <li>
            No 1º turno, várias pesquisas erraram para o lado oposto: Datafolha,
            Quaest e Atlas davam Lula à frente, e Flávio venceu.
          </li>
          <li>
            Os boletins de urna batem com o resultado em todas as seções, e o
            cálculo pode exagerar a parte de quem votou branco ou nulo.
          </li>
        </Lado>
      </div>
      <p className="m-0 text-[13px] text-pretty text-[#8B90A3]">
        Pesquisas:{' '}
        <Fonte href="https://exame.com/brasil/para-onde-vao-os-votos-de-cury-caiado-e-renan-no-2o-turno-pesquisa-quaest-responde/">
          Quaest, na Exame
        </Fonte>{' '}
        e{' '}
        <Fonte href="https://en.wikipedia.org/wiki/Opinion_polling_for_the_2026_Brazilian_presidential_election">
          lista da Wikipédia
        </Fonte>
        . Nada aqui prova nem descarta fraude.
      </p>
    </Cartao>
  )
}

const Titulo = ({ children }: { children: ReactNode }) => (
  <h3 className="m-0 text-[17px] font-bold text-pretty">{children}</h3>
)

const Lado = ({
  titulo,
  children,
}: {
  titulo: string
  children: ReactNode
}) => (
  <div className="flex flex-col gap-2 bg-[#0E1019] p-4">
    <h4 className="m-0 text-[15px] font-semibold">{titulo}</h4>
    <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-[14px] text-pretty text-[#B4B8C7]">
      {children}
    </ul>
  </div>
)

const Fonte = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="text-[#67E8F9]">
    {children}
  </a>
)
