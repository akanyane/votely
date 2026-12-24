import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronLeftIcon } from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import { Moldura } from '@/components/painel/Moldura'
import {
  AZUL,
  Cabeca,
  Cartao,
  num,
  pct,
  VERDE,
} from '@/components/painel/partes'
import conferencia from '@/config/conferencia.json'
import {
  type AnaliseTurnos,
  type Cidade,
  MIN_TROCA_SECAO,
  percentuais,
  salto,
  trocaMinima,
  votantes1,
  votantes2,
} from '@/lib/analise'
import type { ConferenciaTurno } from '@/lib/conferencia'
import { nomeCurto } from '@/lib/painel/dados'
import { cn } from '@/lib/utils'
import { normalizar, UFS } from '@/lib/votely'

const PAGINA = 50
const TEXTO = 'm-0 max-w-[820px] text-[15px] text-pretty text-[#B4B8C7]'
const CAMPO =
  'h-11 rounded-[10px] border border-white/10 bg-[#0E1019] px-3 text-[15px] text-[#F4F5F8]'

const consulta = {
  queryKey: ['analise-turnos'],
  queryFn: async (): Promise<AnaliseTurnos> => {
    const r = await fetch('/data/turnos.json')
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json()
  },
  staleTime: Number.POSITIVE_INFINITY,
}

const CONFERENCIA = conferencia as ConferenciaTurno[]
/** Seções com votos diferentes ou presentes em só uma das fontes */
const divergentes = (c: ConferenciaTurno) =>
  c.diferentes.length + c.soNoBoletim + c.soNoOficial

