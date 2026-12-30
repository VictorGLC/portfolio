# Victor Costa — Portfólio

Uma câmara escura fotográfica em 3D reúne meus projetos de software, meu percurso na Ciência da Computação na UEM e algumas das minhas fotografias. O monitor funciona como terminal, o mural guarda o currículo e o varal revela as fotos.

![Vista geral do laboratório de Victor Costa, com o computador à esquerda, o mural e o varal de fotografias](docs/preview.png)

## Como explorar

Na [sala](#controles-da-sala) (`/`), clique ou toque em um objeto para aproximar a câmera. Ao passar o mouse ou mover o foco com o teclado, o contorno indica a área interativa. O menu também dá acesso às seções e aos perfis sociais.

### Computador · Projetos · `/projects`

A lista de projetos aparece no vidro curvo do monitor. Selecione um título para ler a descrição, conferir as tecnologias e abrir os links disponíveis. **Anterior** e **Próximo** percorrem a lista sem fechar os detalhes. **Lista** volta aos títulos.

Use as setas para escolher um projeto e `Enter` para abrir. Nos detalhes, as setas horizontais trocam de projeto e as verticais rolam o texto. Também é possível rolar com a roda do mouse ou arrastando a tela do monitor.

### Mural · Sobre mim · `/about`

Cada peça pode ser aberta separadamente. A nota traz minha apresentação e contatos. As polaroids mostram momentos da graduação e mantêm as cores ao ampliar. A folha do currículo abre um leitor com rolagem e a opção **Abrir PDF**.

### Varal · Galeria · `/gallery`

As três fotografias começam em preto e branco. Ao ampliar uma delas, a luz vermelha se dissipa e a imagem recupera contraste, nitidez e cor em 1,3 s. Na tira de filme, os três negativos dão lugar às imagens positivas ao mesmo tempo. É possível fechar a peça durante a revelação.

### Toca-discos

Clique ou toque no vinil para levar a agulha até os sulcos, girar o disco e iniciar a música com entrada suave. Enquanto a faixa toca, o braço avança gradualmente pelos sulcos. Acione o toca-discos novamente para suavizar o som, parar o disco e recolher o braço. Para trocar de música, clique ou toque nos discos da estante abaixo. A reprodução mantém o enquadramento da sala e continua ao visitar outras seções.

### Controles da sala

| Ação | Mouse ou toque | Teclado |
| --- | --- | --- |
| Girar dentro dos limites da cena | Arrastar | Setas |
| Deslocar a vista | Ativar o botão de mover ou usar `Shift` ao arrastar | `Shift` + setas |
| Aproximar ou afastar | Roda do mouse, pinça ou botões de zoom | `+` e `-` |
| Restaurar o enquadramento | Botão de visão geral | `0` ou `Esc` |
| Abrir um objeto | Clicar ou tocar | `Tab` e `Enter` |

**Voltar** e `Esc` fecham primeiro a peça ou o detalhe aberto. Na cena 3D, clicar no fundo fora da peça fecha a ampliação. Fora do enquadramento da seção, o clique retorna à sala. Cada seção tem uma URL própria, e os botões de voltar e avançar do navegador também percorrem os detalhes.

## Renderização e acessibilidade

- **Abertura.** O indicador de progresso bloqueia a interação enquanto a sala é preparada. Se a cena 3D falhar, uma imagem estática oferece acesso aos projetos e à apresentação. Nessa versão, a rota direta `/gallery` exibe as três fotos.
- **Movimento reduzido.** Com a preferência do sistema ativada, a câmera pula o percurso e as fotos abrem em cores com uma transição curta.
- **Qualidade.** A iluminação e as sombras foram pré-calculadas no Blender. A cena usa modelos GLB com Meshopt e KTX2, renderização sob demanda e densidade de pixels limitada a 1,5. Acrescente `?quality=low` à URL para usar o modelo de menor resolução, sem antisserrilhamento e com densidade limitada a 1.
- **Silhuetas.** Quando o giro termina, a aplicação projeta as malhas em um Canvas 2D e usa [Marching Squares](src/scene/interaction/silhouette.ts) para traçar os contornos em SVG. Assim, realçar um objeto dispensa um novo quadro WebGL.
- **Terminal acessível.** O monitor desenha o texto numa textura e mantém os comandos em HTML para uso com teclado e leitores de tela.

A aplicação usa React 19, TypeScript, Vite, Tailwind CSS 4, Three.js, React Three Fiber e Drei. A [arquitetura](docs/architecture.md) detalha a câmera, os módulos e o ciclo de vida dos recursos 3D.

## Executar localmente

Use Node.js 24 com npm. Os modelos e as texturas já estão no repositório. O Blender só é necessário para editar a cena original.

```sh
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite. Para conferir a versão de produção, execute `npm run build` e depois `npm run preview`. O build estático fica em `dist/`. A [configuração da Vercel](vercel.json) direciona as rotas da aplicação para `index.html` sem interceptar os arquivos públicos.

## Atualizar conteúdo

O navegador revalida os JSON a cada abertura. Cada arquivo é validado separadamente com Zod. Uma falha na galeria, por exemplo, mantém o terminal e o mural utilizáveis.

| Arquivo | O que editar |
| --- | --- |
| [projects.json](public/content/projects.json) | Ordem, títulos, categorias, descrições, tecnologias e links. Preserve os identificadores dos projetos. |
| [about.json](public/content/about.json) | Apresentação em HTML e links sociais do menu e do rodapé. |
| [mural.json](public/content/mural.json) | Texto e links da nota, imagens e legendas das polaroids, posição e rotação das peças e caminhos do currículo. |
| [gallery.json](public/content/gallery.json) | Três fotos em `photos` e três quadros em `negatives`. O campo opcional `cropY` ajusta o recorte vertical entre 0 e 1. |
| [curriculo.md](public/content/curriculo.md) | Texto do leitor. Execute `npm run resume:pdf` após editar para atualizar o [PDF](public/curriculo.pdf). |

Guarde as imagens em [media/about](public/media/about/) ou [media/gallery](public/media/gallery/). Ao trocar uma foto, atualize o caminho e o texto alternativo no JSON correspondente. As alterações editoriais dispensam uma nova exportação do modelo 3D.

## Verificar alterações

Os testes de navegador e a geração do currículo usam o Google Chrome instalado na máquina.

| Comando | Verificação |
| --- | --- |
| `npm run typecheck` | Tipos do TypeScript |
| `npm run lint` e `npm run format:check` | ESLint e Prettier |
| `npm run test:unit` | Cálculos de câmera, rotas, mural e terminal com Vitest |
| `npm run test:e2e` | Build e testes no Chrome com Playwright, incluindo toque emulado, inspeção de fotos, histórico e falhas de carregamento |
| `npm test` | Suítes unitária e de navegador |
