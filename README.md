# Copa.gg

Aplicação em desenvolvimento para acompanhar partidas de esports. O backend
sincroniza Counter-Strike e Valorant da PandaScore para um banco SQLite e expõe
uma API local; o frontend React apresenta partidas, detalhes e configurações.
As consultas de dados competitivos usam o banco local, sem chamar a PandaScore a
cada visita. Logos de equipes são baixadas sob demanda e também persistidas.

## Visão geral

- **Partidas:** listas de partidas ao vivo, próximas e finalizadas, com filtro
  por jogo, paginação e atualização periódica enquanto a página está aberta.
- **Detalhes:** placar, equipes, transmissões disponíveis, confrontos diretos e
  retrospecto calculados a partir dos dados já sincronizados.
- **Configurações:** ativação dos jogos no seletor e atualização manual de
  partidas recentes ou do histórico.
- **Prévia visual:** a página inicial demonstra cartões, classificação, chave,
  fase suíça, elencos e fórum com dados fixos. Não representa dados ao vivo;
  perfil, saída e itens de navegação ainda indisponíveis não são funcionalidades
  completas.
- **Tecnologias:** Node.js, Express, Axios, SQLite (`better-sqlite3`), React e
  Vite. Os testes usam o executor nativo do Node e mocks.

## Requisitos e instalação

Use Node.js e npm compatíveis com as dependências do `package-lock.json` (o
projeto foi executado com Node.js 22.20.0). A instalação de `better-sqlite3` pode
exigir ferramentas de compilação nativa se não houver binário para o ambiente.
Na raiz do projeto:

```powershell
npm.cmd install
```

No PowerShell do Windows, `npm.cmd` evita problemas com a política de execução
do script `npm.ps1`. Em outros terminais, `npm` é equivalente.

## Configuração

Crie um arquivo `.env` na raiz do projeto:

```env
PANDASCORE_TOKEN=seu_token_pandascore
PORT=3000
```

Obtenha o token junto à PandaScore e mantenha o `.env` privado; ele está
excluído pelo `.gitignore`. A API e o AutoSync exigem o token. O conteúdo e o
histórico disponíveis dependem do plano da PandaScore.

## Execução

No Windows, execute os scripts na raiz do projeto:

- `iniciarFrontend.bat`: inicia somente o frontend.
- `iniciarAPI.bat`: inicia somente a API, sem sincronização automática.
- `iniciarAutoSync.bat`: inicia somente os agendadores, sem abrir a API.
- `iniciar.bat`: inicia os três em janelas separadas.

Para encerrar cada processo, pressione `Ctrl+C` na janela correspondente. O
endereço do frontend aparece na janela do Vite. Os comandos equivalentes para
iniciar cada parte separadamente são:

```powershell
npm.cmd run frontend:dev
npm.cmd run start:api
npm.cmd run start:autosync
```

Também estão disponíveis `npm.cmd start` (API e agendadores no mesmo processo),
`npm.cmd run dev` (o mesmo com nodemon), `npm.cmd run frontend:build` (build do
frontend) e `npm.cmd run frontend:preview` (prévia do build). Não inicie um
AutoSync separado junto com `start` ou `dev`, pois isso duplicaria as
sincronizações. Execute apenas uma instância da API e uma dos agendadores por
banco. A API e o AutoSync podem funcionar separadamente e compartilham o banco.

Durante o desenvolvimento, o Vite encaminha `/videogames`, `/api/csgo`,
`/api/valorant`, `/api/match-syncs`, `/api/team-logos` e `/api/country-flags` para a porta `PORT` do
backend (3000 por padrão). Essa configuração de proxy é do servidor de
desenvolvimento; uma implantação ou prévia do build precisa de encaminhamento
adequado para a API.

## Modelo do banco de dados

Os dados das competições são armazenados de forma relacional, seguindo a hierarquia
da PandaScore: `videogames -> leagues -> series -> tournaments -> matches -> games`. As equipes e
seus placares ficam nas tabelas `teams`, `match_teams` e `game_teams`.

As partidas armazenam também slug, horários de agendamento, formato, quantidade de
jogos, estado de reagendamento, estatísticas detalhadas, desistência, empate,
vantagem de jogo, versão e título do videogame e vencedor. Os participantes e
resultados ficam em `match_teams`, e as transmissões em `match_streams`.

