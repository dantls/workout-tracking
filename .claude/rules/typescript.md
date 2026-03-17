---
paths:
  - "**/*.ts"
---

# TypeScript Rules

## Core Principles

- **ALWAYS** write TypeScript. Never use JavaScript under any circumstance.
- **NEVER** use `any`.
- **ALWAYS** prefer named exports over default exports, unless strictly necessary.

## Functions

- **ALWAYS** use arrow functions instead of conventional functions, unless strictly necessary.
- **ALWAYS** name functions as verbs.
- **ALWAYS** prefer early returns over deeply nested ifs.
- Prioritize higher-order functions over loops (map, filter, reduce, etc.).
- When receiving more than 2 parameters, **ALWAYS** receive an object.

## Naming

- **ALWAYS** prefer `interface` over `type`, unless strictly necessary.
- **ALWAYS** use kebab-case for file names (e.g. `./lib/auth-client.ts`), except for use cases (use PascalCase).
- **ALWAYS** use PascalCase for class names.
- **ALWAYS** use camelCase for variables, functions, and methods.

## Dates

- Use native `Date` and built-in `Intl` / ISO string methods for date manipulation and formatting.

## Zod

- **ALWAYS** use Zod v4.
- Always validate data with Zod in the best way possible. Example: use `z.url()`, `z.date()`, etc.
- **ALWAYS** use Zod ISO date validators instead of manual regex: `z.iso.date()` for dates (YYYY-MM-DD), `z.iso.datetime()` for ISO timestamps, `z.iso.time()` for times, and `z.iso.duration()` for durations.
