import { useQuery } from '@tanstack/react-query'
import { useId, useMemo, useState } from 'react'
import { malhaQuery, votosMunicipiosQuery } from '@/lib/live/consultas'
import { corPartido } from '@/lib/live/coresPartidos'
import { fmtPct, fmtVotos, ordinal } from '@/lib/live/formato'
import type { CargoLive } from '@/lib/live/tipos'
import { useTurno } from '@/lib/live/turno'
import { nomeUf, type UF } from '@/lib/votely'
import { Cartao } from './partes'

type Props = {
  uf: UF
  cargo: CargoLive
  /** "presidente", "governador"… para os textos */
  nomeCargo: string
}

/** Use com key={uf}: a cidade escolhida volta para a capital ao trocar de UF */
export function MapaMunicipios({ uf, cargo, nomeCargo }: Props) {
  const turno = useTurno()
  const malha = useQuery(malhaQuery(uf))
  const idBusca = useId()

  const municipios = malha.data?.municipios ?? []
  const capital = municipios.find((m) => m[2] === 1)?.[0] ?? null
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const sel = escolhida ?? capital
  const [busca, setBusca] = useState('')

  const cidade = useQuery(votosMunicipiosQuery(cargo, uf, turno))

  // Mais votado de cada cidade, contado por partido
  const vencedores = useMemo(() => {
    const m = new Map<string, { cidades: number; nomes: Set<string> }>()
    for (const [[sq]] of Object.values(cidade.data?.cidades ?? {}).filter(
      (v) => v.length > 0,
    )) {
      const [nome, partido] = cidade.data?.candidatos[sq] ?? ['', '']
      const v = m.get(partido) ?? { cidades: 0, nomes: new Set() }
      v.cidades++
      v.nomes.add(nome)
      m.set(partido, v)
    }
    return [...m]
      .map(([partido, v], i) => ({
        partido,
        ...v,
        cor: corPartido(partido, i),
      }))
      .sort((x, y) => y.cidades - x.cidades)
  }, [cidade.data])

  // 645 caminhos em SP: só redesenha quando os dados mudam, não a seleção
  const desenho = useMemo(() => {
    const cores = new Map(vencedores.map((v) => [v.partido, v.cor]))
    return municipios.map(([cd, nome, , d]) => {
      if (!d) return null
      const sq = cidade.data?.cidades[cd]?.[0]?.[0]
      const [venc, partido] = (sq && cidade.data?.candidatos[sq]) || []
      return (
        // biome-ignore lint/a11y/noStaticElementInteractions: no teclado, a cidade é escolhida pela busca abaixo (645 contornos seriam 645 paradas de Tab)
        <path
          key={cd}
          d={d}
          fill={(partido && cores.get(partido)) || 'var(--track)'}
          onClick={() => setEscolhida(cd)}
          className="cursor-pointer stroke-card hover:opacity-80"
          strokeWidth={0.6}
          vectorEffect="non-scaling-stroke"
        >
          <title>{venc ? `${nome}: ${venc} (${partido})` : nome}</title>
        </path>
      )
    })
  }, [municipios, cidade.data, vencedores])

  if (!malha.data || !cidade.data) return null

  const nomes = new Map(municipios.map((m) => [m[0], m[1]]))
  const contornoSel = municipios.find((m) => m[0] === sel)?.[3]
  const escolherPorNome = (texto: string) => {
    setBusca(texto)
    const alvo = texto.trim().toLocaleUpperCase('pt-BR')
    const m = municipios.find((x) => x[1] === alvo)
    if (m) {
      setEscolhida(m[0])
      setBusca('')
    }
  }

  const votos = sel ? cidade.data?.cidades[sel] : undefined
  const nomeSel = sel ? titulo(nomes.get(sel) ?? '') : ''

  return (
    <Cartao className="flex flex-col gap-3.5">
      <div>
        <h3 className="text-[21px] font-extrabold">
          Mais votado em cada cidade · {nomeUf(uf)}
        </h3>
        <p className="mt-0.5 text-[16px] text-muted-foreground">
          A cor é a do partido do mais votado em cada cidade. Toque numa cidade
          ou busque pelo nome.
        </p>
      </div>

      <svg
        viewBox={`0 0 ${malha.data.largura} ${malha.data.altura}`}
        className="max-h-[440px] w-full"
        role="img"
        aria-label={`Mapa de ${nomeUf(uf)} com o partido do mais votado em cada cidade`}
      >
        {desenho}
        {contornoSel && (
          <path
            d={contornoSel}
            fill="none"
            className="pointer-events-none stroke-foreground"
            strokeWidth={2.5}
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>

      <div
        className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-[14px]"
        aria-hidden
      >
        {vencedores.map((v) => (
          <span key={v.partido} className="flex items-center gap-1.5">
            <span
              className="size-3.5 rounded-sm border border-border"
              style={{ background: v.cor }}
            />
            {v.nomes.size === 1
              ? `${[...v.nomes][0]} (${v.partido})`
              : v.partido}{' '}
            · {v.cidades}
          </span>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={idBusca} className="text-[16px] font-bold">
          Buscar cidade
        </label>
        <input
          id={idBusca}
          list={`${idBusca}-lista`}
          value={busca}
          onChange={(e) => escolherPorNome(e.target.value)}
          placeholder={`Ex.: ${titulo(nomes.get(capital ?? '') ?? '')}`}
          autoComplete="off"
          className="h-12 w-full rounded-lg border-2 border-input bg-field px-3.5 text-[17px] outline-offset-2 focus-visible:ring-4 focus-visible:ring-focus-glow"
        />
        <datalist id={`${idBusca}-lista`}>
          {municipios.map((m) => (
            <option key={m[0]} value={m[1]} />
          ))}
        </datalist>
      </div>

      {sel && (
        <div
          className="flex flex-col gap-2.5 border-t border-border pt-3.5"
          aria-live="polite"
        >
          <div className="text-[18px] font-extrabold">
            {nomeCargo} em {nomeSel}
          </div>
          {!votos && (
            <p className="text-[16px] text-muted-foreground">
              Sem resultado desta cidade.
            </p>
          )}
          {votos
            ?.slice(0, cargo.startsWith('dep') ? 5 : 3)
            .map(([sq, n, pctVotos], i) => {
              const [nome, partido] = cidade.data?.candidatos[sq] ?? ['', '']
              return (
                <div
                  key={sq}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1"
                >
                  <span className="text-[17px] font-bold">
                    {ordinal(i + 1)} {nome}{' '}
                    <span className="font-normal text-muted-foreground">
                      · {partido}
                    </span>
                  </span>
                  <span className="text-[20px] font-bold tracking-[-0.01em] tabular-nums">
                    {fmtPct(pctVotos)}
                  </span>
                  <span className="col-span-full -mt-1 text-[14px] text-muted-foreground">
                    {fmtVotos(n)}
                  </span>
                </div>
              )
            })}
        </div>
      )}
    </Cartao>
  )
}

/** "SÃO JOSÉ DOS CAMPOS" → "São José dos Campos" */
function titulo(nome: string) {
  const minusculas = new Set(['de', 'da', 'do', 'das', 'dos', 'e', "d'"])
  return nome
    .toLocaleLowerCase('pt-BR')
    .split(' ')
    .map((p, i) =>
      i > 0 && minusculas.has(p)
        ? p
        : p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1),
    )
    .join(' ')
}
