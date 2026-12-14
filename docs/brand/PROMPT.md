# Brief de identidade — Atalho

## Papel

Diretor de arte de um estúdio brasileiro de identidade para produtos digitais. O desenho serve a quem usa o sistema todo dia: quem integra a API pelo Swagger, lê o README e compartilha os links curtos.

## Contexto

- **Projeto:** Atalho (repositório `url-shortener`) — `~/Projetos/url-shortener`.
- **O que faz:** API que encurta links em Base62, redireciona com cache no Redis e recusa links de phishing e malware antes de encurtar.
- **Quem usa:** desenvolvedores que integram a API (25–40 anos, alta familiaridade técnica) e, na ponta, qualquer pessoa que clica no link curto.
- **Promessa central:** o link fica curto e seguro de compartilhar; quem clica cai no destino rápido e não cai em golpe.
- **Onde a marca aparece:** Swagger UI em `/docs` (a única tela do sistema), README do GitHub (claro e escuro), preview social do repositório, portfólio do autor.
- **Restrições:** não há front nem Tailwind; o Swagger usava o tema Dracula do pacote `swagger-themes`. Os e-mails usados (`*-api.html`) têm o espaço do logo vazio, e o servidor não publica imagens. Logo no e-mail fica pendente até existir uma URL pública.
- **Família:** irmão do **Limiar** (`spring-app-auth`). Os dois compartilham tipografia, grade e neutros; cada um tem símbolo e cor primária próprios.

## Nome

"Enterprise URL Shortener" descreve a categoria e promete escala. **Atalho** diz a função em uma palavra comum, curta de digitar e de falar.

## O que a marca precisa dizer

1. **Caminho mais curto:** o link encolhe e o redirecionamento é imediato.
2. **Sem golpe no caminho:** o link é checado antes de ser encurtado.
3. **Ferramenta, não vitrine:** sóbria, legível, feita para quem cola links o dia inteiro.

## Referência brasileira

- **As trilhas de pedestres de Brasília.** As superquadras foram desenhadas com calçadas em ângulo reto, e os moradores abriram no gramado trilhas diagonais pelo caminho mais curto. É a definição de atalho em escala urbana, reconhecível para quem conhece a cidade e legível para quem não conhece (duas quadras e uma diagonal).

## Proibido

Bandeira, verde e amarelo de seleção, araras, tucanos, Cristo, calçadão; gradientes, vidro embaçado, brilho, 3D, sombra flutuante, ícone dentro de círculo, pílulas, etiquetas em caixa alta espaçada; creme + serifa + terracota; roxo-azul em degradê; mascote; ícones óbvios da categoria (**corrente, elo, tesoura, raio**, lâmpada, foguete, escudo, engrenagem, check). Também proibido: emojis no cabeçalho, "alto desempenho" sem número, "nível militar", "revolucionário", "plataforma completa", "solução inovadora".

## Entregáveis

1. `docs/brand/build.py`: fonte única que gera os arquivos abaixo e o módulo `src/presentation/brand/logo.ts`.
2. Logos horizontal, empilhado e só símbolo, em positivo, negativo e monocromático.
3. Favicon SVG que se adapta ao tema escuro, apple-touch-icon, icon-192/512, `site.webmanifest`, og-image 1200×630.
4. Cabeçalho do README claro/escuro com `<picture>`.
5. `docs/brand/tokens.css` (sem Tailwind no projeto).
6. Componente de logo (`logo.ts`) aplicado no Swagger UI: logo na barra, favicon, título e tema com as cores da marca.
7. `docs/brand/README.md` com ideia, arquivos, cores, tipografia, regras, voz e proibições.
8. Guia visual da família publicado como Artifact.

## Critérios de aprovação

- O símbolo é legível a 16px em uma cor só e não vira sinal de porcentagem nem de "proibido".
- Logo testado sobre claro, escuro e a cor primária.
- Todo texto da paleta passa de 4,5:1 no fundo em que é usado (medido no build).
- O logotipo está em curvas.
- `tsc` passa; o Swagger em `/docs` mostra o logo, o favicon e o tema sem erro no console.
