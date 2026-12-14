# Identidade visual — Atalho

![Símbolo e logo sobre claro, escuro e Capim](preview.png)

> **Encurtador de URLs com verificação de segurança**

## A ideia

Brasília foi desenhada com calçadas em ângulo reto entre as superquadras, e os moradores abriram trilhas diagonais no gramado pelo caminho mais curto. O símbolo são quatro quadras com essa trilha atravessando o meio. É o que o Atalho faz com um link: tira as voltas e leva direto ao destino.

**Atalho** diz a função em uma palavra comum, curta de digitar e de falar. Substitui "Enterprise URL Shortener". O repositório continua `url-shortener`.

O Atalho faz parte de uma família com o Limiar (`spring-app-auth`): mesma tipografia, mesma grade de 24 unidades e mesmos neutros. Cada um tem seu símbolo e sua cor primária.

## Arquivos

Tudo sai de `build.py`. Para regenerar (precisa de `inkscape`, `rsvg-convert` e das fontes IBM Plex Sans e Plex Mono instaladas):

```bash
python3 docs/brand/build.py
```

| Arquivo | Uso |
|---|---|
| `logo/atalho-horizontal-{positivo,negativo,mono}.svg/.png` | Logo principal. Positivo sobre claro, negativo sobre escuro, mono para uma cor só |
| `logo/atalho-empilhado-*.svg/.png` | Espaços quadrados: avatar do GitHub, slides, impressos |
| `logo/atalho-simbolo-*.svg/.png` | Só o símbolo, a partir de 16px |
| `web/favicon.svg` | Favicon que troca de cor com o tema escuro do sistema |
| `web/favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `site.webmanifest` | Ícones e manifesto para quando houver front |
| `social/og-image.png` | 1200×630. Subir em *Settings → Social preview* do repositório |
| `readme/header-{claro,escuro}.svg` | Cabeçalho do README com `<picture>` |
| `tokens.css` | Cores, fontes, raio e movimento em variáveis CSS com prefixo `--atalho-` |
| `PROMPT.md` | Brief que originou a marca |
| `src/presentation/brand/logo.ts` | Componente de logo gerado: logo negativo, favicon e tema do Swagger UI, usado em `src/main/fastify/swagger.ts` |

Os SVG têm texto em curvas e não dependem de fonte instalada.

## Cores

Contraste medido pelo `build.py`; o build falha se algum par usado como texto ficar abaixo de 4,5:1.

| Cor | Hex | Token | Papel | Contraste |
|---|---|---|---|---|
| **Asfalto** | `#17191C` | `--atalho-asfalto` | Texto principal e fundo escuro | 15.98:1 sobre Caiado; 9.10:1 sobre Broto |
| **Concreto** | `#5B616A` | `--atalho-concreto` | Texto secundário, legendas, fios | 5.67:1 sobre Caiado |
| **Caiado** | `#F4F4F1` | `--atalho-caiado` | Fundo claro e texto sobre escuro | 5.64:1 sobre Capim; 15.98:1 sobre Asfalto |
| **Capim** | `#1F6E46` | `--atalho-capim` | Cor primária: símbolo, links, ação principal | 5.64:1 sobre Caiado |
| **Broto** | `#7ACB9C` | `--atalho-broto` | Primária no tema escuro: símbolo e links sobre Asfalto | 9.10:1 sobre Asfalto |
| **Urucum** | `#B3410E` | `--atalho-urucum` | Link recusado e erros, só sobre fundo claro | 5.18:1 sobre Caiado |

Urucum serve para erro e acesso negado **só sobre fundo claro**. No tema escuro, o erro é texto Caiado com um marcador Urucum ao lado.

## Tipografia

**IBM Plex Sans** no logotipo e nos textos; **IBM Plex Mono** em código, URLs e tokens. A escolha é funcional: a Plex foi desenhada para contextos de engenharia e diferencia `I`, `l` e `1` e `0` e `O`, o que importa em códigos curtos, tokens e e-mails mascarados. O logotipo usa Plex Sans SemiBold em minúsculas; as legendas usam Regular.

## Regras de uso

- **Respiro mínimo:** metade da altura do símbolo em volta do logo.
- **Tamanho mínimo:** símbolo a 16px; logo horizontal a 96px de largura. Abaixo disso, use só o símbolo.
- **Proporção:** no horizontal, o símbolo tem a altura das ascendentes do texto e o vão entre eles é 0,42 do símbolo. Não redimensione as partes separadamente.
- **Fundo:** positivo sobre Caiado ou branco; negativo sobre Asfalto ou preto; sobre Capim, use o mono em Caiado.
- **Cantos:** 2px no máximo em botões e campos. Sem pílulas.
- **Movimento:** 160ms com `cubic-bezier(.23, 1, .32, 1)`, só `transform` e `opacity`; `scale(.97)` ao pressionar; nada com `prefers-reduced-motion`.

## Voz

Frases curtas, verbo no começo, o fato antes do adjetivo. Diz o que aconteceu e o que a pessoa faz agora.

- **Certo:** "Esse endereço está numa lista de phishing e não foi encurtado."
- **Errado:** "🚀 Encurte URLs com performance enterprise e segurança zero-trust!"

## Proibido

- Distorcer, girar, contornar ou pôr sombra no logo; trocar a fonte do logotipo; recolorir fora da paleta.
- Pôr o símbolo dentro de círculo ou pílula.
- Gradientes, vidro embaçado, brilho, 3D, sombra flutuante, etiquetas em caixa alta espaçada.
- Bandeira, verde e amarelo de seleção, araras, tucanos, Cristo, calçadão, mascote.
- Ícones óbvios da categoria (cadeado, escudo, chave, corrente, foguete, raio, check).
- "Revolucionário", "plataforma completa", "solução inovadora", "nível militar", "enterprise" como adjetivo.