const p1 = (n: number) => pct(n, 1)
const sinal = (n: number, casas = 1) =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${pct(Math.abs(n), casas).slice(0, -1)}`

/** /analise: presidente no 1º e no 2º turno, cidade por cidade */
export function PaginaAnalise() {
  const q = useQuery(consulta)
  return (
    <Moldura>
      <header>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-0.5 pr-2 text-[15px] font-semibold text-[#8B90A3] no-underline hover:text-[#F4F5F8]"
        >
          <ChevronLeftIcon className="size-5" strokeWidth={2.4} />
          Votely
        </Link>
      </header>
      <div className="flex flex-col gap-1.5">
        <span className="painel-rotulo">PRESIDENTE · 1º × 2º TURNO</span>
        <h1 className="f-display m-0 text-[clamp(26px,4vw,38px)] leading-[1.1] font-bold tracking-[-0.01em] [font-stretch:80%]">
          Os números fecham?
        </h1>
        <p className={TEXTO}>
          Comparamos os votos dos dois turnos em todas as cidades e seções do
          Brasil, à procura de resultados que a mudança normal de votos não
          explica. Toda conta é feita igual para os dois candidatos.
        </p>
      </div>
      {q.data ? (
        <Conteudo d={q.data} />
      ) : (
        <Cartao className="p-6 text-[15px] text-[#B4B8C7]">
          {q.isError
            ? 'Não conseguimos carregar a análise agora.'
            : 'Carregando a votação das cidades…'}
        </Cartao>
      )}
      <footer className="mt-6 border-t border-white/[0.08] pt-5 text-[13px] text-[#8B90A3]">
        Fonte: votação por seção, detalhe da votação e boletins de urna do
        Portal de Dados Abertos do TSE (dadosabertos.tse.jus.br)
        {q.data && `, gerados em ${q.data.dataTse}`}. O Votely não é um serviço
        oficial da Justiça Eleitoral.
      </footer>
    </Moldura>
  )
}

function Conteudo({ d }: { d: AnaliseTurnos }) {
  const nA = nomeCurto(d.a)
  const nB = nomeCurto(d.b)
  return (
    <>
      <Resumo d={d} nA={nA} nB={nB} />
      <Virada d={d} nA={nA} nB={nB} />
      <Cidades d={d} nA={nA} nB={nB} />
      <Secoes d={d} nA={nA} nB={nB} />
      <Conferencia d={d} nA={nA} />
      <Limites />
    </>
  )
}

type Props = { d: AnaliseTurnos; nA: string; nB: string }

function Resumo({ d, nA, nB }: Props) {
  const maior = (lado: 'a' | 'b') =>
    d.cidades.reduce((m, c) => (salto(c, lado) > salto(m, lado) ? c : m))
  const bate = CONFERENCIA.every((c) => divergentes(c) === 0)
  const cartoes = [
    { lado: 'a' as const, nome: nA, cor: AZUL },
    { lado: 'b' as const, nome: nB, cor: VERDE },
  ]
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <Cartao className="flex flex-col gap-2 p-5">
        <span className="text-[14px] text-[#B4B8C7]">
          Boletins de urna × total oficial
        </span>
        <span className="f-display text-[32px] leading-none font-bold [font-stretch:80%]">
          {bate ? 'Batem' : 'Não batem'}
        </span>
        <span className="text-[13px] text-pretty text-[#8B90A3]">
          {bate
            ? `Nenhum voto de diferença nas ${num(CONFERENCIA[0].comparadas)} seções do 1º turno e nas ${num(CONFERENCIA[1].comparadas)} do 2º`
            : 'Veja a diferença na conferência, abaixo'}
        </span>
      </Cartao>
      {cartoes.map(({ lado, nome, cor }) => {
        const c = maior(lado)
        const p = percentuais(c)
        return (
          <Cartao key={lado} className="flex flex-col gap-2 p-5">
            <span className="flex items-center gap-2 text-[14px] text-[#B4B8C7]">
              <Bolinha cor={cor} />
              Maior salto de {nome} numa cidade
            </span>
            <span className="f-display text-[32px] leading-none font-bold tabular-nums [font-stretch:80%]">
              {sinal(salto(c, lado))} pontos
            </span>
            <span className="text-[13px] text-pretty text-[#8B90A3]">
              {c.nome} ({c.uf}): de {p1(p[`${lado}1`])} para {p1(p[`${lado}2`])}
              . Os demais candidatos tinham {p1(p.outros1)}
            </span>
          </Cartao>
        )
      })}
    </div>
  )
}

/** De onde podem ter vindo os votos a mais do 2º turno */
function Virada({ d, nA, nB }: Props) {
  const v = d.brasil
  const gA = v.a2 - v.a1
  const gB = v.b2 - v.b1
  const total = gA + gB
  const fontes = [
    ['Votos dos demais candidatos no 1º turno', v.outros1],
    ['Brancos e nulos a menos', v.bn1 - v.bn2],
    ['Votantes a mais', votantes2(v) - votantes1(v)],
  ] as const
  return (
    <Cartao className="flex flex-col gap-4 p-5">
      <Cabeca
        numero="01"
        rotulo="BRASIL"
        titulo="De onde vieram os votos do 2º turno"
      />
      <p className={TEXTO}>
        Os dois cresceram, mas em ritmo diferente: {nA} ganhou{' '}
        <b className="text-[#F4F5F8]">{num(gA)}</b> votos e {nB} ganhou{' '}
        <b className="text-[#F4F5F8]">{num(gB)}</b>. De cada 100 votos novos,{' '}
        {num((100 * gA) / total)} foram para {nA}. Foi isso que decidiu a
        eleição.
      </p>
      <div className="grid gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.08] md:grid-cols-3">
        {fontes.map(([rotulo, n]) => (
          <div key={rotulo} className="flex flex-col gap-1 bg-[#0E1019] p-4">
            <span className="text-[13px] text-[#8B90A3]">{rotulo}</span>
            <span className="f-display text-[24px] font-bold tabular-nums [font-stretch:80%]">
              {num(n)}
            </span>
          </div>
        ))}
      </div>
      <p className={TEXTO}>
        Os três somam exatamente os {num(total)} votos novos. Os dados mostram
        quantos votos foram para cada lado, mas não por que os eleitores
        decidiram assim: o voto é secreto, e só pesquisas de opinião ajudam a
        responder isso.
      </p>
    </Cartao>
  )
}

const ORDENS = {
  inesperado: 'Mais longe do previsto',
  saltoA: 'Maior salto de A',
  saltoB: 'Maior salto de B',
  trocaA: 'Troca mínima para A',
  trocaB: 'Troca mínima para B',
} as const
type Ordem = keyof typeof ORDENS

const desvio = (c: Cidade) => percentuais(c).a2 - c.esperado

const CHAVE: Record<Ordem, (c: Cidade) => number> = {
  inesperado: (c) => Math.abs(desvio(c)),
  saltoA: (c) => salto(c, 'a'),
  saltoB: (c) => salto(c, 'b'),
  trocaA: (c) => trocaMinima(c, 'a'),
  trocaB: (c) => trocaMinima(c, 'b'),
}

function Cidades({ d, nA, nB }: Props) {
  const [busca, setBusca] = useState('')
  const [uf, setUf] = useState('')
  const [ordem, setOrdem] = useState<Ordem>('inesperado')
  const [limite, setLimite] = useState(PAGINA)

  const lista = useMemo(() => {
    const t = normalizar(busca.trim())
    return d.cidades
      .filter(
        (c) => (!uf || c.uf === uf) && (!t || normalizar(c.nome).includes(t)),
      )
      .map((c) => ({ c, k: CHAVE[ordem](c) }))
      .sort((x, y) => y.k - x.k)
      .map(({ c }) => c)
  }, [d, busca, uf, ordem])
  const longe = useMemo(
    () => ({
      a: d.cidades.filter((c) => desvio(c) > 5).length,
      b: d.cidades.filter((c) => desvio(c) < -5).length,
    }),
    [d],
  )
  const rotulo = (o: Ordem) =>
    ORDENS[o].replace(/ A$/, ` ${nA}`).replace(/ B$/, ` ${nB}`)

  return (
    <Cartao className="flex flex-col gap-4 p-5">
      <Cabeca numero="02" rotulo="CIDADES" titulo="Procure a sua cidade" />
      <p className={TEXTO}>
        O <b className="text-[#F4F5F8]">previsto</b> usa só a votação do 1º
        turno: aprende como as cidades do país se comportaram e aplica a mesma
        regra a cada uma. Ele explica {p1(100 * d.modelo.r2)} da variação entre
        as cidades, com erro típico de{' '}
        {pct(d.modelo.desvioTipico, 1).slice(0, -1)} ponto. Só{' '}
        {num(longe.a + longe.b)} das {num(d.cidades.length)} cidades ficaram a
        mais de 5 pontos do previsto: {num(longe.a)} a favor de {nA} e{' '}
        {num(longe.b)} a favor de {nB}.
      </p>
      <p className={TEXTO}>
        A <b className="text-[#F4F5F8]">troca mínima</b> é quanto o candidato
        ganhou além dos votos dos demais candidatos, dos brancos e nulos e dos
        novos votantes. São votos que só se explicam por gente que mudou de lado
        ou por outras pessoas votando.
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          aria-label="Buscar cidade"
          placeholder="Buscar cidade"
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value)
            setLimite(PAGINA)
          }}
          className={cn(CAMPO, 'min-w-[200px] flex-1')}
        />
        <select
          aria-label="Estado"
          value={uf}
          onChange={(e) => {
            setUf(e.target.value)
            setLimite(PAGINA)
          }}
          className={CAMPO}
        >
          <option value="">Todos os estados</option>
          {UFS.map(([s, nome]) => (
            <option key={s} value={s}>
              {nome}
            </option>
          ))}
        </select>
        <select
          aria-label="Ordenar por"
          value={ordem}
          onChange={(e) => {
            setOrdem(e.target.value as Ordem)
            setLimite(PAGINA)
          }}
          className={CAMPO}
        >
          {(Object.keys(ORDENS) as Ordem[]).map((o) => (
            <option key={o} value={o}>
              {rotulo(o)}
            </option>
          ))}
        </select>
      </div>
      <Tabela
        largura="min-w-[900px]"
        colunas={[
          'Cidade',
          `${nA} 1º`,
          `${nB} 1º`,
          'Demais 1º',
          `${nA} 2º`,
          `${nB} 2º`,
          `${nA} previsto`,
          'Diferença',
          'Troca mínima',
        ]}
      >
        {lista.slice(0, limite).map((c) => {
          const p = percentuais(c)
          const dif = desvio(c)
          return (
            <Linha
              key={`${c.uf}-${c.nome}`}
              titulo={`${c.nome} (${c.uf})`}
              celulas={[
                p1(p.a1),
                p1(p.b1),
                p1(p.outros1),
                <b key="a">{p1(p.a2)}</b>,
                <b key="b">{p1(p.b2)}</b>,
                p1(c.esperado),
                sinal(dif),
                <Troca key="t" v={c} nA={nA} nB={nB} />,
              ]}
            />
          )
        })}
      </Tabela>
      {lista.length === 0 && (
        <p className={TEXTO}>Nenhuma cidade com esse nome.</p>
      )}
      <Mais
        mostrados={Math.min(limite, lista.length)}
        total={lista.length}
        onMais={() => setLimite((l) => l + PAGINA)}
      />
    </Cartao>
  )
}

function Secoes({ d, nA, nB }: Props) {
  const [lado, setLado] = useState<'a' | 'b'>('a')
  const [limite, setLimite] = useState(20)
  const lista = useMemo(
    () =>
      d.secoes
        .filter((s) => trocaMinima(s, lado) >= MIN_TROCA_SECAO)
        .sort((x, y) => trocaMinima(y, lado) - trocaMinima(x, lado)),
    [d, lado],
  )
  const diferenca = Math.abs(d.a.v2 - d.b.v2)
  const { a, b } = d.trocas
  return (
    <Cartao className="flex flex-col gap-4 p-5">
      <Cabeca numero="03" rotulo="SEÇÕES" titulo="Onde houve troca de lado">
        <div className="flex rounded-[11px] border border-white/[0.08] bg-white/[0.04] p-[3px]">
          {(
            [
              ['a', nA],
              ['b', nB],
            ] as const
          ).map(([l, nome]) => (
            <button
              key={l}
              type="button"
              aria-pressed={l === lado}
              onClick={() => {
                setLado(l)
                setLimite(20)
              }}
              className={cn(
                'min-h-9 cursor-pointer rounded-lg px-3.5 text-[13px] font-medium',
                l === lado ? 'bg-[#F4F5F8] text-[#090A0F]' : 'text-[#8B90A3]',
              )}
            >
              Para {nome}
            </button>
          ))}
        </div>
      </Cabeca>
      <p className={TEXTO}>
        Em {num(d.secoesComparadas)} seções com 100 ou mais votantes, a troca
        mínima soma <b className="text-[#F4F5F8]">{num(a.votos)}</b> votos para{' '}
        {nA} (em {num(a.secoes)} seções) e{' '}
        <b className="text-[#F4F5F8]">{num(b.votos)}</b> para {nB} (em{' '}
        {num(b.secoes)}). O lado que cresceu mais no país aparece mais, como é
        de esperar. A diferença final entre os dois foi de {num(diferenca)}{' '}
        votos.
      </p>
      <p className={TEXTO}>
        A lista mostra as seções com {MIN_TROCA_SECAO} votos ou mais. São as que
        mais valem uma conferência do boletim de urna.
      </p>
      <Tabela
        largura="min-w-[760px]"
        colunas={[
          'Seção',
          `${nA} 1º → 2º`,
          `${nB} 1º → 2º`,
          'Demais 1º',
          'Brancos e nulos',
          'Votantes',
          'Troca mínima',
        ]}
      >
        {lista.slice(0, limite).map((s) => (
          <Linha
            key={`${s.uf}-${s.cidade}-${s.zona}-${s.secao}`}
            titulo={`${s.cidade} (${s.uf})`}
            sub={`Zona ${s.zona} · Seção ${s.secao}`}
            celulas={[
              `${s.a1} → ${s.a2}`,
              `${s.b1} → ${s.b2}`,
              s.outros1,
              `${s.bn1} → ${s.bn2}`,
              `${votantes1(s)} → ${votantes2(s)}`,
              <b key="t">{trocaMinima(s, lado)}</b>,
            ]}
          />
        ))}
      </Tabela>
      <Mais
        mostrados={Math.min(limite, lista.length)}
        total={lista.length}
        onMais={() => setLimite((l) => l + PAGINA)}
      />
      <Link
        to="/live/secoes"
        className="text-[15px] font-semibold text-[#67E8F9]"
      >
        Ver também as seções com 100% dos votos para um candidato
      </Link>
    </Cartao>
  )
}

function Conferencia({ d, nA }: { d: AnaliseTurnos; nA: string }) {
  const maior = Math.max(
    ...d.urnas.flatMap((u) => [Math.abs(u.t1), Math.abs(u.t2)]),
  )
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Cartao className="flex flex-col gap-4 p-5">
        <Cabeca
          numero="04"
          rotulo="CONFERÊNCIA"
          titulo="Boletins × total oficial"
        />
        <p className={TEXTO}>
          Comparamos o boletim de cada urna com a votação oficial da mesma
          seção: cada candidato, brancos e nulos. Votos criados, perdidos ou
          passados de um candidato para outro na totalização apareceriam aqui.
          As duas fontes são publicadas pelo TSE: a conferência independente é
          comparar o boletim impresso na seção com o do site.
        </p>
        <Tabela colunas={['Turno', 'Seções', 'Votos', 'Seções diferentes']}>
          {CONFERENCIA.map((c) => (
            <Linha
              key={c.turno}
              titulo={`${c.turno}º turno`}
              celulas={[num(c.comparadas), num(c.votos), num(divergentes(c))]}
            />
          ))}
        </Tabela>
      </Cartao>
      <Cartao className="flex flex-col gap-4 p-5">
        <Cabeca
          numero="05"
          rotulo="URNAS"
          titulo="O modelo da urna fez diferença?"
        />
        <p className={TEXTO}>
          Quanto {nA} teve a mais ou a menos em cada modelo, em pontos, em
          relação à média da própria cidade. A maior diferença foi de{' '}
          {pct(maior, 2).slice(0, -1)} ponto, e já existia no 1º turno.
        </p>
        <Tabela colunas={['Modelo', 'Seções', '1º turno', '2º turno']}>
          {d.urnas.map((u) => (
            <Linha
              key={u.modelo}
              titulo={`UE ${u.modelo}`}
              celulas={[num(u.secoes), sinal(u.t1, 2), sinal(u.t2, 2)]}
            />
          ))}
        </Tabela>
      </Cartao>
    </div>
  )
}

function Limites() {
  return (
    <Cartao className="flex flex-col gap-2 p-5">
      <span className="painel-rotulo">O QUE ESTA ANÁLISE NÃO ALCANÇA</span>
      <p className={TEXTO}>
        Resultado fora do previsto não é prova de fraude: campanha local, apoio
        de prefeito e seções pequenas também causam saltos. E resultado dentro
        do previsto não prova que nada aconteceu.
      </p>
      <p className={TEXTO}>
        Estes testes enxergam votos alterados depois da urna e mudanças
        concentradas em cidades, seções ou modelos de urna. Não enxergam compra
        de votos, coação, alguém votando no lugar de outro ou uma alteração
        igual em todas as urnas antes da impressão do boletim. Para isso existem
        outras verificações, como o teste de integridade das urnas e as
        auditorias dos partidos.
      </p>
    </Cartao>
  )
}

// ---------- peças ----------

function Bolinha({ cor }: { cor: string }) {
  return (
    <span
      className="size-2.5 flex-none rounded-full"
      style={{ background: `rgb(${cor})` }}
    />
  )
}

function Troca({ v, nA, nB }: { v: Cidade; nA: string; nB: string }) {
  const a = trocaMinima(v, 'a')
  const b = trocaMinima(v, 'b')
  if (!a && !b) return '—'
  return (
    <span className="inline-flex items-center gap-1.5">
      <Bolinha cor={a ? AZUL : VERDE} />
      {num(a || b)} p/ {a ? nA : nB}
    </span>
  )
}

function Tabela({
  colunas,
  largura,
  children,
}: {
  colunas: string[]
  largura?: string
  children: ReactNode
}) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full border-collapse text-[14px]', largura)}>
        <thead>
          <tr className="text-[12px] text-[#8B90A3]">
            {colunas.map((c, i) => (
              <th
                key={c}
                className={cn(
                  'py-2 font-medium whitespace-nowrap',
                  i ? 'pl-4 text-right' : 'text-left',
                )}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

function Linha({
  titulo,
  sub,
  celulas,
}: {
  titulo: string
  sub?: string
  celulas: ReactNode[]
}) {
  return (
    <tr className="border-t border-white/[0.06]">
      <th scope="row" className="py-2.5 text-left font-medium">
        {titulo}
        {sub && (
          <span className="block text-[12px] font-normal text-[#8B90A3]">
            {sub}
          </span>
        )}
      </th>
      {celulas.map((c, i) => (
        <td
          // biome-ignore lint/suspicious/noArrayIndexKey: colunas fixas
          key={i}
          className="py-2.5 pl-4 text-right whitespace-nowrap tabular-nums"
        >
          {c}
        </td>
      ))}
    </tr>
  )
}

function Mais({
  mostrados,
  total,
  onMais,
}: {
  mostrados: number
  total: number
  onMais: () => void
}) {
  if (!total) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#8B90A3]">
      {num(mostrados)} de {num(total)}
      {mostrados < total && (
        <button
          type="button"
          onClick={onMais}
          className="min-h-11 cursor-pointer rounded-[10px] border border-white/10 bg-white/[0.03] px-4 text-[14px] font-medium text-[#F4F5F8] hover:bg-white/[0.08]"
        >
          Mostrar mais
        </button>
      )}
    </div>
  )
}
