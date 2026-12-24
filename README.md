<div align="center">

<img src="public/favicon.svg" width="72" height="72" alt="" />

# Votely

**O arquivo dos resultados das Eleições 2026.**

Os dois turnos, com dados oficiais do TSE, e uma análise dos votos em cada cidade e seção do país.

</div>

---

O Votely nasceu como a colinha digital de 2026 (disponível no histórico do git até a versão 1.2.0). Depois da eleição, virou o arquivo dos resultados.

| Página | O que mostra |
|---|---|
| `/` | Resultado de presidente nos dois turnos e atalhos |
| `/analise` | 1º × 2º turno em cada cidade e seção, conferência dos boletins de urna e comparação por modelo de urna |
| `/live` e `/live/1-turno` | Painel de presidente |
| `/live/classico` e `/live/1-turno/classico` | Os demais cargos |
| `/live/map` | Mapa por cidade |
| `/live/secoes` | Seções com 100% ou quase para um candidato e outros extremos |

## Análise dos votos

```bash
bun run secoes --turno 1   # boletins de urna → public/data/secoes-t1.json
bun run secoes --turno 2
bun run turnos             # votação por seção → public/data/turnos.json
```

As contas ficam em `src/lib/analise.ts` e são iguais para os dois candidatos:

- **Previsto:** regressão, ponderada por votos válidos, do % no 2º turno pela votação do 1º em todas as cidades.
- **Troca mínima:** ganho do candidato além dos votos dos demais candidatos, da queda de brancos e nulos e do aumento de votantes.
- **Conferência:** soma dos boletins de urna menos a votação oficial.

Um resultado fora do previsto não é prova de fraude, e um dentro do previsto não prova que nada aconteceu.

## Começando