### Logos de equipes

As respostas para equipes sincronizadas usam URLs locais em `imageUrl` e
`darkModeImageUrl`. Ao exibir uma logo pela primeira vez, o backend baixa a
imagem do CDN da PandaScore e salva seus bytes no SQLite, separadamente por
equipe e variante. Os próximos acessos usam o banco, inclusive após reiniciar.
Logos salvas não são atualizadas automaticamente, mesmo se a URL original mudar.
No cabeçalho da partida, o tema escuro usa a variante `dark` quando disponível;
se ela faltar ou falhar, usa a logo normal.
Se o download falhar, a interface mostra as iniciais e tenta novamente em um
acesso posterior; a falha é registrada no backend. As imagens fixas da prévia
visual não participam desse cache.

O download aceita PNG, JPEG, GIF e WebP, com limite de 2 MiB e tempo máximo de
5 segundos. Outros formatos, incluindo SVG, são rejeitados. O banco cresce
conforme as logos são acessadas; inclua-o nos backups. A rota de imagem é
`GET /api/team-logos/:id/:variant`, com variante `normal` ou `dark`. Ela consulta
o CDN somente quando a imagem ainda não estiver salva.

### Bandeiras de países

No cabeçalho dos detalhes de partidas, as bandeiras usam o país da própria equipe
(`teams.location`), com degradê em direção ao centro. Equipes sem código de país
válido ou sem imagem disponível não exibem bandeira; o país do torneio não é
usado como substituto.

A rota `GET /api/country-flags/:code` baixa o PNG de
`https://flags.restcountries.com/v5/w640/<codigo>.png` no primeiro acesso e
armazena seus bytes na tabela `country_flags`, uma vez por código de país.
Os acessos seguintes usam o banco, inclusive após reiniciar. O download aceita
apenas PNG, tem limite de 2 MiB e tempo máximo de 5 segundos, e não segue
redirecionamentos. Falhas são registradas, não são armazenadas e permitem nova
tentativa em acesso posterior. Inclua o banco nos backups.

## Interface e sincronização manual

O frontend usa a fonte Manrope local para `FontePrimaria` e `FonteSecundaria`.
O arquivo está em `src/frontend/fonts/` e sua licença SIL Open Font License em
`src/frontend/public/OFL-Manrope.txt`. `FonteTerciaria` usa a Segoe UI instalada
no sistema, com Arial como alternativa quando ela não estiver disponível.

O seletor no topo oferece os jogos ativos e filtra as listas de partidas,
incluindo a opção de selecionar todos. A página inicial usa exemplos fixos de
Counter-Strike; a página de partidas consulta Counter-Strike e Valorant no
backend. Outros jogos podem aparecer no catálogo, mas ainda não têm integração
de partidas.

O ícone de configurações no topo abre o painel de jogos (`#configuracoes`).
Nele é possível ativar e desativar jogos; o seletor do topo é atualizado após
cada alteração. Por enquanto, o painel e a API não possuem controle de acesso
por administrador: não exponha o serviço publicamente sem protegê-los.

Na seção **Atualização de partidas**, o botão **Atualizar últimas 12 horas**
consulta partidas passadas, ao vivo e próximas dos jogos ativos com integração,
guardando as que tenham `begin_at` entre 12 horas antes e o início da execução,
inclusive os limites. Partidas sem `begin_at` não entram nessa janela. O processo
começa pela primeira página, não altera os checkpoints do histórico e registra
seu resultado no mesmo log. Os dados dependem da cobertura disponível na
PandaScore e a paginação pode mudar durante a consulta.

O botão **Atualizar partidas passadas** exige confirmação e inicia uma importação
em segundo plano dos jogos ativos com integração (Counter-Strike e Valorant).
O log persistente mostra status, páginas e partidas processadas por jogo; jogos
ativos sem integração são identificados. A importação não consulta partidas
futuras ou ao vivo nem endpoints de catálogo. Cada página recebida é validada e
salva diretamente no SQLite, incluindo os dados relacionados presentes na própria
resposta. Se houver erro, as páginas anteriores permanecem salvas e o log informa
o resultado parcial. Após uma interrupção, um novo clique retoma cada jogo
incompleto a partir de até três páginas anteriores à última salva (por exemplo,
página 35 retoma na 32). Jogos concluídos começam novamente na página 1.
Os dados são salvos por upsert para evitar duplicação.

