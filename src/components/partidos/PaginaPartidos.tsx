import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronDownIcon, ChevronLeftIcon } from 'lucide-react'
import { Moldura } from '@/components/painel/Moldura'
import { AZUL, Cartao, num, pct } from '@/components/painel/partes'
import {
  CASAS,
  type Casa,
  doEstado,
  type EleitosPartido,
  type EleitosPorPartido,
  totalEleitos,
} from '@/lib/partidos'
import { cn } from '@/lib/utils'
import { isUf, nomeUf, type UF, UFS } from '@/lib/votely'

const consulta = {
  queryKey: ['partidos'],
  queryFn: async (): Promise<EleitosPorPartido> => {
    const r = await fetch('/resultados/partidos.json')
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json()
  },
  staleTime: Number.POSITIVE_INFINITY,
}

const NOTAS: Record<Casa, string> = {
  depfed: 'Todas as 513 cadeiras estavam em disputa.',
  sen: 'Estavam em disputa 54 das 81 cadeiras, duas por estado. As outras 27 foram eleitas em 2022 e não entram nesta conta.',
  gov: 'Soma quem venceu no 1º turno e quem venceu no 2º.',
  depest: 'Deputados estaduais e, no Distrito Federal, distritais.',
}

/** Substantivo de quem foi eleito, para "12 deputados" */
const CARGOS: Record<Casa, [string, string]> = {
  depfed: ['deputado federal', 'deputados federais'],
  sen: ['senador', 'senadores'],
  gov: ['governador', 'governadores'],
  depest: ['deputado', 'deputados'],
}

/** /partidos: quantos cada partido elegeu, com a lista de eleitos */
export function PaginaPartidos({
  casa,
  uf,
  onBusca,
}: {
  casa: Casa
  uf: UF | null
  onBusca: (b: { casa?: Casa; uf?: UF | null }) => void
}) {
  const q = useQuery(consulta)
  const partidos = q.data ? doEstado(q.data[casa], uf) : []
  const total = totalEleitos(partidos)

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
        <span className="painel-rotulo">ELEITOS EM 2026</span>
        <h1 className="f-display m-0 text-[clamp(26px,4vw,38px)] leading-[1.1] font-bold tracking-[-0.01em] [font-stretch:80%]">
          Quantos cada partido elegeu
        </h1>
        <p className="m-0 max-w-[720px] text-[15px] text-pretty text-[#B4B8C7]">
          Toque num partido para ver os eleitos.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="grid w-full grid-cols-2 rounded-[11px] border border-white/[0.08] bg-white/[0.04] p-[3px] sm:flex sm:w-auto">
          {(Object.keys(CASAS) as Casa[]).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={c === casa}
              onClick={() => onBusca({ casa: c })}
              className={cn(
                'min-h-10 cursor-pointer rounded-lg px-3.5 text-[14px] font-medium whitespace-nowrap',
                c === casa
                  ? 'bg-[#F4F5F8] text-[#090A0F]'
                  : 'text-[#8B90A3] hover:text-[#F4F5F8]',
              )}
            >
              {CASAS[c]}
            </button>
          ))}
        </div>
        <select
          aria-label="Estado"
          value={uf ?? ''}
          onChange={(e) =>
            onBusca({ uf: isUf(e.target.value) ? e.target.value : null })
          }
          className="h-11 w-full rounded-[10px] border border-white/10 bg-[#0E1019] px-3 text-[15px] text-[#F4F5F8] sm:w-auto"
        >
          <option value="">Brasil todo</option>
          {UFS.map(([s, nome]) => (
            <option key={s} value={s}>
              {nome}
            </option>
          ))}
        </select>
      </div>

      <Cartao className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-1.5">
          <h2 className="painel-titulo m-0">
            {CASAS[casa]} · {uf ? nomeUf(uf) : 'Brasil'}
          </h2>
          {q.data && (
            <p className="m-0 text-[14px] text-pretty text-[#8B90A3]">
              {num(total)} {CARGOS[casa][total === 1 ? 0 : 1]} de{' '}
              {num(partidos.length)}{' '}
              {partidos.length === 1 ? 'partido' : 'partidos'}.
              {!uf && ` ${NOTAS[casa]}`}
            </p>
          )}
        </div>
        {q.data ? (
          <div>
            {partidos.map((p) => (
              <Partido
                // Troca de casa ou estado fecha as listas abertas
                key={`${casa}-${uf}-${p.partido}`}
                p={p}
                total={total}
                maior={partidos[0].eleitos.length}
                comUf={!uf}
              />
            ))}
          </div>
        ) : (
          <p className="m-0 text-[15px] text-[#B4B8C7]">
            {q.isError
              ? 'Não conseguimos carregar os eleitos agora.'
              : 'Carregando os eleitos…'}
          </p>
        )}
      </Cartao>

      <footer className="mt-6 border-t border-white/[0.08] pt-5 text-[13px] text-pretty text-[#8B90A3]">
        Dados oficiais do TSE, pela totalização final. O partido é o da
        candidatura: trocas depois da eleição não aparecem. O Votely não é um
        serviço oficial da Justiça Eleitoral.
      </footer>
    </Moldura>
  )
}

function Partido({
  p,
  total,
  maior,
  comUf,
}: {
  p: EleitosPartido
  total: number
  maior: number
  comUf: boolean
}) {
  const n = p.eleitos.length
  return (
    <details className="group border-t border-white/[0.07]">
      <summary className="flex min-h-14 cursor-pointer list-none flex-col gap-2 py-3 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center justify-between gap-3">
          <span className="min-w-0">
            <b className="text-[16px]">{p.partido}</b>
            {p.nome.toUpperCase() !== p.partido && (
              <span className="ml-2 text-[13px] text-[#8B90A3]">{p.nome}</span>
            )}
          </span>
          <span className="flex flex-none items-center gap-2.5">
            <span className="text-[13px] text-[#8B90A3] tabular-nums">
              {pct((100 * n) / total, 1)}
            </span>
            <span className="f-display min-w-9 text-right text-[24px] leading-none font-bold tabular-nums [font-stretch:80%]">
              {num(n)}
            </span>
            <ChevronDownIcon
              aria-hidden
              className="size-5 text-[#8B90A3] transition-transform group-open:rotate-180"
            />
          </span>
        </span>
        <span aria-hidden className="h-1.5 rounded-full bg-white/[0.06]">
          <span
            className="block h-full rounded-full"
            style={{
              width: `${(100 * n) / maior}%`,
              background: `rgb(${AZUL})`,
            }}
          />
        </span>
      </summary>
      <ul className="m-0 grid list-none gap-x-8 p-0 pb-4 sm:grid-cols-2 lg:grid-cols-3">
        {p.eleitos.map(([uf, sq, nome, votos]) => (
          <li
            key={sq}
            className="flex items-baseline justify-between gap-3 border-t border-white/[0.05] py-2 text-[14px]"
          >
            <span className="min-w-0 break-words">
              {comUf && (
                <span className="f-mono mr-2 text-[12px] text-[#8B90A3]">
                  {uf}
                </span>
              )}
              {nome}
            </span>
            <span className="flex-none text-[13px] text-[#8B90A3] tabular-nums">
              {num(votos)} votos
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
