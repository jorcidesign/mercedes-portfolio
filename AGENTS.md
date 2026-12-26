# AGENTS.md — mercedes-portfolio

Fuente única de reglas para agentes de IA (Claude Code, Gemini CLI, Antigravity, OpenCode, Codex, Cursor).
Si otro archivo de reglas contradice este, gana este.

## 1. Proyecto

Portafolio oficial de **Mercedes Astorima** (`https://mercedesastorima.com`), especialista en maquillaje profesional (novias, social, editorial) y estilismo en Lima, Perú.

Prioridades, en orden:
1. **SEO y rendimiento**: HTML estático completo desde SSG (Astro), Core Web Vitals, imágenes optimizadas (Cloudinary `f_auto,q_auto,w_*` + `srcset` + LQIP + skeleton loading anti-CLS).
2. **Accesibilidad**: `prefers-reduced-motion`, semántica HTML (un único `<h1>` por página), contraste AA, navegación por teclado y texto visible aunque JS falle.
3. **Experiencia creativa y motion**: transiciones editoriales fluidas (`swup` + `TransitionManager` + `GhostManager`), `lenis`, `HeroIntro` (cortina + Canvas 2D + SVG signature + WebGL displacement), `ScrollOrchestrator` y `CustomCursor`.
4. **Contenido desacoplado**: Astro Content Collections (`src/content/` + `src/content.config.ts` validado con Zod).

Idioma del sitio: `es` (`lang="es"`, `og:locale="es_PE"`).
Código, commits e identificadores en inglés. Comunicación con el usuario en español.

## 2. Stack

- **Framework**: Astro 7 (`output: 'static'`), TypeScript `strict`
- **Estilos**: CSS modular con Design Tokens (`src/styles/tokens/`) + scoped CSS de Astro (sin Tailwind en esta migración para mantener paridad 1:1)
- **UI cliente**: Custom Elements nativos (`<c-*>`) sin frameworks de UI pesados (sin React/Vue/Svelte)
- **Estado reactivo**: `nanostores` (`atom`, `computed`)
- **Navegación SPA-like**: `swup` (`@swup/preload-plugin`, `@swup/head-plugin`, `@swup/scripts-plugin`)
- **Scroll y animación**: `lenis` + `ScrollOrchestrator` (galería horizontal en `/work/:slug`) + `rAF` / CSS transitions
- **Gráficos y media**: WebGL nativo (`HeroCanvas`), Canvas 2D (`HeroTextCanvas`), SVG mask (`SignatureDraw`), Cloudinary (`src/utils/cloudinary.ts`)
- **Contenido**: Astro Content Collections (`src/content.config.ts` + Zod) con JSON
- **SEO**: `@astrojs/sitemap`, canonical, Open Graph, Twitter Cards, JSON-LD (`Person`/`LocalBusiness`, `Service`, `CreativeWork`)
- **Contacto**: Web3Forms vía `PUBLIC_WEB3FORMS_ACCESS_KEY`
- **Gestor**: `pnpm`. Node >= 22

## 3. Comandos

```bash
pnpm dev        # servidor de desarrollo
pnpm build      # build estático (valida Content Collections + sitemap)
pnpm preview    # previsualización local de dist/
pnpm typecheck  # astro check (TypeScript + plantillas .astro)
pnpm check      # typecheck + build (obligatorio antes de dar algo por terminado)
```

## 4. Arquitectura (alineada con lizzartagency)

Patrón central: **1 componente interactivo = `Name.astro` (SSR/HTML) + `Name.ts` (Custom Element `<c-*>`)**.

```text
src/
├── pages/        rutas Astro (/, /work, /work/[slug], /about, /services, /contact, /404). Sin lógica cliente pesada.
├── layouts/      Layout.astro: shell HTML lang="es", SEO/OG/JSON-LD, fuentes y singletons persistentes.
├── components/
│   ├── BasePage.ts   clase base HTMLElement para páginas (onEnter, onLeave, cleanup)
│   ├── atoms/        ResponsiveImage (skeleton + LQIP + parallax), ParallaxTitle, SignatureDraw, CustomCursor, HeroCanvas, HeroTextCanvas, etc.
│   ├── molecules/    WorkCard, ServiceCard, ContactForm, LogoCurtain, NextWork, etc.
│   └── organisms/    HeaderGlobal, NavDrawer, Footer, HeroIntro, HeroMain, WorkGalleryHome/Section/Scroll, ServiceStack
├── core/         singletons transversales: router (Swup), scroll (Lenis), ScrollOrchestrator, GhostManager, TransitionManager
├── stores/       estado reactivo ligero con nanostores (theme, router)
├── content/      DATOS (works, services, about, site) validados con src/content.config.ts
├── styles/       main.css, tokens/ (_colors, _typography, _spacing, _layout, _animation, _breakpoints), base/
└── utils/        funciones puras (cloudinary.ts, etc.)
```

Reglas de organización:
- Las páginas deben renderizar **todo el texto, imágenes base y enlaces en HTML estático**. Prohibido bloquear la navegación con `new Image()` preload gates antes de revelar una página.
- Toda imagen remota de Cloudinary pasa por `src/utils/cloudinary.ts` (`f_auto,q_auto,w_*`, `srcset`, `sizes`, LQIP) y usa `aspect-ratio` reservado + skeleton shimmer.
- En `HeroIntro` y cualquier canvas/WebGL: limitar DPR entre `1` y `2` y limpiar `rAF`, listeners y recursos al salir de la página.
- No inventar clientes, métricas, testimonios, precios ni copy definitivo de marca: usar `TODO(jorge)`.

## 5. Reglas de código

- TypeScript estricto: sin `any`, sin `as` injustificado.
- Exports nombrados en módulos `.ts`.
- Aliases en `tsconfig.json`: `@/*`, `@components/*`, `@core/*`, `@stores/*`, `@utils/*`, `@styles/*`, `@layouts/*`.
- No leer ni imprimir `.env*`, claves ni tokens.
- No dejar `console.log` de depuración olvidados en código de producción.

## 6. Accesibilidad, SEO y Rendimiento

- Un solo `<h1>` por página; todo texto visible existe en HTML aunque JS falle.
- Respetar `prefers-reduced-motion` en `HeroIntro`, skeleton shimmer, `GhostManager`, parallax y `lenis`.
- Cada página define `<title>`, `<meta name="description">`, `canonical`, Open Graph, Twitter Card, JSON-LD y entrada automática en sitemap.
- Mantener la meta etiqueta `google-site-verification` existente en `Layout.astro`.
- Imagen LCP above-the-fold con `loading="eager"` y `fetchpriority="high"`; resto `loading="lazy"` y `decoding="async"`.

## 7. Git

- Rama base de trabajo actual: `feat/astro-migration` (creada desde `version-solo-front-sin-cms`).
- Ramas: `feat/<alcance>-<desc>`, `fix/…`, `content/<slug>`, `refactor/…`, `chore/…`.
- Commits: Conventional Commits (`feat(images): add cloudinary srcset and skeleton`).
- Prohibido: push a `main`, `push --force`, `reset --hard`, reescribir historia compartida.
- Nunca commitear `references/` ni `.env*`.

## 8. Antes de decir "listo"

1. Corre `pnpm check` y reporta el resultado exacto.
2. Verifica que `dist/` contiene HTML completo (`lang="es"`, `<title>`, `<h1>`, OG, canonical, sitemap).
3. Verifica que no haya `TODO` sin dueño (`TODO(jorge)`), ni `console.log` olvidados, ni restos de `VITE_`/`walkway.js`.
4. No dejes cambios fuera de alcance.