A importação consulta somente `/csgo/matches/past` e `/valorant/matches/past`,
com até 100 partidas por requisição e paginação até o fim disponibilizado pela
PandaScore. Ela pode consumir muitas requisições e compartilhar o limite da conta
com os agendadores; o histórico acessível depende da cobertura e do plano da API.
A importação manual aguarda pelo menos quatro segundos após o término de cada
requisição antes da próxima, inclusive ao mudar de jogo. Os agendadores e outros
clientes não compartilham esse intervalo e também consomem a cota da conta.
Em caso de HTTP 429 não são consultados os demais jogos e o resultado fica
registrado como parcial ou falha; tente novamente mais tarde.
Não há controle automático da cota. A sobreposição reduz, mas não elimina,
o risco de lacunas enquanto a API muda durante a paginação.

## Classificação no frontend

O componente `Standings` recebe um objeto com `standings` e, opcionalmente,
`columns`. A equipe é sempre a primeira coluna; as demais aparecem na ordem
definida em `columns`. Cada coluna usa uma `key` única para ler o campo
correspondente da linha, `label` para o cabeçalho, `title` opcional para
descrever a abreviação e `bold: true` opcional para destacar os valores:

```jsx
const classificacao = {
  columns: [
    { key: "played", label: "J", title: "Jogos disputados" },
    { key: "wins", label: "V", title: "Vitórias", bold: true },
  ],
  standings: [
    { team: { id: "fur", name: "FURIA", abbreviation: "FUR" }, played: 2, wins: 2 },
  ],
};

<Standings {...classificacao} />
```

Os valores das colunas devem ser números ou textos; valores ausentes ou nulos
aparecem como `—`. Sem `columns`, a tabela mantém as colunas V e D. O exemplo
da interface usa dados locais e não consulta a API.

## Atualização automática

A página de partidas consulta os dados locais de Counter-Strike e Valorant
selecionados no filtro. Cada grupo tem paginação própria de 10 partidas, ordenadas
por data independentemente do jogo. Partidas em andamento, próximas e finalizadas são atualizadas,
respectivamente, a cada 30 segundos, 5 minutos e 1 hora enquanto a página está aberta.
O histórico exibido inclui as partidas antigas já importadas no banco.

A API consulta os dados salvos no SQLite e permite atualizações manuais mesmo
sem o AutoSync. A API e o AutoSync exigem o token PandaScore. O AutoSync pode
rodar sem a API; ambos compartilham o mesmo banco.

O AutoSync sincroniza Counter-Strike e Valorant:

- Partidas em andamento a cada 30 segundos.
- Próximas partidas a cada 5 minutos.
- Partidas passadas dos últimos 30 dias a cada hora.
- Videogames, ligas, séries e próximos torneios a cada 24 horas. O catálogo de
  videogames é sincronizado pelo endpoint público `/videogames` da PandaScore.

Após cada consulta ao vivo bem-sucedida, o AutoSync consulta em lotes no endpoint
de partidas passadas os IDs que desapareceram da lista, para confirmar seu novo
status e placar. Uma partida não é marcada como finalizada apenas por desaparecer:
se ainda não aparecer entre as passadas ou ocorrer falha, a confirmação é
tentada novamente no próximo ciclo. Essas consultas adicionais também consomem
a cota PandaScore e dependem da disponibilidade dos dados no plano contratado.

Os dados de Counter-Strike e Valorant ficam no banco compartilhado
`data/pandascore.sqlite`, com consultas separadas por jogo. Dados de um antigo
`data/valorant.sqlite`, se presente, são importados uma vez. Ativar ou desativar
um jogo não altera o agendamento automático.
A lógica comum de rotas e serviços fica em `src/backend/routes/shared/` e
`src/backend/services/shared/`. Em `services/csgo/` e `services/valorant/`,
cada jogo organiza sua configuração, conexão, placares, sincronização e
agendamento em arquivos equivalentes. Counter-Strike mantém os placares em
memória e atualiza o cache quando outro processo altera o banco; Valorant os lê
diretamente do banco compartilhado.
O diretório `data/` é ignorado pelo Git. Falhas de sincronização são registradas.
Se uma sincronização automática de partidas ou de um catálogo falhar, os dados
anteriores desse conjunto são preservados; na importação manual, cada página
concluída permanece salva mesmo se a página seguinte falhar.