Requisitos: [Bun](https://bun.sh), além de `curl` e `unzip` no sistema (usados pelos scripts de dados).

```bash
bun install
bun run dev        # http://localhost:3000
```

Os dados dos candidatos (`public/data`) já vêm prontos. As fotos precisam ser geradas uma vez:

```bash
bun run fotos      # baixa, cruza e converte ~21 mil fotos (~1 min)
```

Build de produção:

```bash
bun run build      # vite build + checagem de tipos
bun run preview
```

Lint e formatação com [Biome](https://biomejs.dev):

```bash
bun run lint       # biome check .
bun run format     # biome check --write . (formata, organiza imports e aplica correções seguras)
```

> Componentes novos do shadcn chegam com aspas duplas. Rode `bun run format` depois de um `shadcn add`.

## Dados: do TSE para o app

Tudo vem do [Portal de Dados Abertos do TSE](https://dadosabertos.tse.jus.br) e é pré-processado em **arquivos estáticos**. O app não tem backend nem banco de dados: carrega só o JSON do estado escolhido e faz a busca no próprio aparelho. Por isso é rápido, funciona com internet ruim e aguenta o pico do dia da eleição servido por qualquer CDN.

```
consulta_cand_2026.zip ──► bun run candidatos ──► public/data/{UF}.json   (27 arquivos, 2,3 MB)
fotos do TSE (28 zips) ──► bun run fotos      ──► public/fotos/{sq}.webp  (20.983 fotos, 160 px)
```

### `bun run candidatos`

Lê o `consulta_cand_2026_BRASIL.csv` de dentro do `consulta_cand_2026.zip` (na raiz do projeto) e gera um JSON por UF com os cargos da urna, incluindo os presidentes.

- Vices e suplentes ficam de fora, porque não são votados separadamente.
- **Candidaturas substituídas:** o TSE mantém o registro antigo e o novo com o mesmo número. O script fica com o mais recente (o `SQ_CANDIDATO` é sequencial) e descarta 117 registros antigos.
- **Situação da candidatura:** em 25/09/2026 o TSE publica a coluna vazia (`#NE`) para todos. O mapeamento para *sub judice* e *indeferida* já está pronto em `scripts/candidatos.ts`; quando a coluna for preenchida, é conferir os valores e rodar de novo.

Para atualizar, baixe o `consulta_cand_2026.zip` mais recente em [Candidatos 2026 no Portal de Dados Abertos do TSE](https://dadosabertos.tse.jus.br), coloque na raiz do projeto e rode `bun run candidatos`.

> O zip **não é versionado**. Além do que o app usa, ele traz CPF, título de eleitor e data de nascimento de todos os candidatos. Os JSONs gerados em `public/data` guardam só número, nome de urna, partido e `SQ_CANDIDATO`.

### `bun run fotos`

Baixa os pacotes `foto_cand2026_{UF}_div.zip` (27 UFs + BR), cruza os arquivos `F{UF}{SQ_CANDIDATO}_div.jpg` com o CSV e salva cada foto em WebP de 160 px em `public/fotos/{sq}.webp`.

- Os zips ficam em `.cache/fotos`, e as fotos já convertidas são puladas. Use `--force` para refazer tudo.
- **CDN do TSE:** o Akamai responde `403` para o `fetch` do Node/Bun e para `curl` simples. Só passa com `curl` em HTTP/1.1 e headers de navegador, e é por isso que o script usa o `curl` do sistema.
- Ao final, o script lista quem ficou sem foto. Esses candidatos aparecem com o avatar de iniciais.

## Votely Live (`/live`)

Resultados da apuração em tempo real, com os arquivos oficiais de divulgação do TSE ([docs/tse](docs/tse/README.md)).

```
navegador ──(TanStack Query, 30 s)──► server functions GET (CDN: s-maxage=30)
                                        │
                                        ▼
                         cache em memória + Upstash Redis (trava)
                                        │  1 busca por arquivo a cada 30 s
                                        ▼
                         resultados.tse.jus.br (EA11 + EA20)
```

- **O navegador nunca fala com o TSE.** As server functions (`src/lib/live/api.ts`) normalizam os arquivos para um formato enxuto (`src/lib/live/tipos.ts`).
- **Dentro das regras do TSE:** até 8 req/s por instância (o limite é 100), `ETag`/304, recuo exponencial, pausa de 11 min se vier 403/429 e nenhuma URL montada sem confirmação no `ele-c.json` (404 repetidos bloqueiam o IP).
- **Se o TSE falhar,** o Live mostra os últimos dados válidos, marcados como desatualizados.
- **Selos** ("Eleito", "Vai ao 2º turno", "Não eleito", "Suplente") **só quando o TSE informa**; nada é calculado.
- **Histórico:** snapshots de presidente e governador no Redis, a cada nova versão.

Configuração central em `src/config/election.ts` (turno e datas). O ambiente do TSE vem da variável `TSE_AMBIENTE` (`simulado`, padrão, ou `oficial`).

```bash
bun test                                  # usa fixtures reais do simulado
bun run live:smoke                        # contra o TSE de verdade (simulado) e o Redis
bun run live:carga --url <preview-url>    # teste de carga contra um deploy de preview
```

## Versionamento

As versões são geradas pelo [release-please](https://github.com/googleapis/release-please) a partir das mensagens de commit, no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/):

| Commit | Exemplo | Versão |
|---|---|---|
| `fix:` | `fix: corrige busca com acento` | patch (1.0.**1**) |
| `feat:` | `feat: adiciona segundo turno` | minor (1.**1**.0) |
| `feat!:` ou `BREAKING CHANGE:` | `feat!: novo formato dos dados` | major (**2**.0.0) |
| `docs:`, `chore:`, `ci:`, `refactor:`… | `docs: atualiza README` | não gera versão sozinho |

A cada push na `main`, o workflow `.github/workflows/release-please.yml` abre (ou atualiza) um PR de release com o `CHANGELOG.md` e a nova versão no `package.json`. Ao fazer merge desse PR, a tag `vX.Y.Z` e a release no GitHub são criadas.

## Deploy

Qualquer hospedagem que rode TanStack Start serve. Duas dicas:

- **Fotos fora do git.** São ~21 mil arquivos (~91 MB). Gere no build (`bun run fotos`) ou suba para um armazenamento de arquivos (R2, S3…). Verifique o limite de arquivos por deploy da sua hospedagem.
- **Cache.** Fotos podem ter cache longo, porque não mudam. Os JSONs devem ter cache curto (horas), porque a situação das candidaturas muda durante a campanha.

---

<div align="center">

**O Votely é independente e apartidário. Não é um aplicativo oficial da Justiça Eleitoral.**<br />
Dados: TSE, Portal de Dados Abertos. 

</div>
