<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/readme/header-escuro.svg">
    <img src="docs/brand/readme/header-claro.svg" alt="Atalho" width="660">
  </picture>
</h1>

<p align="center">
  API de encurtamento de URLs com lista de bloqueio de destinos e redirecionamento servido pelo Redis, construída com Fastify 5 e TypeScript.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-20-5FA04E?logo=nodedotjs&logoColor=white" alt="Node.js 20">
  <img src="https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white" alt="Fastify 5">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 16">
  <img src="https://img.shields.io/badge/Redis-7.4-FF4438?logo=redis&logoColor=white" alt="Redis 7.4">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="Licença MIT"></a>
</p>

<p align="center">
  <a href="#início-rápido">Início rápido</a> ·
  <a href="docs/api.md">Referência da API</a> ·
  <a href="docs/short-links.md">Links curtos</a> ·
  <a href="docs/configuration.md">Configuração</a> ·
  <a href="docs/architecture.md">Arquitetura</a> ·
  <a href="CONTRIBUTING.md">Contribuir</a>
</p>

---

## Visão geral

O Atalho cuida de contas e links curtos. Uma pessoa cadastrada encurta um endereço e recebe um código de 7 caracteres; quem acessa `/<código>` é redirecionado para o destino, e cada acesso fica registrado com IP, navegador e horário.

O objetivo é que o link curto não sirva de disfarce para um destino perigoso e que um link popular não pese no banco. O destino é conferido contra uma lista de bloqueio na criação e de novo no redirecionamento, e a busca do destino sai do Redis sempre que o link já está em cache. A lista é local e simples: ela barra esquemas de script, executáveis e domínios cadastrados, mas não consulta uma base de phishing.

## Destaques

- **Destino conferido duas vezes.** Na criação, a lista de bloqueio recusa `javascript:`, `data:`, `vbscript:`, arquivos `.exe` e domínios listados. No redirecionamento, só `http:` e `https:` passam.
- **Redirecionamento pelo cache.** O link fica no Redis por 7 dias depois do primeiro acesso; o Postgres só é lido quando o link não está em cache.
- **Registro de acessos.** Cada clique soma 1 em `hit_count` e grava IP, `User-Agent` e horário em `urls_log`.
- **Código curto aleatório.** 7 caracteres Base62 tirados de `crypto.randomBytes`, cerca de 3,5 trilhões de combinações.
- **Sessão em cookies.** Access e refresh tokens JWT assinados com ES256, em cookies `HttpOnly`, `SameSite=Strict` e `Secure` em produção. O cabeçalho `Authorization` não é aceito.
- **Login com bloqueio.** 5 senhas erradas seguidas bloqueiam o e-mail por 5 minutos, com contadores no Redis.
- **Senhas com Argon2.** Custo de memória, iterações e pepper configuráveis por variável de ambiente.
- **Rate limit por IP.** 100 requisições por minuto, compartilhado entre instâncias pelo Redis.

## Início rápido

Requisitos: Docker com Compose, Git e OpenSSL.

```bash
git clone https://github.com/devrafaelsoares/url-shortener.git
cd url-shortener
cp .env.example .env
bash scripts/generate-keys.sh
docker compose -f docker-compose.dev.yaml up -d --build
```

A primeira subida instala as dependências dentro da imagem. A API está pronta quando o log mostra `Server running`:

```bash
docker logs -f url-shortener-dev
```

A API responde em `http://localhost:8080`, e o Swagger em `http://localhost:8080/docs`.

Cadastre uma conta. Em desenvolvimento, a resposta traz o `id` e o `token` de confirmação:

```bash
curl -s -X POST http://localhost:8080/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Bruno Lima","email":"bruno@exemplo.com","password":"Senha@123"}'
```

Ative a conta com os dois valores da resposta anterior:

```bash
curl -s -X POST http://localhost:8080/confirm-account \
  -H 'Content-Type: application/json' \
  -d '{"id":"<id>","token":"<token>"}'
```

