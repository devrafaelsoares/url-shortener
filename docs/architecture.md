# Arquitetura

O Atalho é uma API única em Node.js 20 com Fastify 5 e TypeScript. Ela guarda usuários, links e acessos no PostgreSQL 16 e usa o Redis 7.4 para cache, sessões de tentativa de login e rate limit.

## Containers

```mermaid
flowchart LR
    cliente([Cliente HTTP])
    smtp[(Servidor SMTP)]

    subgraph compose[docker-compose]
        api[API<br/>Node.js 20 + Fastify 5]
        pg[(PostgreSQL 16)]
        redis[(Redis 7.4)]
    end

    cliente -- "JSON, cookies de sessão, 301" --> api
    api -- "usuários, links, acessos, tokens de e-mail" --> pg
    api -- "cache de links, tentativas de login, rate limit" --> redis
    api -- "e-mails de confirmação e troca de senha" --> smtp
```

Os dois arquivos Compose sobem os mesmos três serviços:

| Arquivo | API | Portas publicadas |
|---|---|---|
| `docker-compose.dev.yaml` | `Dockerfile.dev`, com `tsx watch` e o código montado em `/app` | API em `FASTIFY_PORT`, Postgres em `5432`, Redis em `6379` |
| `docker-compose.yaml` | `Dockerfile` (build em dois estágios, usuário sem privilégios) | Só a API |

Em desenvolvimento, o SMTP não é usado: os e-mails só aparecem no log.

## Camadas

O código segue a separação da Clean Architecture: o domínio define interfaces e a infraestrutura as implementa. Os aliases de importação (`@domain/*`, `@infra/*`, `@presentation/*`, `@main/*`) estão no `tsconfig.json`.

| Diretório | Responsabilidade |
|---|---|
| `src/domain/entities` | Entidades `User`, `Url`, `UrlLog`, `VerificationToken`, `HashingAlgorithm` e `Email`, com criação validada. |
| `src/domain/usecases` | Um caso de uso por operação: `user/`, `url/` e `email/`. Devolvem `Either` (sucesso ou erro) em vez de lançar exceção. |
| `src/domain/protocols` | Interfaces de repositórios, providers, factories e validadores. |
| `src/domain/repositories` | Implementações dos repositórios: Sequelize, Redis e em memória (usada nos testes). |
| `src/domain/validators`, `factories`, `mappers` | Validação das entidades, montagem e conversão entre domínio, banco e HTTP. |
| `src/infra/fastify` | Rotas, controllers, schemas Zod e formato das respostas. |
| `src/infra/providers` | Argon2, JWT (ES256 e HS256), IDs (`cuid2`), código curto Base62 e lista de bloqueio. |
| `src/infra/database` | Conexão Sequelize, modelos das tabelas e cliente Redis. |
| `src/infra/email` | Envio por Nodemailer, com o modo de log em desenvolvimento. |
| `src/infra/middlewares` | `AuthMiddleware`, que lê o cookie `API_AUTH`. |
| `src/main` | Montagem do Fastify (Helmet, CORS, cookies, rate limit, Swagger, handler de erros) e subida do servidor. |
| `src/presentation` | Contrato HTTP comum, adaptador de rota, mensagens de erro, templates de e-mail e marca (`brand/logo.ts`). |
| `env/` | Leitura e validação das variáveis de ambiente e carga das chaves. |

As instâncias são montadas à mão no topo de `src/infra/fastify/routes/user.ts` e `url.ts`, sem contêiner de injeção de dependência. Os limites fixos, como as 5 tentativas de login, também ficam ali.

## Modelo de dados

Tabelas criadas pelo `sequelize.sync()` na subida, a partir de `src/infra/database/sequelize/models`:

```mermaid
erDiagram
    users ||--o{ urls : "cria"
    urls ||--o{ urls_log : "registra acesso"
    users ||--o{ verification_tokens : "recebe"
    hashing_algorithms ||--o| users : "descreve o hash de"

    users {
        string id PK
        string name
        string email "único"
        string password
        string hash_salt
        boolean is_active
        string hashing_algorithm_id FK
    }
    urls {
        string id PK
        string original_url
        string short_url
        bigint hit_count
        datetime expires_at
        text user_id FK
    }
    urls_log {
        string id PK
        string ip_address
        string user_agent
        datetime accessed_at
        text url_id FK
    }
    verification_tokens {
        string id PK
        string token
        string type "CONFIRMATION_EMAIL ou PASSWORD_RECOVERY"
        datetime expires_at
        string user_id FK
    }
    hashing_algorithms {
        string id PK
        string name "ARGON2"
    }
```

Todas as tabelas também têm `created_at` e `updated_at`. Os IDs são `cuid2` de 24 caracteres.

- Apagar um usuário apaga seus tokens (`ON DELETE CASCADE`) e deixa os links órfãos (`user_id` vira nulo). Apagar um link deixa os acessos órfãos.
- Cada cadastro cria uma linha em `hashing_algorithms`, então a relação é de um para um na prática.
- `urls.short_url` não tem índice único nem índice comum. A busca do redirecionamento varre a tabela quando o link não está no cache.

## O que fica no Redis

| Chave | Valor | Validade |
|---|---|---|
| `url:short:<código>` | JSON do link (id, destino, código, contagem, validade, dono, datas) | 7 dias |
| `url:access_count:<id>` | Contador de acessos | sem validade (não é lida por nenhum código) |
| `auth:login:attempts:<email>` | Senhas erradas seguidas | 300 s a partir da primeira falha |
| `auth:login:block:<email>` | Bloqueio do login | 300 s |
| `rate_limit:ip:<ip>` | Contador do rate limit | 1 minuto |
| `verification:token:<email>` | Bloqueio de novo pedido de troca de senha | `VERIFICATION_TOKEN_RESEND_INTERVAL` |
| `verification:token:<id>` | Bloqueio de novo envio da confirmação de conta | `VERIFICATION_TOKEN_RESEND_INTERVAL` |

O Redis guarda só dados reconstruíveis: perder o volume zera o cache, os contadores e os bloqueios, sem perder links nem usuários.

## Pedido HTTP, do começo ao fim

1. O Fastify aplica Helmet (CSP e, em produção, HSTS de 1 ano), CORS para `APP_DOMAIN` com credenciais e o rate limit.
2. O schema Zod da rota valida corpo, query e parâmetros. Falha vira `400` no handler global (`src/main/fastify/error-handler.ts`).
3. Nas rotas protegidas, o `AuthMiddleware` verifica o cookie `API_AUTH` e confere se o usuário existe.
4. O controller chama o caso de uso e transforma o `Either` em `HttpResponse`.
5. O `fastifyAdapterRoute` grava cookies e cabeçalhos e envia o envelope `{ success, moment, status_code, data }`.

## Arquivos estáticos

O plugin `src/main/fastify/plugins/public.ts` serve a pasta `public/` na raiz da API. A pasta não existe no repositório, então hoje todo caminho desse tipo responde `404`.
