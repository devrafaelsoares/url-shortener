# Configuração

A configuração vem de variáveis de ambiente. Na subida, `env/index.ts` carrega o arquivo `.env` com `dotenv` e valida tudo com Zod. Se faltar uma variável obrigatória, a aplicação lista cada problema no terminal e encerra com código 1.

Ordem de prioridade, da maior para a menor:

1. Variáveis de ambiente do sistema ou do container (inclui o bloco `environment` do Compose).
2. Arquivo `.env` na raiz do projeto.
3. Padrões definidos no schema de `env/index.ts`.

Para começar, copie o exemplo, que já traz valores de desenvolvimento compatíveis com o `docker-compose.dev.yaml`:

```bash
cp .env.example .env
```

## Aplicação

| Variável | Padrão | Descrição |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `production` ou `test`. Em `development`, os e-mails só aparecem no log e o Swagger fica em `/docs`. Em `production`, o Swagger sai do ar e cookies, Redis e Postgres passam a exigir TLS. |
| `APP_NAME` | obrigatória | Lida e validada, mas não usada pelo código hoje. |
| `APP_DOMAIN` | obrigatória | Única origem aceita pelo CORS (com credenciais). Em produção, também vira o `Domain` dos cookies e o servidor listado no Swagger. Use a origem completa, por exemplo `https://app.exemplo.com`. |
| `FASTIFY_HOST` | IP da primeira interface de rede | Endereço em que o servidor escuta. Fora de container, defina `0.0.0.0` ou `127.0.0.1` para não depender do IP da máquina. |
| `FASTIFY_PORT` | obrigatória | Porta HTTP. O `.env.example` usa `8080`, a mesma exposta pelo `Dockerfile.dev`. |
| `FASTIFY_SECRET_COOKIE` | obrigatória | Segredo do `@fastify/cookie`. |

## Banco de dados (PostgreSQL)

| Variável | Padrão | Descrição |
|---|---|---|
| `DATABASE_HOST` | `localhost` | Host do Postgres. O Compose sobrescreve com `database`. |
| `DATABASE_PORT` | vazio | Validada, mas não repassada ao Sequelize, que sempre usa `5432`. |
| `DATABASE_NAME` | obrigatória | Nome do banco. O Compose usa o mesmo valor para criar o banco. |
| `DATABASE_USER` | obrigatória | Usuário do banco. |
| `DATABASE_PASSWORD` | obrigatória | Senha do banco. |

As tabelas são criadas na subida com `sequelize.sync()`, sem migrações. Uma mudança de coluna em tabela existente não é aplicada automaticamente. Em produção, a conexão exige SSL (`rejectUnauthorized: false`).

## Cache e rate limit (Redis)

| Variável | Padrão | Descrição |
|---|---|---|
| `REDIS_HOST` | `127.0.0.1` | Host do Redis. O Compose sobrescreve com `redis`. |
| `REDIS_PORT` | vazio (`6379` no `ioredis`) | Porta do Redis. |
| `REDIS_USERNAME` | obrigatória | Usuário do Redis. Com `requirepass`, como no Compose, use `default`. |
| `REDIS_PASSWORD` | obrigatória | Senha do Redis. O Compose sobe o Redis com essa senha. |

O Redis guarda o cache dos links, as tentativas de login, os bloqueios temporários e os contadores do rate limit. A lista de chaves está em [Arquitetura](architecture.md#o-que-fica-no-redis).

## E-mail (SMTP)

| Variável | Padrão | Descrição |
|---|---|---|
| `EMAIL_HOST` | obrigatória | Servidor SMTP. |
| `EMAIL_PORT` | obrigatória | Porta SMTP. A conexão usa STARTTLS quando o servidor oferece (`secure: false`). |
| `EMAIL_USERNAME` | obrigatória (aceita vazio) | Usuário SMTP. |
| `EMAIL_PASSWORD` | obrigatória (aceita vazio) | Senha SMTP. |
| `EMAIL_FROM` | obrigatória | Remetente. Precisa ser um e-mail válido. |

> [!NOTE]
> Com `NODE_ENV=development`, nenhum e-mail sai: o `NodemailerService` imprime remetente, destinatário e assunto no log e devolve sucesso. As variáveis de SMTP continuam obrigatórias porque o schema as valida antes de saber o ambiente.

## Sessão e tokens

| Variável | Padrão | Descrição |
|---|---|---|
| `ACCESS_PRIVATE_KEY_PATH` | obrigatória | Caminho da chave privada ES256 que assina o access token. |
| `ACCESS_PUBLIC_KEY_PATH` | obrigatória | Caminho da chave pública que verifica o access token. |
| `REFRESH_PRIVATE_KEY_PATH` | obrigatória | Caminho da chave privada ES256 que assina o refresh token. |
| `REFRESH_PUBLIC_KEY_PATH` | obrigatória | Caminho da chave pública que verifica o refresh token. |
| `TOKEN_DURATION` | obrigatória | Validade do access token (cookie `API_AUTH`). Exemplo: `30m`. |
| `REFRESH_TOKEN_DURATION` | obrigatória | Validade do refresh token (cookie `REFRESH_TOKEN`). Exemplo: `7d`. |
| `SECRET_KEY_TOKEN` | obrigatória | Segredo HMAC (HS256) dos tokens enviados por e-mail: confirmação de conta e troca de senha. |
| `TOKEN_ACCOUNT_CONFIRMATION_DURATION` | obrigatória | Validade desses tokens de e-mail. Exemplo: `15m`. |
| `VERIFICATION_TOKEN_RESEND_INTERVAL` | obrigatória | Intervalo mínimo entre dois envios do mesmo tipo de e-mail (confirmação de conta ou troca de senha). Exemplo: `5m`. |

As durações aceitam um número inteiro seguido de `s`, `m`, `h` ou `d`. Outro formato não é aceito.

Gere as chaves com o script do repositório. Ele cria os quatro arquivos `.pem` em `keys/`, que o `.gitignore` já ignora:

```bash
bash scripts/generate-keys.sh
```

Se um dos arquivos não existir, a aplicação para na subida e indica o caminho que tentou ler.

## Senhas (Argon2)

| Variável | Padrão | Descrição |
|---|---|---|
| `ARGON2_MEMORY_COST` | `65536` | Memória por hash, em KiB (64 MiB). |
| `ARGON2_TIME_COST` | `3` | Número de iterações. |
| `ARGON2_PARALLELISM` | `4` | Threads por hash. |
| `ARGON2_SECRET` | vazio | Pepper opcional, somado ao hash. Trocá-lo invalida todas as senhas existentes. |

## Valores fixos no código

Alguns limites não têm variável. Para mudá-los, edite o arquivo indicado.

| Valor | Onde |
|---|---|
| 5 tentativas de login erradas bloqueiam o e-mail por 300 s | `src/infra/fastify/routes/user.ts` |
| 100 requisições por minuto por IP | `src/main/fastify/rate-limit.ts` |
| Cache de link no Redis por 7 dias (604800 s) | `src/domain/repositories/url-redis-repository.ts` |
| Código curto de 7 caracteres Base62 | `src/infra/providers/url-shortener/url-shortener-to-base.ts` |
| Lista de bloqueio de destinos | `src/infra/providers/safe-browsing/blacklist-safe-browsing.ts` |

> [!WARNING]
> Os segredos do `.env.example` (`FASTIFY_SECRET_COOKIE`, `SECRET_KEY_TOKEN`, senhas de banco e Redis) servem só para desenvolvimento. Antes de expor a API, troque todos e gere chaves novas. Um valor aleatório pode ser gerado com `openssl rand -base64 48`.