Entre e guarde os cookies de sessão em `cookies.txt`:

```bash
curl -s -c cookies.txt -X POST http://localhost:8080/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"bruno@exemplo.com","password":"Senha@123"}'
```

Encurte um endereço:

```bash
curl -s -b cookies.txt -X POST http://localhost:8080/urls \
  -H 'Content-Type: application/json' \
  -d '{"original_url":"https://github.com/devrafaelsoares/url-shortener"}'
```

A resposta traz o código em `data.url.short_url`. Acesse o link curto e veja o redirecionamento:

```bash
curl -s -o /dev/null -D - http://localhost:8080/<código>
```

Liste os seus links com a contagem de acessos:

```bash
curl -s -b cookies.txt "http://localhost:8080/urls/me?page=1&limit=10"
```

> [!NOTE]
> Em desenvolvimento, nenhum e-mail é enviado: o log da API mostra só o remetente, o destinatário e o assunto. O token de troca de senha não aparece na resposta; leia no banco com `docker exec url-shortener-database-dev psql -U atalho -d atalho -c "select token from verification_tokens where type = 'PASSWORD_RECOVERY'"`.

> [!WARNING]
> O `.env.example` traz senhas e segredos de desenvolvimento (`atalho`, `troque-este-segredo-*`). Troque todos antes de expor a API.

## Como o redirecionamento funciona

```mermaid
sequenceDiagram
    autonumber
    participant C as Cliente
    participant A as API
    participant R as Redis
    participant P as PostgreSQL

    C->>A: GET /Mn0Zhtr
    A->>R: GET url:short:Mn0Zhtr
    alt não está no cache
        A->>P: busca por short_url
        alt não existe
            A-->>C: 404
        else existe
            A->>R: guarda por 7 dias
        end
    end
    A->>P: hit_count + 1 e registro em urls_log
    A-->>C: 301 Location: destino
```

Criação, lista de bloqueio, contagem de acessos e limitações estão em [Links curtos](docs/short-links.md).

## API

| Método | Endpoint | Acesso | Descrição |
|---|---|---|---|
| `POST` | `/register` | Público | Cria a conta desativada e envia o token de confirmação. |
| `POST` | `/confirm-account` | Público | Ativa a conta com o token. |
| `POST` | `/send-confirmation-account` | Autenticado | Reenvia o e-mail de confirmação. |
| `POST` | `/login` | Público | Cria a sessão em cookies. |
| `GET` | `/validate-user` | Cookie `API_AUTH` | Diz se o access token é válido. |
| `POST` | `/revalidate-user` | Público | Troca o refresh token por um novo access token. |
| `POST` | `/send-recover-password` | Público | Envia o token de troca de senha. |
| `POST` | `/confirm-recover-password` | Público | Confere o token de troca de senha. |
| `POST` | `/change-password` | Público | Grava a nova senha com o token. |
| `POST` | `/urls` | Autenticado | Encurta um endereço. |
| `GET` | `/urls/me` | Autenticado | Lista os links da pessoa, paginados. |
| `GET` | `/urls/:id` | Público | Devolve o código curto de um link pelo `id`. |
| `GET` | `/:short_url` | Público | Redireciona para o destino com `301`. |

Corpos, respostas e erros de cada rota estão em [Referência da API](docs/api.md).

## Configuração

A configuração vem de variáveis de ambiente, lidas do `.env` e validadas com Zod na subida. Os ajustes mais comuns:

| Variável | Exemplo | Para que serve |
|---|---|---|
| `APP_DOMAIN` | `http://localhost:8080` | Origem aceita pelo CORS e domínio dos cookies em produção. |
| `FASTIFY_PORT` | `8080` | Porta HTTP. |
| `TOKEN_DURATION` | `30m` | Validade do access token. |
| `REFRESH_TOKEN_DURATION` | `7d` | Validade do refresh token. |
| `TOKEN_ACCOUNT_CONFIRMATION_DURATION` | `15m` | Validade dos tokens enviados por e-mail. |

