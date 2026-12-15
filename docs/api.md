# Referência da API

Base: a raiz do servidor (`http://localhost:8080` no ambiente de desenvolvimento), sem prefixo de versão. Requisições e respostas em JSON (`Content-Type: application/json`), exceto o redirecionamento, que responde com `301` e o cabeçalho `Location`.

Em desenvolvimento, a documentação interativa fica em `/docs` (Swagger UI) e o OpenAPI em `/docs/json`. Em produção, o Swagger não é registrado.

> [!NOTE]
> Em desenvolvimento, o Swagger anuncia o servidor `http://192.168.3.202:8080`, fixo em `src/main/fastify/swagger.ts`. Em outra máquina, o "Try it out" não alcança a API até esse endereço ser trocado.

## Convenções

### Envelope de sucesso

```json
{
  "success": true,
  "moment": "2026-12-15T00:14:47.548Z",
  "status_code": 201,
  "data": { "url": { "short_url": "Mn0Zhtr" } }
}
```

`moment` é o instante em que a resposta foi montada, em UTC. O conteúdo de `data` muda por endpoint.

### Envelope de erro

Erro de validação do corpo, da query ou dos parâmetros devolve `400` com uma entrada por regra violada:

```json
{
  "success": false,
  "moment": "2026-12-15T00:16:26.457Z",
  "status_code": 400,
  "data": {
    "errors": [
      { "path": "name", "message": "O nome deve ter pelo menos 4 caracteres." },
      { "path": "password", "message": "A senha deve conter pelo menos um número" }
    ]
  }
}
```

Os demais erros trazem só uma mensagem em `data.message`. Erros não tratados devolvem `500` com `"Erro interno do servidor"`; o detalhe vai para o log, nunca para a resposta.

### Autenticação

A sessão vive em cookies. O login cria três, todos com `HttpOnly`, `SameSite=Strict`, `Path=/` e `Secure` quando `NODE_ENV=production`:

| Cookie | Duração | Conteúdo |
|---|---|---|
| `API_AUTH` | `TOKEN_DURATION` | Access token JWT assinado com ES256. É o único cookie que as rotas autenticadas leem. |
| `REFRESH_TOKEN` | `REFRESH_TOKEN_DURATION` | Refresh token JWT assinado com ES256 e outra chave. |
| `USER_ID` | sessão do navegador | Identificador do usuário. |

O cabeçalho `Authorization` é ignorado. Sem cookie `API_AUTH` válido, as rotas autenticadas respondem `401` com `"Acesso não autorizado"`, e o motivo exato (token ausente, expirado, usuário inexistente) fica só no log.

### Rate limit

Cada IP pode fazer 100 requisições por minuto, contadas no Redis. As respostas trazem `x-ratelimit-limit`, `x-ratelimit-remaining` e `x-ratelimit-reset`. Acima do limite, a resposta é `429`.

### Códigos de status

| Status | Quando |
|---|---|
| `200` | Operação concluída. |
| `201` | Link criado. |
| `301` | Redirecionamento para o destino do link. |
| `400` | Erro de validação, destino bloqueado, conta já ativa ou reenvio antes do intervalo. |
| `401` | Sem sessão, sessão inválida, credenciais erradas, conta não confirmada ou token de e-mail de outro usuário. |
| `403` | E-mail bloqueado após 5 senhas erradas seguidas, ou token de troca de senha de outro usuário. |
| `404` | Rota, usuário, token ou link inexistente, ou link expirado. |
| `409` | E-mail já cadastrado. |
| `410` | Token de e-mail expirado. |
| `429` | Rate limit excedido. |
| `500` | Erro inesperado. |

---

## Conta

### `POST /register`

Cria um usuário desativado e um token de confirmação de conta, e envia esse token por e-mail.

```json
{ "name": "Bruno Lima", "email": "bruno@exemplo.com", "password": "Senha@123" }
```

A senha precisa de 8 caracteres ou mais, com maiúscula, minúscula, número e um destes caracteres especiais: `!@#$%^&*(),.?":{}|<>`. O nome precisa de 4 caracteres ou mais.

