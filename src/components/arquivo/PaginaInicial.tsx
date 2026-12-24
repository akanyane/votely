import { Link } from '@tanstack/react-router'
import { ChevronRightIcon } from 'lucide-react'
import { Moldura } from '@/components/painel/Moldura'
import { AZUL, Cartao, num, pct, VERDE } from '@/components/painel/partes'
import { Selo } from '@/components/votely/Marca'
import { type Turno, turnoAtual } from '@/config/election'
import resultado from '@/config/resultado.json'
import { nomeCurto } from '@/lib/painel/dados'

const { a, b, brasil } = resultado

const ATALHO =
  'flex min-h-11 items-center gap-1 text-[15px] font-semibold text-[#67E8F9] no-underline hover:underline'

/** Página inicial: arquivo dos resultados das Eleições 2026 */
export function PaginaInicial() {
  return (
    <Moldura>
      <header className="flex items-center gap-3.5 pb-3">
        <Selo />
        <div className="flex flex-col gap-0.5">
          <span className="f-display text-[20px] font-bold [font-stretch:80%]">
            Votely
          </span>
          <span className="text-[13px] text-[#8B90A3]">
            Arquivo das Eleições 2026
          </span>
        </div>
      </header>

      <div className="flex flex-col gap-1.5 pb-2">
        <h1 className="f-display m-0 text-[clamp(28px,4.4vw,44px)] leading-[1.1] font-bold tracking-[-0.01em] [font-stretch:80%]">
          Os resultados de 2026, para consultar e conferir
        </h1>
        <p className="m-0 max-w-[720px] text-[16px] text-pretty text-[#B4B8C7]">
          Presidente, governadores, Senado e deputados, com os dados oficiais do
          TSE, e uma análise dos votos em cada cidade e seção do país.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Placar turno={2} />
        <Placar turno={1} />
      </div>

      <Cartao className="flex flex-col gap-3 p-5">
        <span className="painel-rotulo">ELEITOS POR PARTIDO</span>
        <h2 className="painel-titulo m-0">Quantos cada partido elegeu</h2>
        <p className="m-0 max-w-[760px] text-[15px] text-pretty text-[#B4B8C7]">
          Deputados, senadores e governadores, no Brasil e em cada estado, com a
          lista de eleitos.
        </p>
        <div className="flex flex-wrap gap-x-6">
          <Link to="/partidos" className={ATALHO}>
            Ver por partido
            <ChevronRightIcon className="size-[18px]" />
          </Link>
        </div>
      </Cartao>

      <Cartao className="flex flex-col gap-3 p-5">
        <span className="painel-rotulo">ANÁLISE DOS VOTOS</span>
        <h2 className="painel-titulo m-0">Os números fecham?</h2>
        <p className="m-0 max-w-[760px] text-[15px] text-pretty text-[#B4B8C7]">
          O que mudou do 1º para o 2º turno em cada cidade, onde o resultado
          fugiu do esperado e se os boletins de urna batem com o total oficial.
          A mesma régua para os dois candidatos.
        </p>
        <div className="flex flex-wrap gap-x-6">
          <Link to="/analise" className={ATALHO}>
            Comparar os dois turnos
            <ChevronRightIcon className="size-[18px]" />
          </Link>
          <Link to="/live/secoes" className={ATALHO}>
            Seções fora da curva
            <ChevronRightIcon className="size-[18px]" />
          </Link>
        </div>
      </Cartao>

      <footer className="mt-6 border-t border-white/[0.08] pt-5 text-[13px] text-[#8B90A3]">
        Dados oficiais do TSE (Portal de Dados Abertos). O Votely é independente
        e apartidário, e não é um serviço oficial da Justiça Eleitoral.
      </footer>
    </Moldura>
  )
}

function Placar({ turno }: { turno: Turno }) {
  const validos =
    turno === 1 ? brasil.a1 + brasil.b1 + brasil.outros1 : brasil.a2 + brasil.b2
  const lados = [
    { c: a, cor: AZUL, votos: turno === 1 ? a.v1 : a.v2 },
    { c: b, cor: VERDE, votos: turno === 1 ? b.v1 : b.v2 },
  ].sort((x, y) => y.votos - x.votos)

  return (
    <Cartao className="flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-1.5">
        <span className="painel-rotulo">
          PRESIDENTE · {turnoAtual(turno).rotulo.toUpperCase()}
        </span>
        <h2 className="painel-titulo m-0">
          {turno === 2
            ? `${nomeCurto(lados[0].c)} eleito`
            : 'Os dois que foram ao 2º turno'}
        </h2>
      </div>
      {lados.map(({ c, cor, votos }) => {
        const p = (100 * votos) / validos
        return (
          <div key={c.numero} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[16px] font-semibold">
                {nomeCurto(c)}{' '}
                <span className="text-[13px] font-normal text-[#8B90A3]">
                  {c.partido}
                </span>
              </span>
              <span className="f-display text-[24px] leading-none font-bold tabular-nums [font-stretch:80%]">
                {pct(p)}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full"
                style={{ width: `${p}%`, background: `rgb(${cor})` }}
              />
            </div>
            <span className="text-[13px] text-[#8B90A3]">
              {num(votos)} votos
            </span>
          </div>
        )
      })}
      <div className="flex flex-wrap gap-x-6 border-t border-white/[0.08] pt-2">
        <Link to={turno === 2 ? '/live' : '/live/1-turno'} className={ATALHO}>
          Painel
        </Link>
        <Link
          to={turno === 2 ? '/live/classico' : '/live/1-turno/classico'}
          className={ATALHO}
        >
          {turno === 2 ? 'Governadores' : 'Todos os cargos'}
        </Link>
        <Link
          to="/live/map"
          search={turno === 1 ? { turno: 1 } : {}}
          className={ATALHO}
        >
          Mapa por cidade
        </Link>
      </div>
    </Cartao>
  )
}
