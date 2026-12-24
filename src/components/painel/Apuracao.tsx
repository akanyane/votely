import type { ResultadoCargo } from '@/lib/live/tipos'
import { Cartao, mi, num, Placas, pct } from './partes'

/** 01 · Total de votos, brancos, nulos e abstenção */
export function Apuracao({ r }: { r: ResultadoCargo }) {
  const { validos, brancos, nulos, abstencao } = r.totais
  const comparecimento = validos + brancos.votos + nulos.votos
  const fechamento = new Date(r.totalizadoEm ?? r.geradoEm).toLocaleDateString(
    'pt-BR',
    { timeZone: 'America/Sao_Paulo' },
  )

  const pctValidos = comparecimento ? (validos / comparecimento) * 100 : 0
  const quadros = [
    {
      rotulo: 'Votos válidos',
      pct: pct(pctValidos, 1),
      abs: num(validos),
      largura: pctValidos,
      cor: '#E2E8F0',
    },
    {
      rotulo: 'Abstenção',
      pct: pct(abstencao.pct, 1),
      abs: mi(abstencao.votos),
      largura: abstencao.pct,
      cor: '#94A3B8',
    },
    {
      rotulo: 'Brancos',
      pct: pct(brancos.pct),
      abs: mi(brancos.votos),
      largura: brancos.pct * 10,
      cor: '#CBD5E1',
    },
    {
      rotulo: 'Nulos',
      pct: pct(nulos.pct),
      abs: mi(nulos.votos),
      largura: nulos.pct * 10,
      cor: '#F5B54A',
    },
  ]

  return (
    <Cartao className="flex flex-wrap overflow-hidden">
      <div className="flex min-w-0 flex-[3_1_540px] flex-col gap-[18px] p-[clamp(20px,2.6vw,28px)]">
        <span className="painel-rotulo">01 / TOTAL DE VOTOS</span>
        <Placas valor={comparecimento} />
        <p className="m-0 text-[14px] text-pretty text-[#8B90A3]">
          Resultado final de {num(r.secoes.total)} seções, totalizado pelo TSE
          em {fechamento}.
        </p>
      </div>
      <div className="grid min-w-0 flex-[2_1_340px] grid-cols-2 border-white/[0.07] sm:border-l">
        {quadros.map((q) => (
          <div
            key={q.rotulo}
            className="flex flex-col justify-center gap-2 border-r border-b border-white/[0.06] px-[22px] py-5"
          >
            <span className="text-[11px] tracking-[0.08em] text-[#8B90A3] uppercase">
              {q.rotulo}
            </span>
            <span
              className="f-display text-[28px] leading-none font-bold tabular-nums [font-stretch:68%]"
              style={{ color: q.cor }}
            >
              {q.pct}
            </span>
            <div className="h-[3px] overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full opacity-80"
                style={{
                  width: `${Math.min(q.largura, 100)}%`,
                  background: q.cor,
                }}
              />
            </div>
            <span className="f-mono text-[12px] text-[#8B90A3]">{q.abs}</span>
          </div>
        ))}
      </div>
    </Cartao>
  )
}
