# Arquitetura do portfólio

A aplicação estática usa React e TypeScript. O navegador lê o conteúdo na abertura e carrega a cena Three.js em um módulo separado. Para trocar uma imagem ou corrigir um texto, basta atualizar os arquivos públicos indicados no [README](../README.md).

## Fronteiras

| Diretório em `src/` | Decisões que pertencem ao módulo |
| --- | --- |
| `app/` | Layout, tratamento de falhas, rotas, histórico e composição do laboratório. `sectionTargets.ts` associa destinos a âncoras, dimensões e contornos. |
| `scene/` | Câmera ortográfica, gestos, projeção, GLB e métricas. Recebe alvos e callbacks. Não importa funcionalidades. |
| `features/` | `projects` controla o CRT, `about` o mural e `gallery` o varal. Mural e varal compartilham o contrato de `inspection`. |
| `shared/` | Elementos com uso em mais de um domínio, como os ícones, sem conhecimento de rotas ou regras da exposição. |
| `content/` | Leitura dos quatro JSON, validação independente com Zod e tipos derivados dos esquemas. |
| `styles/` | Tema Tailwind e CSS para o comportamento global, contornos SVG, perfurações do filme e tipografia do currículo. |

O ESLint restringe importações de `app` e `features` pela infraestrutura. A composição de controles e peças segue o uso real. Para adicionar um destino, defina a rota em `app/navigation`, conecte a geometria em `sectionTargets` e monte o conteúdo em `PortfolioScene`.

## Abertura e navegação

1. `main.tsx` monta `App`. A tela de carregamento bloqueia a interação enquanto o laboratório é preparado. O navegador revalida os JSON em paralelo com `cache: 'no-cache'`. `Promise.allSettled` preserva os resultados válidos. Se o mural falhar, a seção usa o perfil em HTML quando disponível.
2. `PortfolioScene` entra por `lazy`. O Fiber decodifica o modelo Meshopt com texturas KTX2. Após o primeiro quadro, a abertura aguarda o mural e o varal por até três segundos. Se a cena falhar, `Guard` libera a interface HTML sobre o pôster. Avisos de conteúdo aparecem na seção afetada.
3. O menu, os atalhos e as silhuetas enviam a mesma chave a `useNavigation`. O caminho identifica a seção. `history.state.project` e `history.state.inspect` preservam detalhes dentro dela. `useInspectionHistory` consome Escape antes do atalho global enquanto uma peça está aberta.
4. `useCameraFlight` interpola posição, alvo e zoom a partir do progresso atual. O enquadramento também define o limite do clique externo nas superfícies frontais. O CRT usa interseção com o vidro e converte UVs em coordenadas de tela.

## Toca-discos

A cena exibe o título e o autor por 2,5 segundos a cada início de faixa. O motor de áudio usa a ordem de SONGS para associar cada MP3 ao título e ao autor. A troca de faixa reinicia o temporizador. Levantar a agulha ou desmontar a cena cancela o aviso. `features/turntable` identifica o braço, a cápsula, o vinil e a fileira de discos da estante na malha de equipamentos do GLB. Cada quadro parte dos vértices originais para evitar desvios. Um plano sobre a base compensa a sombra pré-calculada do braço. Enquanto a música toca (com `prefers-reduced-motion` desativado), o vinil gira a 33⅓ RPM e a agulha avança do sulco externo ao interno conforme o progresso da faixa. O áudio entra com fade no pouso, suaviza ao levantar e continua ativo entre seções; acionar os discos abaixo avança a faixa e reposiciona a agulha. Ao parar e retornar ao descanso, o conjunto deixa de solicitar quadros.

## Inspeção e recursos

O CRT desenha uma textura de canvas e oferece os mesmos comandos em HTML para teclado e leitores de tela. O mural projeta as peças a partir de posições normalizadas. O varal agrupa as seis imagens em uma textura. Ao ampliar uma peça, a cena oculta o original e o HTML parte da posição projetada.

A Web Animations API permite reverter o voo sem reiniciá-lo. As provas e a tira recuperam as cores em 1,3 s. A tira sobrepõe o negativo ao positivo para preservar detalhes. Polaroids mantêm a cor. Com movimento reduzido, a inspeção usa um fade curto. O alvo recupera o foco ao reaparecer.

O Fiber mantém o GLB em cache. Ao desmontar, os módulos restauram índices compartilhados, liberam texturas e geometrias próprias e cancelam efeitos pendentes. O carregador encerra os workers KTX2 depois da decodificação. Com `frameloop="demand"`, câmera, gestos e texturas solicitam quadros apenas quando necessário. `window.probe` registra tempos de percurso e contagens do renderizador. Contagens de recursos não medem memória em bytes.