Todas as variáveis, incluindo Argon2 e os valores fixos no código, estão em [Configuração](docs/configuration.md).

> [!WARNING]
> As chaves ES256 ficam em `keys/` e são geradas localmente por `scripts/generate-keys.sh`. Elas não vão para o Git nem para a imagem de produção: em produção, monte as chaves no container e aponte as variáveis `*_KEY_PATH` para elas.

## Arquitetura

| Diretório | Responsabilidade |
|---|---|
| `src/domain` | Entidades, casos de uso, interfaces e repositórios. |
| `src/infra` | Fastify (rotas, controllers, schemas), Sequelize, Redis, e-mail e providers (Argon2, JWT, Base62, lista de bloqueio). |
| `src/main` | Montagem do servidor: Helmet, CORS, cookies, rate limit, Swagger e handler de erros. |
| `src/presentation` | Contrato HTTP, mensagens de erro, templates de e-mail e marca. |
| `env/` | Validação das variáveis e carga das chaves. |

O PostgreSQL guarda usuários, links, acessos e tokens de e-mail. O Redis guarda o cache dos links, as tentativas de login, os bloqueios e o rate limit. Perder o Redis zera esses dados temporários sem perder links, mas, enquanto ele estiver fora, o redirecionamento e o login param. Diagramas e modelo de dados em [Arquitetura](docs/architecture.md).

## Desenvolvimento

O `docker-compose.dev.yaml` monta o código em `/app` e roda `tsx watch`: uma alteração em `src/` reinicia a API sozinha. O Postgres e o Redis ficam acessíveis em `localhost:5432` e `localhost:6379`.

Os testes usam Jest e não precisam de banco, mas carregam `env/index.ts`. Por isso exigem o `.env` e as chaves de `keys/`:

```bash
pnpm install
pnpm test
```

A suíte tem 14 testes de entidades, validadores e repositórios em memória. Hoje 10 passam e 4 falham por estarem desatualizados em relação às entidades (`user.spec.ts` e `user-validator-simple.spec.ts`). Não há testes de rotas nem de integração, e o repositório não tem CI.

## Produção

O `docker-compose.yaml` sobe a API pelo `Dockerfile`, que compila o TypeScript e roda `node dist/src/main/server.js` com um usuário sem privilégios. Com `NODE_ENV=production`, o Swagger sai do ar, os cookies passam a exigir HTTPS e as conexões com Postgres e Redis usam TLS.

> [!WARNING]
> O build de produção não conclui hoje: o `tsc` acusa 6 erros de tipo em `src/infra/fastify/controllers`. A imagem também não inclui `keys/`, que precisa ser montada como volume.

## Roadmap

- [ ] Corrigir os erros de tipo que impedem o build de produção.
- [ ] Atualizar os 4 testes quebrados e adicionar testes de rota e CI.
- [ ] Índice único em `urls.short_url`, com nova tentativa em caso de colisão.
- [ ] Parar de devolver o token de confirmação na resposta do cadastro.
- [ ] Mesma resposta para pedidos de troca de senha repetidos, exista o e-mail ou não.
- [ ] Ler o refresh token do cookie em `POST /revalidate-user` e criar um endpoint de logout.
- [ ] Trocar a lista de bloqueio local por uma consulta a uma base de phishing e malware.
- [ ] Editar, desativar e definir validade de links pela API.
- [ ] Usar redirecionamento `302` para que cada clique seja contado.

## Contribuindo

Veja [CONTRIBUTING.md](CONTRIBUTING.md) para preparar o ambiente, rodar os testes e abrir um pull request.

## Segurança

Não abra issue pública para vulnerabilidades. Siga a [política de segurança](SECURITY.md).

## Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE).