`200 OK`

```json
{
  "success": true,
  "moment": "2026-12-15T00:14:47.400Z",
  "status_code": 200,
  "data": { "user": { "id": "nys5ragvepv1f2wsdq3agicy", "token": "eyJhbGciOiJIUzI1NiIs..." } }
}
```

> [!WARNING]
> A resposta devolve o token de confirmação. Com ele, quem fez o cadastro ativa a conta sem acesso à caixa de entrada, então a confirmação por e-mail não prova a posse do endereço. Veja [Limitações conhecidas](short-links.md#limitações-conhecidas).

Erros: `400` (validação), `409` (e-mail já cadastrado; a mensagem é genérica), `500` (falha no envio do e-mail fora de desenvolvimento; o usuário já foi gravado).

### `POST /confirm-account`

Ativa a conta com o token recebido.

```json
{ "id": "nys5ragvepv1f2wsdq3agicy", "token": "eyJhbGciOiJIUzI1NiIs..." }
```

`200 OK` com `data.message` igual a `"Conta ativada com sucesso"`.

Erros: `400` (conta já ativa), `401` (token de outro usuário), `404` (usuário ou token inexistente), `410` (token expirado, após `TOKEN_ACCOUNT_CONFIRMATION_DURATION`).

### `POST /send-confirmation-account`

Gera um novo token de confirmação e reenvia o e-mail. Exige sessão, o que na prática só serve a uma conta ativa: o login recusa contas não confirmadas.

```json
{ "id": "nys5ragvepv1f2wsdq3agicy" }
```

`200 OK`.

Erros: `400` (conta já ativa ou reenvio antes de `VERIFICATION_TOKEN_RESEND_INTERVAL`), `401` (sem sessão), `404` (usuário inexistente), `500` (falha no envio do e-mail fora de desenvolvimento).

## Sessão

### `POST /login`

Confere e-mail e senha e cria os cookies de sessão.

```json
{ "email": "bruno@exemplo.com", "password": "Senha@123" }
```

`200 OK`, com os cookies `API_AUTH`, `REFRESH_TOKEN` e `USER_ID` em `Set-Cookie`:

```json
{
  "success": true,
  "moment": "2026-12-15T00:14:47.524Z",
  "status_code": 200,
  "data": { "message": "Autenticação realizada com sucesso", "user_id": "nys5ragvepv1f2wsdq3agicy" }
}
```

Erros: `400` (validação), `401` (e-mail ou senha errados, ou conta não confirmada), `403` (e-mail bloqueado).

Cada senha errada soma uma tentativa no Redis para aquele e-mail. Na quinta, o e-mail fica bloqueado por 300 segundos e o login responde `403` mesmo com a senha certa. O contador zera 300 segundos depois da primeira falha ou no próximo login certo.

### `GET /validate-user`

Diz se o cookie `API_AUTH` atual é válido.

`200 OK` com `data.token.valid` igual a `true`.

Erros: `401` (cookie ausente, inválido ou expirado).

### `POST /revalidate-user`

Troca um refresh token válido por um novo access token, gravado de novo no cookie `API_AUTH`. O refresh token vai no corpo, não no cookie.

```json
{ "refresh_token": "eyJhbGciOiJFUzI1NiIs..." }
```

`200 OK` com `data.message` igual a `"Sessão renovada com sucesso"`.

Erros: `400` (validação), `401` (refresh token inválido ou expirado).

> [!NOTE]
> O cookie `REFRESH_TOKEN` é `HttpOnly`, então um front-end no navegador não consegue lê-lo para montar esse corpo. Hoje a renovação só funciona para clientes que guardam o refresh token por conta própria.

Não há endpoint de logout: a sessão termina quando os cookies expiram ou são apagados pelo cliente.

## Troca de senha

### `POST /send-recover-password`

Cria um token de troca de senha e envia por e-mail.

```json
{ "email": "bruno@exemplo.com" }
```

`200 OK` com `data.message` igual a `"Solicitação de alteração de senha enviada para o email informado"`, exista o e-mail ou não.

Erros: `400` (validação, ou novo pedido para um e-mail cadastrado antes de `VERIFICATION_TOKEN_RESEND_INTERVAL`). Como esse `400` só acontece para e-mails cadastrados, dois pedidos seguidos revelam se um e-mail tem conta.

### `POST /confirm-recover-password`

Confere se o token de troca de senha existe, pertence ao usuário e está no prazo. Serve para a tela de nova senha validar o link antes de mostrar o formulário.

```json
{ "id": "nys5ragvepv1f2wsdq3agicy", "token": "eyJhbGciOiJIUzI1NiIs..." }
```

`200 OK` com `data` igual a `null`.

Erros: `401` (token de outro usuário), `404` (usuário ou token inexistente), `410` (token expirado).

### `POST /change-password`

Grava a nova senha e apaga todos os tokens de troca de senha do usuário.

```json
{ "user_id": "nys5ragvepv1f2wsdq3agicy", "token": "eyJhbGciOiJIUzI1NiIs...", "new_password": "Nova@1234" }
```

A nova senha segue a mesma regra do cadastro.

`200 OK` com `data.message` igual a `"Senha alterada com sucesso"`.

Erros: `400` (validação), `403` (token de outro usuário), `404` (usuário ou token inexistente), `410` (token expirado).

## Links

### `POST /urls`

Encurta um endereço para o usuário da sessão. Antes de gravar, o destino passa pela [lista de bloqueio](short-links.md#lista-de-bloqueio).

```json
{ "original_url": "https://github.com/devrafaelsoares/url-shortener" }
```

`201 Created`, com o cabeçalho `Location` apontando para o link curto (sem esquema, por exemplo `localhost:8080/Mn0Zhtr`):

```json
{
  "success": true,
  "moment": "2026-12-15T00:14:47.548Z",
  "status_code": 201,
  "data": { "url": { "short_url": "Mn0Zhtr" } }
}
```

Erros: `400` (URL inválida ou destino bloqueado: `"A URL fornecida foi identificada como maliciosa ou não segura."`), `401` (sem sessão), `404` (usuário da sessão não existe mais).

### `GET /urls/me`

Lista os links do usuário da sessão, paginados.

| Query | Padrão | Descrição |
|---|---|---|
| `page` | `1` | Página. |
| `limit` | `10` | Itens por página. |

`200 OK`

```json
{
  "success": true,
  "moment": "2026-12-15T00:14:55.593Z",
  "status_code": 200,
  "data": {
    "items": [
      {
        "id": "vl9qg6r77f9wyn455e8anovu",
        "original_url": "https://github.com/devrafaelsoares/url-shortener",
        "short_url": "Mn0Zhtr",
        "hit_count": 2,
        "expires_at": null,
        "created_at": "2026-12-15T00:14:47.543Z"
      }
    ],
    "total": 1,
    "limit": 5,
    "page": 1,
    "pages": 1
  }
}
```

Erros: `400` (validação), `401` (sem sessão).

### `GET /urls/:id`

Devolve o código curto de um link a partir do `id` interno. Rota pública.

`200 OK` com `data.url.short_url`.

Erros: `404` (link inexistente).

### `GET /:short_url`

Redireciona para o destino e registra o acesso (IP, `User-Agent` e horário). Rota pública.

`301 Moved Permanently`, com `Location` igual ao destino.

O IP vem do primeiro valor de `X-Forwarded-For` quando o cabeçalho existe; senão, do socket. O destino é conferido de novo antes do redirecionamento: só `http:` e `https:` passam. O caminho completo, com cache, está em [Links curtos](short-links.md#redirecionamento).

Erros: `400` (destino gravado com protocolo diferente de `http`/`https` ou malformado), `404` (código inexistente ou link expirado).

> [!NOTE]
> O `301` é um redirecionamento permanente, e os navegadores costumam guardá-lo em cache. Depois do primeiro clique, o mesmo navegador pode ir direto ao destino sem passar pela API, e esse acesso não entra em `hit_count` nem em `urls_log`.