Execute apenas uma instância da API e uma dos agendadores por banco. Ao iniciar,
a API marca importações manuais anteriormente em andamento como interrompidas.
Enquanto uma importação manual estiver ativa para um jogo, a sincronização
automática de partidas passadas desse jogo é adiada.

## API de atualização manual

- `POST /api/match-syncs` inicia uma importação de histórico; com JSON
  `{"kind":"recent"}`, atualiza a janela de 12 horas. Retorna `202` e seu `id`;
  retorna `409` se já houver execução em andamento ou `400` se nenhum jogo
  ativo tiver integração.
- `GET /api/match-syncs?page=1&per_page=10` retorna `data`, paginação e `active`,
  incluindo o tipo `kind` (`history` ou `recent`),
  incluindo por jogo status, contagens de páginas e partidas processadas,
  `startPage`, `lastPage` (a última página salva nesta execução) e eventual erro.
  Os números de página são nulos quando ainda não disponíveis, inclusive em
  registros anteriores à introdução do checkpoint.
  O histórico contém apenas execuções manuais.

Essas rotas não têm autenticação ou autorização nesta etapa; mantenha o backend
protegido de acesso não confiável.

## Rota de placares ao vivo

```text
GET /api/csgo/live-scores
```

A rota equivalente para Valorant é `GET /api/valorant/live-scores`.

A resposta contém as partidas em andamento, o placar atual de cada equipe, o horário
da última atualização bem-sucedida e a propriedade `isStale`, que indica se os dados
estão desatualizados. Essa rota lê o cache local e não consulta a PandaScore.

O agendador solicita até 100 partidas por página. Uma página de partidas em andamento
a cada 30 segundos equivale a aproximadamente 120 chamadas à PandaScore por hora
por jogo, ou 240 chamadas por hora para os dois jogos.
As páginas de próximas e partidas passadas, além da paginação dos catálogos, aumentam
esse total. Monitore os logs de requisições e mantenha margem para novas tentativas
dentro do limite por hora do plano Free.

## Rotas locais dos catálogos

Todas as rotas abaixo consultam somente o SQLite. Elas não acessam os endpoints
restritos de detalhes de partidas ou de jogos da PandaScore. Um detalhe ou jogo só
estará disponível se tiver vindo em uma resposta já sincronizada de um endpoint
disponível no plano Free. Os times listados e consultados localmente são os que
apareceram nas partidas sincronizadas.

As rotas de catálogo de Valorant usam os mesmos caminhos e parâmetros da tabela
abaixo, substituindo `/api/csgo` por `/api/valorant`, e filtram os dados de
Valorant no banco compartilhado.

`GET /videogames` retorna um array JSON com todas as linhas da tabela
`videogames`, incluindo jogos ativos e inativos. O campo `isActive` é retornado
como booleano (`true` ou `false`).

`PUT /videogames/:id` atualiza somente `isActive` de um videogame, identificado
pelo ID local ou slug. Envie um corpo JSON contendo apenas um booleano:

```http
PUT /videogames/cs-go
Content-Type: application/json

{"isActive": true}
```

A resposta `200` retorna o videogame atualizado, com `isActive` como booleano.
Identificadores ou corpos inválidos retornam `400`; um videogame não encontrado
retorna `404`. Essa rota altera o banco local e não possui autenticação; não
exponha o serviço publicamente sem proteger o acesso à escrita.

