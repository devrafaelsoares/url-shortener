# Contribuindo

Obrigado pelo interesse em contribuir. Este guia explica como preparar o ambiente, o que se espera de um pull request e como o código é organizado.

## Antes de começar

- Mudanças grandes ou de comportamento: abra uma issue antes, com o problema e a proposta.
- Vulnerabilidades: não abra issue; siga a [política de segurança](SECURITY.md).

## Ambiente

Requisitos: Docker com Compose, Git, OpenSSL e, para rodar os testes fora do container, Node.js 20 e pnpm 9.

```bash
cp .env.example .env
bash scripts/generate-keys.sh
docker compose -f docker-compose.dev.yaml up -d --build
```

Sobem a API, o PostgreSQL 16 e o Redis 7.4. O código fica montado no container e o `tsx watch` reinicia a API a cada alteração em `src/`.

## Testes

```bash
pnpm install
pnpm test
```

Os testes não precisam de banco nem de Redis, mas carregam `env/index.ts`, então exigem o `.env` e as chaves de `keys/`. Hoje 4 dos 14 testes falham por estarem desatualizados; um pull request não deve aumentar esse número. Não há CI.

Toda mudança de comportamento em entidade, validador ou caso de uso vem com teste. Use `src/domain/entities/url.spec.ts` como modelo: providers reais e baratos (`Cuid2IdProvider`, `ToBase62`) e repositórios em memória de `src/domain/repositories/*-in-memory-repository.ts` no lugar do banco.

Antes do pull request, confira os tipos:

```bash
pnpm exec tsc --noEmit
```

## Fluxo de trabalho

1. Branch a partir da `main`, com prefixo do tipo de mudança: `feat/`, `fix/`, `docs/`.
2. Commits pequenos e coesos.
3. `pnpm test` e `pnpm exec tsc --noEmit` sem erros novos.
4. Pull request com o problema, a solução e como testar.

## Mensagens de commit

O histórico segue [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/), com escopo opcional:

| Tipo | Uso |
|---|---|
| `feat` | Comportamento novo. |
| `fix` | Correção de bug. |
| `perf` | Ganho de desempenho sem mudar o comportamento. |
| `refactor` | Reorganização sem mudar o comportamento. |
| `docs` | Só documentação. |
| `chore` | Build, dependências e ambiente. |

Exemplo do histórico: `perf(cache): implement redis cache-aside pattern`.

## Convenções de código

- **Camadas.** Interfaces em `src/domain/protocols`, implementações em `src/infra`. Um provider novo (por exemplo, outra lista de bloqueio) implementa a interface de `src/domain/protocols/providers` e é instanciado nas rotas em `src/infra/fastify/routes`.
- **Erros de negócio não lançam exceção.** Casos de uso devolvem `Either` com `success(...)` ou `error(...)` (`src/helpers/either.ts`); o controller transforma em resposta. Exceção fica para falha inesperada, que o handler global converte em `500`.
- **Mensagens em um lugar.** Textos de erro ficam em `ErrorMessages` (`src/presentation/errors/messages.ts`), em português.
- **Validação na borda.** Corpo, query e parâmetros são validados por schemas Zod em `src/infra/fastify/validators` e declarados em `src/infra/fastify/schemas`, que também alimentam o Swagger.
- **Configuração nova** entra no schema de `env/index.ts`, no `.env.example` e em `docs/configuration.md`, juntos.
- **Formato.** Prettier com 4 espaços e 120 colunas (`.prettierrc`). Importações pelos aliases (`@domain/*`, `@infra/*`, `@presentation/*`).
- **Marca.** Logo, favicon e tema do Swagger saem de `docs/brand/build.py`. Não edite `src/presentation/brand/logo.ts` à mão.
