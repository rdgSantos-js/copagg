# Copa.gg

Estágio de desenvolvimento: API local de Counter-Strike e Valorant. O serviço sincroniza os dados da
PandaScore com o SQLite e atende às rotas locais sem fazer uma chamada à API externa
a cada solicitação do usuário.

## Modelo do banco de dados

Os dados das competições são armazenados de forma relacional, seguindo a hierarquia
da PandaScore: `videogames -> leagues -> series -> tournaments -> matches -> games`. As equipes e
seus placares ficam nas tabelas `teams`, `match_teams` e `game_teams`.

As partidas armazenam também slug, horários de agendamento, formato, quantidade de
jogos, estado de reagendamento, estatísticas detalhadas, desistência, empate,
vantagem de jogo, versão e título do videogame e vencedor. Os participantes e
resultados ficam em `match_teams`, e as transmissões em `match_streams`.

## Configuração

Crie um arquivo `.env` na raiz do projeto:

```env
PANDASCORE_TOKEN=seu_token_pandascore
PORT=3000
```

Mantenha o `.env` privado; ele está excluído pelo `.gitignore`.

O frontend usa a fonte Manrope local para `FontePrimaria` e `FonteSecundaria`.
O arquivo está em `src/frontend/fonts/` e sua licença SIL Open Font License em
`src/frontend/public/OFL-Manrope.txt`. `FonteTerciaria` usa a Segoe UI instalada
no sistema, com Arial como alternativa quando ela não estiver disponível.

O seletor no topo filtra as listas de partidas da prévia por esport, incluindo
a opção de acompanhar todos. No momento, apenas Counter-Strike 2 possui dados;
os demais componentes da página inicial são exemplos fixos do sistema visual.

O ícone de configurações no topo abre o painel de jogos (`#configuracoes`).
Nele é possível ativar e desativar jogos; o seletor do topo é atualizado após
cada alteração. Por enquanto, o painel e a API não possuem controle de acesso
por administrador: não exponha o serviço publicamente sem protegê-los.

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

## Execução

No Windows, execute `iniciar.bat` na raiz do projeto para iniciar o backend e o
frontend em janelas separadas. Para encerrá-los, pressione `Ctrl+C` em cada janela.
O endereço do frontend aparece na janela correspondente.
Durante o desenvolvimento, o Vite encaminha `/videogames`, `/api/csgo` e
`/api/valorant` para o backend usando a porta `PORT` (3000 por padrão).

A página de partidas consulta os dados locais de Counter-Strike e Valorant
selecionados no filtro. Cada grupo tem paginação própria de 10 partidas, ordenadas
por data independentemente do jogo. Partidas em andamento, próximas e finalizadas são atualizadas,
respectivamente, a cada 30 segundos, 5 minutos e 1 hora enquanto a página está aberta.
As partidas finalizadas seguem o limite de 30 dias da API.

Para iniciar somente o backend:

```bash
npm run dev
```

O servidor carrega o cache de placares de Counter-Strike do SQLite e, em seguida,
sincroniza Counter-Strike e Valorant:

- Partidas em andamento a cada 30 segundos.
- Próximas partidas a cada 5 minutos.
- Partidas passadas dos últimos 30 dias a cada hora.
- Videogames, ligas, séries e próximos torneios a cada 24 horas. O catálogo de
  videogames é sincronizado pelo endpoint público `/videogames` da PandaScore.

Os dados de Counter-Strike ficam em `data/pandascore.sqlite` e os de Valorant
em `data/valorant.sqlite`, para que cada sincronização mantenha suas partidas
isoladas. O catálogo de videogames e a configuração de disponibilidade continuam
no banco principal; ativar ou desativar um jogo não altera o agendamento.
A lógica comum de rotas e serviços fica em `src/backend/routes/shared/` e
`src/backend/services/shared/`. Em `services/csgo/` e `services/valorant/`,
cada jogo organiza sua configuração, conexão, placares, sincronização e
agendamento em arquivos equivalentes. Counter-Strike mantém os placares em
memória; Valorant os lê diretamente do seu banco local.
O diretório `data/` é ignorado pelo Git. Falhas de sincronização são registradas.
Se uma sincronização de partidas ou de um catálogo falhar, os dados anteriores
desse conjunto são preservados; outros catálogos já concluídos permanecem atualizados.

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
abaixo, substituindo `/api/csgo` por `/api/valorant`, e consultam exclusivamente
o banco de Valorant.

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
| `GET /api/csgo/matches/:id/games` | Lista os jogos/mapas incluídos nos dados da partida |
| `GET /api/csgo/games/:id` | Consulta um jogo/mapa sincronizado localmente |
| `GET /api/csgo/live-scores` | Consulta os placares em andamento armazenados no cache |

As rotas de coleção aceitam `page` (ou `page[number]`) e `per_page` (ou
`page[size]`), com no máximo 100 itens por página. As listas de times, ligas,
séries e torneios também aceitam `search`; para times, a pesquisa considera nome,
slug e sigla. As respostas das listas incluem `data` e `pagination`. As partidas
passadas ficam limitadas aos últimos 30 dias.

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

```bash
npm test
```

Para executar também um teste de integração com a API real, defina
`PANDASCORE_USE_REAL_API=true` no `.env` e execute `npm test` novamente. O teste
precisa de `PANDASCORE_TOKEN` e faz uma única requisição autenticada e somente de
leitura, solicitando no máximo uma partida de Counter-Strike em andamento. Essa
requisição consome uma chamada da API. Remova a opção ou defina-a como `false` para
desativar o teste real.