| Rota | Descrição |
| --- | --- |
| `GET /api/csgo/teams[?page=1&per_page=50&search=...]` | Lista os times sincronizados |
| `GET /api/csgo/teams/:id` | Consulta um time local por ID ou slug |
| `GET /api/csgo/leagues[?page=1&per_page=50&search=...]` | Lista as ligas sincronizadas |
| `GET /api/csgo/leagues/:id` | Consulta uma liga |
| `GET /api/csgo/leagues/:id/series` | Lista as séries de uma liga |
| `GET /api/csgo/leagues/:id/matches` | Lista partidas associadas a uma liga |
| `GET /api/csgo/series[?page=1&per_page=50&search=...]` | Lista as séries sincronizadas |
| `GET /api/csgo/series/:id` | Consulta uma série |
| `GET /api/csgo/series/:id/tournaments` | Lista os torneios de uma série |
| `GET /api/csgo/series/:id/matches` | Lista partidas associadas a uma série |
| `GET /api/csgo/tournaments` | Lista os torneios sincronizados |
| `GET /api/csgo/tournaments/upcoming` | Lista os próximos torneios |
| `GET /api/csgo/tournaments/:id` | Consulta um torneio |
| `GET /api/csgo/tournaments/:id/matches` | Lista partidas associadas a um torneio |
| `GET /api/csgo/matches?state=upcoming\|running\|past` | Lista partidas, opcionalmente por estado |
| `GET /api/csgo/matches/upcoming\|running\|past` | Lista partidas por estado |
| `GET /api/csgo/matches/:id` | Consulta uma partida sincronizada localmente por ID ou slug |
| `GET /api/csgo/matches/:id/head-to-head` | Lista confrontos anteriores completos entre os times disponíveis no catálogo local |
| `GET /api/csgo/matches/:id/retrospective` | Lista até dez partidas anteriores completas de cada time no catálogo local |
| `GET /api/csgo/matches/:id/games` | Lista os jogos/mapas incluídos nos dados da partida |
| `GET /api/csgo/games/:id` | Consulta um jogo/mapa sincronizado localmente |
| `GET /api/csgo/live-scores` | Consulta os placares em andamento armazenados no cache |

As rotas de coleção aceitam `page` (ou `page[number]`) e `per_page` (ou
`page[size]`), com no máximo 100 itens por página. As listas de times, ligas,
séries e torneios também aceitam `search`; para times, a pesquisa considera nome,
slug e sigla. As respostas das listas incluem `data` e `pagination`. As partidas
passadas incluem todo o histórico disponível no banco local.
O histórico head-to-head consulta todas as partidas disponíveis no catálogo local,
até o início da partida selecionada ou o momento atual, o que ocorrer primeiro.
O retrospecto usa o mesmo limite temporal e inclui apenas partidas com dois times
e placares disponíveis, inclusive empates.

Rotas de séries, torneios, partidas, jogos/mapas e placares ao vivo aceitam
intervalos inclusivos para os campos de data-hora disponíveis em cada entidade.
Use timestamps ISO 8601 com fuso horário e informe os limites inicial e final:

```text
GET /api/csgo/matches?range[begin_at]=2026-11-27T00:00:00Z,2026-11-30T23:59:59Z
```

Também é possível ordenar por um campo de data-hora com `sort=campo` (crescente)
ou `sort=-campo` (decrescente). Por exemplo, `sort=-begin_at` mostra primeiro as
partidas mais recentes. Séries e torneios aceitam `begin_at` e `end_at`; partidas
aceitam `begin_at`, `expected_begin_at` e `end_at`; jogos/mapas aceitam `begin_at`
e `end_at`. Esses parâmetros podem ser combinados com paginação e filtros de estado.
Para ordenar partidas pela data de início disponível, use `sort=effective_begin_at`
(ou `sort=-effective_begin_at`): usa `begin_at`, ou `expected_begin_at` quando
ausente, e deixa partidas sem data ao final.

## Registros de erros

Erros HTTP, de rede, timeout e respostas inválidas da PandaScore são armazenados na
tabela SQLite `api_error_logs` do banco correspondente ao jogo. Os registros incluem endpoint, página, categoria,
status HTTP, código de erro seguro e mensagem sanitizada. Tokens, cabeçalhos de
requisição e corpos de resposta não são armazenados. Os registros com mais de 30 dias
são removidos na inicialização e quando um novo erro é registrado. Se o SQLite não
conseguir salvar um erro, a falha é informada no log do servidor e o erro original da
sincronização é preservado.

## Registros de requisições

