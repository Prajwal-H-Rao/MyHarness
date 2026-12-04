---
name: ponytail
description: Keep code changes small, complete, and validated.
---

# Ponytail

Use the smallest complete change that fits the existing project. Read the affected code first, reuse installed components and patterns, and avoid speculative abstractions.

- Include related callers, types, docs, and tests; do not broaden the task.
- Keep validation and error reporting at trust boundaries.
- Add focused tests for new behavior and run the narrowest relevant checks.
- State what was intentionally left out and any known limits.

Adapted for this repository from [DietrichGebert/ponytail](https://github.com/dietrichgebert/ponytail).
