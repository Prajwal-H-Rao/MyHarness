# Coding instructions

- Read `Antislop.md` and the relevant skill in `.github/skills/` before changing UI.
- Keep each workspace feature in its own `apps/harness/src/features/<feature>/` module; keep source files under 300 lines by extracting cohesive components or styles.
- Put feature-specific types in that feature's `types/` directory; share UI primitives through the installed `@prajwalrao/me-wi` package.
- Keep GitHub navigation limited to a repository tree until a backend is chosen.
- Treat provider, run, repository, terminal, document, memory, MCP, and browser data as local UI state. Do not imply that external actions have executed without a connected runtime.
- Add readable documentation and Jest coverage for new behavior; run `npm run test:ci`, `npm run typecheck`, and `npm run build`.
- Preserve accessible names, keyboard interaction, focus visibility, responsive layouts, and reduced-motion support.