Todas as requisições enviadas pelo cliente Axios compartilhado da PandaScore são
registradas na tabela SQLite `api_request_logs`, incluindo as que tiveram sucesso e
as que falharam. Os registros contêm horários, método, endpoint, página, status HTTP,
duração, resultado e um código de erro seguro. Credenciais, cabeçalhos e corpos de
requisição ou resposta não são armazenados. Os registros com mais de 30 dias são
removidos na inicialização e durante o registro das requisições.

## Testes

Por padrão, os testes usam dados locais e mocks; não fazem chamadas à PandaScore.

```powershell
npm.cmd test
```

Para executar também um teste de integração com a API real, defina
`PANDASCORE_USE_REAL_API=true` no `.env` e execute `npm.cmd test` novamente. O teste
precisa de `PANDASCORE_TOKEN` e faz uma única requisição autenticada e somente de
leitura, solicitando no máximo uma partida de Counter-Strike em andamento. Essa
requisição consome uma chamada da API. Remova a opção ou defina-a como `false` para
desativar o teste real.

## Guia dos arquivos

Este índice descreve os arquivos de código em `src`, os testes em `test` e os
scripts Windows da raiz. As descrições seguem os comentários dos arquivos e,
onde não há descrição, resumem a responsabilidade identificada no código.
Arquivos gerados em `dist` e recursos binários não são código-fonte.

### Entradas e scripts

| Arquivo | Responsabilidade |
| --- | --- |
| `iniciar.bat` | Abre API, AutoSync e frontend em janelas separadas. |
| `iniciarAPI.bat` | Inicia somente a API, sem agendadores. |
| `iniciarAutoSync.bat` | Inicia somente os agendadores. |
| `iniciarFrontend.bat` | Inicia o servidor de desenvolvimento do frontend. |
| `src/app.js` | Monta a aplicação Express e registra as rotas locais. |
| `src/server.js` | Inicia a API, opcionalmente com os agendadores, e gerencia o encerramento. |
| `src/autoSync.js` | Executa os agendadores independentemente da API. |

### Backend: banco e PandaScore

| Arquivo | Responsabilidade |
| --- | --- |
| `src/backend/db/database.js` | Cria e migra o esquema SQLite e gerencia a conexão compartilhada. |
| `src/backend/integrations/pandascore/client.js` | Configura o cliente HTTP autenticado da PandaScore. |
| `src/backend/integrations/pandascore/endpoints.js` | Centraliza os caminhos dos endpoints utilizados. |
| `src/backend/integrations/pandascore/errorLog.js` | Sanitiza, registra e remove erros antigos de integração. |
| `src/backend/integrations/pandascore/requestLog.js` | Registra tentativas HTTP e sua duração, sem guardar credenciais. |

### Backend: rotas

| Arquivo | Responsabilidade |
| --- | --- |
| `src/backend/routes/manualMatchSync.js` | Expõe o início e o histórico das sincronizações manuais. |
| `src/backend/routes/teamLogos.js` | Serve e armazena em cache as logos de equipes. |
| `src/backend/routes/countryFlags.js` | Serve e armazena em cache as bandeiras de países. |
| `src/backend/routes/videogames.js` | Lista jogos e atualiza seu estado ativo. |
| `src/backend/routes/shared/catalog.js` | Implementa as rotas locais compartilhadas de catálogos, partidas e jogos. |
| `src/backend/routes/shared/liveScores.js` | Implementa a resposta e os filtros de placares ao vivo. |
| `src/backend/routes/csgo/csgoCatalog.js` | Configura as rotas de catálogo de Counter-Strike. |
| `src/backend/routes/csgo/csgoLiveScores.js` | Configura a rota de placares ao vivo de Counter-Strike. |
| `src/backend/routes/valorant/valorantCatalog.js` | Configura as rotas de catálogo de Valorant. |
| `src/backend/routes/valorant/valorantLiveScores.js` | Configura a rota de placares ao vivo de Valorant. |

### Backend: serviços compartilhados

