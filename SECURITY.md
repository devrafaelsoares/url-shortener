# Política de segurança

## Versões suportadas

Apenas a versão mais recente da `main` recebe correções.

## Como reportar uma vulnerabilidade

**Não abra uma issue pública.** Use o reporte privado do GitHub:

1. Acesse a aba **Security** do repositório.
2. Clique em **Report a vulnerability**.
3. Descreva o problema, os passos para reproduzir, o impacto esperado e, se possível, uma sugestão de correção.

O relato é analisado e respondido pelo próprio reporte. Quem reportar recebe crédito na correção, se quiser.

## Escopo

Interessam principalmente falhas que permitam:

- Criar um link para um destino que a lista de bloqueio deveria recusar, ou fazer o redirecionamento levar a um protocolo diferente de `http`/`https`.
- Fazer um link curto existente apontar para outro destino, por colisão de código ou pelo cache do Redis.
- Forjar ou reutilizar o access token ou o refresh token (ES256), ou usar um token de um usuário em nome de outro.
- Usar um token de confirmação de conta ou de troca de senha fora do prazo, de outro usuário ou do tipo errado.
- Contornar o bloqueio de login após 5 senhas erradas ou o rate limit por IP.
- Ler ou alterar links e acessos de outra pessoa.
- Ler segredos, hashes de senha ou dados de outros usuários pelas respostas da API, pelo Swagger ou pelo cache.

Já conhecidos e registrados no [Roadmap](README.md#roadmap): o token de confirmação devolvido na resposta do cadastro e a diferença de resposta em pedidos repetidos de troca de senha. Relatos sobre eles só interessam se mostrarem um impacto além do descrito.

## Fora do escopo

- Segredos e senhas do `.env.example`, documentados como valores de desenvolvimento.
- O Swagger e os e-mails em log com `NODE_ENV=development`.
- Destinos de phishing ou malware que a lista local não conhece: a lista é declaradamente limitada (veja [Links curtos](docs/short-links.md#lista-de-bloqueio)).
- Negação de serviço volumétrica.
- Falhas que dependem de acesso físico ou de uma máquina já comprometida.
