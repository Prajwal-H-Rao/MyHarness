# Coding instructions

- Read `Antislop.md` and the relevant skill in `.github/skills/` before changing UI.
- Keep each workspace feature in its own `src/features/<feature>/` module.
- Put feature-specific types in that feature's `types/` directory; share UI primitives through the installed `@prajwalrao/me-wi` package.
- Keep GitHub navigation limited to a repository tree until a backend is chosen.
- Treat provider, run, repository, and terminal data as local UI state. Do not imply that agents have executed without a connected runtime.
- Add Jest coverage for new behavior and run `npm run test:ci`, `npm run typecheck`, and `npm run build`.
- Preserve accessible names, keyboard interaction, focus visibility, responsive layouts, and reduced-motion support.