| Arquivo | Responsabilidade |
| --- | --- |
| `src/backend/services/shared/catalogQueries.js` | Consulta o catálogo no SQLite e valida filtros, paginação e ordenação. |
| `src/backend/services/shared/catalogSync.js` | Busca e sincroniza catálogos paginados. |
| `src/backend/services/shared/catalogUpserts.js` | Persiste e atualiza entidades relacionadas do catálogo. |
| `src/backend/services/shared/gameClient.js` | Adapta as respostas da PandaScore para o jogo configurado. |
| `src/backend/services/shared/manualMatchSync.js` | Coordena importações manuais, limites, checkpoints e registro de execuções. |
| `src/backend/services/shared/matchSync.js` | Sincroniza partidas, pagina respostas e reconcilia partidas que saíram do feed ao vivo. |
| `src/backend/services/shared/scoreMapper.js` | Converte partidas e entidades da PandaScore para o modelo interno. |
| `src/backend/services/shared/scoreScheduler.js` | Agenda as sincronizações e controla sua execução e encerramento. |
| `src/backend/services/shared/scoreSnapshot.js` | Lê e monta snapshots de placares a partir do banco. |

### Backend: serviços por jogo

| Arquivo | Responsabilidade |
| --- | --- |
| `src/backend/services/csgo/csgoConfig.js` | Define a identidade e os parâmetros de Counter-Strike. |
| `src/backend/services/csgo/csgoDatabase.js` | Fornece o acesso ao banco de Counter-Strike. |
| `src/backend/services/csgo/csgoScheduler.js` | Configura o agendador de Counter-Strike. |
| `src/backend/services/csgo/csgoScoreCache.js` | Mantém e atualiza o cache de placares de Counter-Strike. |
| `src/backend/services/csgo/csgoSync.js` | Configura a sincronização de partidas e catálogos de Counter-Strike. |
| `src/backend/services/valorant/valorantConfig.js` | Define a identidade e os parâmetros de Valorant. |
| `src/backend/services/valorant/valorantDatabase.js` | Acessa o banco compartilhado e importa o banco legado de Valorant. |
| `src/backend/services/valorant/valorantScheduler.js` | Configura o agendador de Valorant. |
| `src/backend/services/valorant/valorantScoreCache.js` | Lê os placares de Valorant do banco. |
| `src/backend/services/valorant/valorantSync.js` | Configura a sincronização de partidas e catálogos de Valorant. |

### Frontend: aplicação e dados

| Arquivo | Responsabilidade |
| --- | --- |
| `src/frontend/index.html` | Define o documento HTML de entrada do Vite. |
| `src/frontend/main.jsx` | Inicializa o React e carrega os estilos. |
| `src/frontend/App.jsx` | Organiza navegação, tema, seleção de jogos e a prévia visual. |
| `src/frontend/styles.css` | Define a identidade visual, temas e estilos responsivos dos componentes. |
| `src/frontend/vite.config.js` | Configura o Vite e o proxy da API local no desenvolvimento. |
| `src/frontend/api/matches.js` | Consulta, valida e adapta partidas, detalhes e históricos da API. |
| `src/frontend/api/videogames.js` | Consulta e atualiza os jogos usando a API local. |
| `src/frontend/data/previewData.js` | Fornece dados fixos usados na demonstração da interface. |
| `src/frontend/pages/MatchesPage.jsx` | Exibe listas paginadas de partidas por estado e jogo selecionado. |
| `src/frontend/pages/MatchPage.jsx` | Carrega e apresenta os detalhes e históricos de uma partida. |
| `src/frontend/pages/SettingsPage.jsx` | Gerencia a ativação dos jogos e apresenta a atualização manual. |

### Frontend: componentes

Os caminhos abaixo são relativos a `src/frontend/components/`.

