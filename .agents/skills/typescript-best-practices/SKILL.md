---
name: typescript-best-practices
description: TypeScript rules for this repo. Use when writing or reviewing any .ts or .tsx file.
---

# TypeScript best practices

- Model variants as discriminated unions with a `kind` field. No bags of optional fields.
- Make illegal states unrepresentable: `[T, ...T[]]` for non-empty, start plus duration for a range.
- Strengthen a type only where the loose one forces a `!`, a cast or an impossible-case throw.
- External data is `unknown`. Parse it once at the boundary with Zod and use `z.infer`. Trust the type inside.
- Brand primitives that can be confused, using `z.string().brand<'UserId'>()`.
- No `as`. Use `satisfies` to check a literal without widening it.
- Narrow by discriminant, then `in`, then `typeof` or `instanceof`, then a type guard that really verifies.
- End switches on unions with `const exhaustive: never = value`.
- Derive types with `Pick`, `Omit`, `ReturnType`, `Awaited` and `typeof` before declaring new ones.
- Pass an object once a function takes more than two arguments, or two of the same type.
- Test behavior through public interfaces. Mock only what cannot run locally.
