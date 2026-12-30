# Victor Costa — Portfólio

Portfólio interativo inspirado em uma câmara escura fotográfica, combinando um diorama 3D modelado no Blender com uma aplicação web em React. A navegação acontece pela exploração de objetos do cenário.

![Diorama interativo do portfólio de Victor Costa](docs/preview.png)

## A experiência

- **Computador CRT (`/projects`)** — terminal retrointerativo renderizado sobre o vidro curvo do monitor, com navegação por mouse, toque e teclado, descrição dos projetos, tecnologias e links externos.
- **Mural (`/about`)** — polaroids, nota de apresentação e leitor de currículo em A4 (com acesso ao PDF), ampliáveis diretamente a partir da parede.
- **Varal (`/gallery`)** — provas fotográficas e tira de filme em negativo que recuperam gradualmente as cores ao serem inspecionadas, remetendo ao processo de revelação.

## Destaques técnicos

- **Cena 3D otimizada para web:** iluminação e sombras pré-calculadas no Blender com materiais unlit (`MeshBasicMaterial`), geometria comprimida com Meshopt e texturas KTX2 (além de modo reduzido via `?quality=low`).
- **Renderização sob demanda:** `frameloop="demand"` no React Three Fiber, mantendo a GPU em repouso quando a cena está parada.
- **Silhuetas exatas sem redesenhar WebGL:** contornos interativos extraídos da malha 3D via Canvas 2D + Marching Squares subpixel, atualizados apenas após a órbita assentar.
- **Animações reversíveis e acessibilidade:** inspeção das peças com Web Animations API, navegação completa por teclado e rotas diretas, suporte a `prefers-reduced-motion` e modo estático de fallback caso o WebGL não esteja disponível.

## Stack

- **Interface:** React 19, TypeScript, Vite, Tailwind CSS v4
- **3D:** Three.js, React Three Fiber, Drei, Blender (bake + glTF/Meshopt/KTX2)
- **Qualidade e testes:** Zod, ESLint, Prettier, Vitest, Playwright

Detalhes da organização interna em [docs/architecture.md](docs/architecture.md).

## Executar localmente

```sh
npm ci
npm run dev
```

Outros comandos úteis:

- `npm run build` — valida tipos e gera o bundle estático em `dist/`
- `npm run preview` — pré-visualiza o build de produção
- `npm test` — executa testes unitários (Vitest) e de navegador (Playwright)
- `npm run lint` / `npm run typecheck` — verifica qualidade de código e tipos
