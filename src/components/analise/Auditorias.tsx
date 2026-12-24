import type { ReactNode } from 'react'
import { Cabeca, Cartao, num } from '@/components/painel/partes'
import resultado from '@/config/resultado.json'
import { Fonte, TEXTO, Titulo } from './pecas'

const OEA =
  'https://www.oas.org/fpdb/press/2026_MOE_Brasil_Segundo_Turno_Relatorio_Preliminar_POR.pdf'
/** Votos registrados depois das 17h no 2º turno, segundo o TSE */
const APOS_17H = 34_393

/** O que fiscais, pesquisadores e críticos publicaram sobre a eleição */
export function Auditorias() {
  const { a, b } = resultado
  return (
    <Cartao className="flex flex-col gap-5 p-5">
      <Cabeca
        numero="07"
        rotulo="FORA DO VOTELY"
        titulo="O que outros verificaram e contestaram"
      />
      <p className={TEXTO}>
        Resumo do que encontramos publicado até 24 de dezembro de 2026. Só
        entrou o que conseguimos ler na fonte indicada.
      </p>

      <Titulo>Quem verificou</Titulo>
      <Lista>
        <Item titulo="Observadores da OEA">
          Com 88 pessoas no 2º turno, a missão disse que os resultados do TSE
          coincidem com o que coletou em campo e que não tem dúvida sobre a
          integridade dos dados. O texto não informa quantas seções foram
          conferidas. Também criticou a confusão com a prorrogação da votação e
          pediu mais urnas no teste com biometria.{' '}
          <Fonte href={OEA}>Relatório preliminar da OEA</Fonte>
        </Item>
        <Item titulo="Pesquisadores da UFPE">
          Testaram os últimos dígitos das votações e o excesso de percentuais
          redondos, sinais comuns de número inventado, e não acharam indício de
          fraude. Eles mesmos dizem que isso não é prova absoluta. Um terceiro
          teste, da USP, ainda não tinha resultado final na reportagem, de 15 de
          novembro.{' '}
          <Fonte href="https://acritica.net/noticias/testes-estatisticos-nao-apontam-indicios-de-fraude-na-eleicao-entre-lula-e-flavio/">
            A Crítica
          </Fonte>
        </Item>
        <Item titulo="Teste de integridade">
          No dia da eleição, urnas sorteadas recebem votos já anotados em papel,
          e os dois resultados são comparados. No Distrito Federal, a única
          diferença no 2º turno foi atribuída a um erro de digitação.{' '}
          <Fonte href="https://jornaldfnoticias.com.br/eleicoes-2026-urnas-eletronicas-sao-aprovadas-em-teste-de-integridade-realizado-na-cldf-no/">
            DF Notícias
          </Fonte>
        </Item>
        <Item titulo="TCU">
          Não encontramos o relatório final do tribunal sobre 2026.
        </Item>
      </Lista>

      <Titulo>O que foi contestado ou chamou atenção</Titulo>
      <Lista>
        <Item titulo="Votação até as 19h">
          No fim da votação, o ministro Cristiano Zanin, do STF, prorrogou o
          horário por duas horas em todo o país, a pedido da campanha de Lula,
          que apontou falta de ônibus. A campanha de Flávio também tinha pedido
          mais tempo, em São Paulo, Paraná e Santa Catarina. A OEA chamou a
          situação de inédita. Flávio não reconheceu o resultado, disse que
          fiscais do PL foram retirados da sala-cofre e que pediria a anulação.
          A reportagem diz que as acusações não foram comprovadas, e não
          encontramos decisão sobre o pedido. O TSE contou {num(APOS_17H)} votos
          depois das 17h. Mesmo que todos fossem para Lula, a diferença final
          foi de {num(a.v2 - b.v2)}.{' '}
          <Fonte href="https://www.cnnbrasil.com.br/eleicoes/eleicoes-2026-tse-confirma-34-mil-votos-apos-as-17h-no-2o-turno/">
            CNN Brasil
          </Fonte>{' '}
          e{' '}
          <Fonte href="https://www.infomoney.com.br/politica/flavio-nao-reconhece-resultado-da-eleicao-e-diz-que-pedira-anulacao-ao-tse/">
            InfoMoney
          </Fonte>
        </Item>
        <Item titulo="Certificado digital vencido">
          Segundo a reportagem, o TSE admitiu ter usado nas eleições um
          certificado vencido em julho, e disse que isso não afetou os arquivos.
          Um relatório independente ligou a ele 199.884 registros de seção e
          turno. A própria reportagem diz que isso não prova alteração de votos.
          É uma falha de controle que merece explicação.{' '}
          <Fonte href="https://www.aliadosbrasiloficial.com.br/noticia/tse-admite-uso-de-certificado-digital-vencido-nas-eleicoes-de-2026-auditoria-aponta-quase-200-mil-registros">
            Aliados Brasil
          </Fonte>
        </Item>
        <Item titulo="Queda da abstenção">
          Caiu de 21,08% para 19,22%, a maior queda entre turnos desde 1989 e
          cerca de cinco vezes a de 2022. Isso combina com a nossa estimativa de
          que parte de quem faltou voltou a votar. A Bahia teve a maior queda;
          no Amapá, em Roraima e no Acre, a abstenção subiu.{' '}
          <Fonte href="https://www.congressoemfoco.com.br/noticia/128596/abstencao-tem-maior-queda-desde-1989-veja-recuo-por-estado">
            Congresso em Foco
          </Fonte>
        </Item>
      </Lista>
    </Cartao>
  )
}

const Lista = ({ children }: { children: ReactNode }) => (
  <dl className="m-0 grid gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.08]">
    {children}
  </dl>
)

const Item = ({
  titulo,
  children,
}: {
  titulo: string
  children: ReactNode
}) => (
  <div className="grid gap-1 bg-[#0E1019] p-4 md:grid-cols-[220px_1fr] md:gap-4">
    <dt className="text-[15px] font-semibold">{titulo}</dt>
    <dd className="m-0 max-w-[760px] text-[14px] leading-relaxed text-pretty text-[#B4B8C7]">
      {children}
    </dd>
  </div>
)
