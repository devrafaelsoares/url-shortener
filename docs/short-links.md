# Links curtos

Um encurtador recebe qualquer endereço e devolve um link que esconde o destino. Isso o torna útil para golpes: quem recebe `localhost:8080/Mn0Zhtr` não vê para onde vai. Além disso, um link compartilhado em massa gera picos de leitura do mesmo registro.

O Atalho trata os dois lados com um princípio simples: **o destino é conferido duas vezes, na criação e no redirecionamento, e a leitura do link sai do Redis sempre que possível.** Na prática, um destino bloqueado nunca vira link, e um link popular não consulta o Postgres a cada clique para descobrir o destino.

## Criação

1. **Sessão.** `POST /urls` exige o cookie `API_AUTH`. Todo link pertence a um usuário.
2. **Validação.** O corpo precisa ter `original_url` com uma URL válida, segundo o `z.string().url()` do Zod.
3. **Lista de bloqueio.** O destino passa pelas regras da [lista de bloqueio](#lista-de-bloqueio). Se alguma casar, a resposta é `400` e nada é gravado.
4. **Código curto.** O `UrlShortenerToBase` gera 7 caracteres. Veja [Código curto](#código-curto).
5. **Gravação.** O link vai para a tabela `urls` com `hit_count` igual a 0 e `expires_at` nulo. A resposta é `201`, com o código em `data.url.short_url`.

## Lista de bloqueio

O `BlacklistSafeBrowsing` compara o endereço inteiro com cinco expressões regulares, sem consultar serviço externo:

| Regra | Bloqueia |
|---|---|
| `/(javascript\|vbscript\|data):/i` | Endereços com esses esquemas em qualquer posição, inclusive na query. |
| `/phishing-site\.com/i` | Domínio de exemplo, mantido como modelo de regra. |
| `/malware-download\.net/i` | Domínio de exemplo, mantido como modelo de regra. |
| `/\.exe$/i` | Endereços que terminam em `.exe`. |
| `/(\b)(onS+)(\s*)=\|javascript\|(<\s*)(\/*)script/i` | A palavra `javascript` e trechos `<script` em qualquer posição. |

Por isso a lista pega erros grosseiros e injeções, mas não reconhece phishing ou malware reais. Um domínio novo só é bloqueado se alguém acrescentar a regra em `src/infra/providers/safe-browsing/blacklist-safe-browsing.ts`. A interface `SafeBrowsingProvider` permite trocar essa implementação por uma consulta a um serviço externo sem mexer no caso de uso.

A última regra também barra endereços legítimos que contêm a palavra `javascript`, como um artigo em `https://exemplo.com/aprenda-javascript`.

## Código curto

O código tem 7 caracteres do alfabeto Base62 (`0-9`, `A-Z`, `a-z`). Cada caractere vem de um byte de `crypto.randomBytes(7)` reduzido com `% 62`. São cerca de 3,5 trilhões de combinações (62⁷).

O código não deriva do endereço nem do `id`: o mesmo destino encurtado duas vezes gera dois links diferentes.

## Redirecionamento

```mermaid
sequenceDiagram
    autonumber
    participant C as Cliente
    participant A as API
    participant R as Redis
    participant P as PostgreSQL

    C->>A: GET /Mn0Zhtr
    A->>R: GET url:short:Mn0Zhtr
    alt está no cache
        R-->>A: link (JSON)
    else não está no cache
        A->>P: SELECT em urls por short_url
        alt não existe
            A-->>C: 404
        else existe
            P-->>A: link
            A->>R: SET url:short:Mn0Zhtr (7 dias)
        end
    end
    alt expirado
        A-->>C: 404
    else válido
        A->>R: INCR url:access_count:<id>
        A->>P: hit_count + 1 e INSERT em urls_log
        A-->>C: 301 Location: destino
    end
```

1. **Cache.** A API procura `url:short:<código>` no Redis.
2. **Banco.** Se não acha, busca na tabela `urls` e grava o link no Redis por 7 dias (604800 s). Se não existe, responde `404`.
3. **Prazo.** Um link com `expires_at` no passado responde `404`, como se não existisse. A API não oferece forma de definir `expires_at`, então hoje nenhum link expira.
4. **Registro.** Cada acesso grava IP, `User-Agent` e horário em `urls_log`, soma 1 em `urls.hit_count` e soma 1 na chave `url:access_count:<id>` do Redis.
5. **Protocolo.** O destino é conferido de novo: só `http:` e `https:` passam. Outro protocolo responde `400`, sem redirecionar.
6. **Resposta.** `301 Moved Permanently` com `Location` igual ao destino.

O cache economiza a leitura do destino, não as escritas: cada clique ainda faz um `UPDATE` em `urls` e um `INSERT` em `urls_log`.

## Contagem de acessos

`hit_count` no Postgres é o número que a API mostra em `GET /urls/me`. Ele conta os acessos que chegaram à API.

Dois fatores fazem esse número ficar abaixo dos cliques reais:

- O `301` é permanente, e navegadores costumam guardá-lo. O segundo clique do mesmo navegador pode ir direto ao destino.
- Um clique bloqueado pelo rate limit (100 por minuto por IP) não é contado.

O `hitCount` gravado no JSON do cache fica parado no valor do momento em que o link entrou no Redis. A chave `url:access_count:<id>` é incrementada a cada acesso, mas nenhum código a lê.

## Dependências e falhas

| Dependência | Se cair |
|---|---|
| Redis | O redirecionamento, o login e o rate limit dependem dele. Não há caminho alternativo direto para o Postgres: as requisições falham ou esperam a reconexão do `ioredis`. |
| PostgreSQL | Links em cache ainda são encontrados, mas o registro do acesso falha e a requisição termina em `500`. Criação, listagem e login falham. |

## Limitações conhecidas

- A lista de bloqueio é local e tem só regras de exemplo. Não há consulta a uma base de phishing ou malware.
- A coluna `urls.short_url` não tem índice único. Uma colisão de código não é detectada: o tratamento de `SequelizeUniqueConstraintError` em `CreateShortUrlUseCase` nunca é acionado, e o redirecionamento devolveria o primeiro registro encontrado.
- O `% 62` sobre um byte deixa os 8 primeiros caracteres do alfabeto (`0` a `7`) um pouco mais prováveis que os outros.
- Não é possível editar, desativar nem apagar um link pela API, nem definir validade.
- O `301` faz o navegador guardar o destino, o que reduz a contagem e impede que uma eventual troca de destino tenha efeito para quem já clicou.
- O cadastro devolve o token de confirmação na resposta, o que permite ativar uma conta sem acesso ao e-mail.
- Pedir duas trocas de senha seguidas para o mesmo e-mail revela se ele tem conta (`400` com tempo de espera, contra `200` para e-mail inexistente).
- O cookie `REFRESH_TOKEN` é `HttpOnly`, mas `POST /revalidate-user` espera o refresh token no corpo. Um front-end no navegador não consegue renovar a sessão.