| Arquivo | Responsabilidade |
| --- | --- |
| `bracket/Bracket.jsx` | Organiza rodadas upper, lower e grande final de uma chave. |
| `bracket/BracketMatch.jsx` | Exibe equipes, placares e vencedor em um confronto da chave. |
| `common/BrandMark.jsx` | Exibe a marca e o link para o início. |
| `common/CountryFlag.jsx` | Valida o código e exibe a bandeira local correspondente. |
| `common/EsportSelector.jsx` | Seleciona os esports exibidos nas listas. |
| `common/HeaderCard.jsx` | Apresenta a identidade, detalhes e links de uma entidade competitiva. |
| `common/Icon.jsx` | Renderiza os ícones vetoriais da interface. |
| `common/Loader.jsx` | Sobrepõe um indicador de carregamento ao conteúdo. |
| `common/PageFooter.jsx` | Renderiza o rodapé compartilhado. |
| `common/SectionHeading.jsx` | Exibe título, descrição e ação opcional de uma seção. |
| `common/ThemeToggle.jsx` | Alterna entre os temas claro e escuro. |
| `common/UserMenu.jsx` | Exibe o menu de perfil demonstrativo e o acesso às configurações. |
| `forum/ForumThread.jsx` | Exibe uma publicação e suas ações locais de interação. |
| `forum/ForumTopic.jsx` | Organiza um tópico e suas respostas encadeadas e recolhíveis. |
| `match/esportNames.js` | Associa identificadores de esports a nomes de exibição. |
| `match/HeadToHead.jsx` | Resume vitórias e exibe os últimos confrontos diretos fornecidos. |
| `match/HorizontalMatchCard.jsx` | Exibe uma partida em linha com status, equipes e placar. |
| `match/HorizontalMatchList.jsx` | Renderiza uma lista de cartões horizontais. |
| `match/MatchCard.jsx` | Exibe um cartão detalhado de partida. |
| `match/MatchColumn.jsx` | Organiza cartões compactos em uma coluna. |
| `match/MatchHeader.jsx` | Apresenta equipes, logos, placar e identificação da partida. |
| `match/MatchRetrospective.jsx` | Exibe até dez resultados anteriores de cada equipe. |
| `match/MatchStreams.jsx` | Permite selecionar e incorporar uma transmissão disponível. |
| `match/SmallMatchCard.jsx` | Exibe um confronto compacto com placar ou data. |
| `settings/PastMatchSync.jsx` | Controla os botões, a confirmação e o histórico das atualizações manuais. |
| `standings/Standings.jsx` | Renderiza a classificação com colunas configuráveis. |
| `standings/SwissStage.jsx` | Combina classificação e rodadas de uma fase suíça. |
| `team/TeamGrid.jsx` | Exibe equipes e seus jogadores em uma grade. |
| `team/TeamLogo.jsx` | Exibe a logo ou o conteúdo alternativo em caso de falha. |
| `team/TeamRoster.jsx` | Separa jogadores e comissão técnica em grupos de elenco. |

### Testes

| Arquivo | Cobertura principal |
| --- | --- |
| `test/csgoCatalog.test.js` | Migrações, sincronização de catálogo, consultas locais e histórico de confrontos. |
| `test/csgoLiveScores.test.js` | Mapeamento, placares, paginação, reconciliação ao vivo e registros de erro. |
| `test/esportSelector.test.js` | Seletor de jogos e cliente de videogames. |
| `test/gameDatabase.test.js` | Arquivo vazio, sem testes implementados. |
| `test/gameRoutes.test.js` | Arquivo vazio, sem testes implementados. |
| `test/manualMatchSync.test.js` | Atualizações manuais, janela recente, checkpoints, erros, concorrência e intervalo de requisições. |
| `test/matchesPage.test.js` | Listas, detalhes, históricos, transmissões e componentes de partidas. |
| `test/pandascoreApi.test.js` | Teste opcional de leitura da API real da PandaScore. |
| `test/pandascoreRequestLog.test.js` | Registro sanitizado de chamadas HTTP bem-sucedidas e falhas. |
| `test/serverMode.test.js` | Modos API e AutoSync, inicialização concorrente e banco compartilhado. |
| `test/sharedBackend.test.js` | Mapeador, cliente e agendador compartilhados. |
| `test/swissStage.test.js` | Renderização de fase suíça e classificação configurável. |
| `test/teamLogos.test.js` | Persistência, concorrência, validação e falhas do cache de logos. |
| `test/countryFlags.test.js` | Persistência, concorrência, validação e falhas do cache de bandeiras. |
| `test/teamRoster.test.js` | Renderização de elenco, comissão e bandeiras. |
| `test/userMenu.test.js` | Menu de usuário, acessibilidade e alternância de tema. |
| `test/valorant.test.js` | Sincronização, rotas, isolamento por jogo e migração legada de Valorant. |
| `test/videogames.test.js` | Listagem e atualização de jogos, incluindo validações. |
