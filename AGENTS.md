# Guia de manutenção

O portfólio combina uma câmara escura modelada no Blender com uma aplicação React. Preserve a identidade de Victor Costa, a iluminação vermelha com sombras frias, a legibilidade e a interação direta com os objetos.

Consulte o [README](README.md) para executar e explorar o site, a [arquitetura](docs/architecture.md) para entender os módulos e o [fluxo de trabalho com agentes](docs/ai-workflow.md) para conhecer decisões de desenvolvimento.

## Antes de editar

- Confira o estado do Git e limite as mudanças ao pedido. Preserve o trabalho em andamento, as mídias e os arquivos de produção.
- Prefira a solução mais simples que atende ao requisito. Evite abstrações prematuras e justifique novas dependências.
- Reproduza falhas antes de corrigi-las. Antes de refatorar, registre o comportamento atual e cubra os fluxos afetados com testes.
- Use npm e preserve o `package-lock.json`. Os modelos exportados estão em `public/`. Mantenha `blender/` e `lab/` fora do Git e do build.
- Execute as verificações rotineiras sem interromper o trabalho. Respeite os pontos de aprovação definidos para a tarefa. Confirme com Victor antes de fazer commit, publicar ou executar operações destrutivas.

## O que preservar

- A abertura bloqueia a interação durante o preparo da cena. Mantenha o indicador de progresso e a alternativa em HTML sobre o pôster se o 3D falhar.
- Na sala, a câmera ortográfica permite giro limitado, deslocamento e zoom. Mantenha as silhuetas alinhadas após mudança de ângulo ou tamanho. O toque deve alcançar as extremidades dos objetos e manter uma área mínima de 44 × 44 px CSS.
- O CRT (`/projects`) apresenta os projetos no vidro do monitor. Mantenha as ações do canvas e os controles HTML equivalentes.
- O mural (`/about`) reúne polaroids coloridas, nota e currículo. Reserve a revelação de 1,3 s para as três provas e a tira de filme do varal (`/gallery`). Respeite `prefers-reduced-motion`.
- Preserve rotas diretas, recarga, histórico, foco visível e retorno por teclado, botão e clique externo. Fechar uma peça ampliada deve devolver o visitante à seção de origem.
- Mantenha os quatro JSON independentes. Valide cada contrato em `src/content/` e preserve as seções disponíveis quando um arquivo falhar. Edite textos, imagens e links em `public/content/` e `public/media/`. Use apenas conteúdo autorizado e dados reais.

## Organização do código

| Diretório | Responsabilidade |
| --- | --- |
| `src/app/` | Composição da sala, layout, navegação, âncoras e tratamento de falhas |
| `src/scene/` | Câmera, projeção, gestos, carregamento do modelo e métricas |
| `src/features/` | Terminal, mural, galeria e inspeção compartilhada das peças |
| `src/content/` | Leitura, validação com Zod e tipos dos dados |
| `src/shared/` | Elementos reutilizáveis sem regras de domínio |
| `src/styles/` | Tema e estilos globais ou específicos da renderização |

- Preserve os contratos públicos entre módulos. Evite dependências circulares e lógica duplicada. Mantenha `scene/` e `shared/` independentes de `app/` e `features/`.
- Use TypeScript estrito. Justifique qualquer uso de `any` ou supressão de verificações. Prefira funções puras para cálculos, retornos antecipados e constantes nomeadas para valores não triviais.
- Use nomes descritivos em inglês, PascalCase para componentes e tipos, camelCase para funções e variáveis e o prefixo `use` para hooks.
- Como referência de revisão, considere 25 linhas por função, 50 por hook ou cálculo gráfico, 80 por componente e 200 por arquivo. Divida por responsabilidade quando isso melhorar a leitura, os testes ou a manutenção.
- Prefira Tailwind para layout, espaçamento e estados. Reserve CSS para o tema, o comportamento global e detalhes como silhuetas SVG, perfurações do filme e impressão do currículo.
- Use TSDoc conciso em português quando a câmera, a animação, a renderização ou o ciclo de vida dos recursos exigirem contexto. Explique o motivo de uma restrição e os efeitos colaterais relevantes. Evite repetir o código.

## Cena e desempenho

Use `frameloop="demand"` e solicite quadros quando gestos, câmera ou texturas mudarem. Cancele animações e listeners ao desmontar. Libere recursos criados pelo componente e preserve os recursos compartilhados do GLB.

Ao alterar o modelo, confira as âncoras, os materiais sem iluminação dinâmica, as texturas KTX2 e as versões de 512 e 1024. Compare o resultado no navegador com a referência visual. Mantenha o conteúdo editorial separado das texturas pré-calculadas.

## Verificação e entrega

- **Código** — Execute `npm run typecheck`, `npm run lint`, `npm run format:check` e `npm test`. O build é obrigatório e já faz parte de `npm test`, que roda os testes unitários e depois `npm run test:e2e`. Essa etapa executa `npm run build` antes dos testes no Chrome instalado.
- **Somente documentação** — Confira links, caminhos, comandos e coerência com a implementação.

Para mudanças na interação, teste mouse, teclado e toque a partir de 320 px, inclusive nas bordas dos objetos. Verifique retorno, foco, histórico e movimento reduzido. Compare capturas e métricas no mesmo navegador, viewport, DPR e modo de qualidade. Diferencie emulação de aparelho físico e confira o repouso da cena após o movimento.

Atualize o README e a arquitetura se o comportamento mudar. Na entrega, informe o que mudou, o que foi verificado e as limitações restantes. Guarde o histórico de decisões fora deste guia.
