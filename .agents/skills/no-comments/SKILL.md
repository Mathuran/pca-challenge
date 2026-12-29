---
name: no-comments
description: Remove comments from the current changes and fix the code that needed them. Use before finishing a code change.
---

# No comments

Scope: the files the caller names, otherwise the current diff including untracked files.

Delete every comment except:

- License headers.
- Behavior forced by a dependency, platform or protocol we cannot change.
- Doc comments that define a public API contract.
- Links to an issue or spec that explains a constraint the code cannot express.
- Required directives such as `// @vitest-environment`.

When in doubt, delete. If a comment explains surprising code of our own, rename, extract or retype until the surprise is gone. If it states a constraint, encode it as a type, test or lint rule, then delete it.

Treat lint and type suppressions as bugs: fix the cause. Report what you deleted and anything left open.
