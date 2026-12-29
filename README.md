# pca-challenge

Card reconciliation for a three-store dealer group. TanStack Start on Cloudflare Workers, with a local D1 database.

Needs Node 22.18 or newer and pnpm 12. No account is needed.

```bash
pnpm install
```

```bash
pnpm db:migrate
```

```bash
pnpm dev
```

Open http://localhost:3000 and load the five files in `build-excercise/week1`, then the five in `week2`.

- [What the app does, and the decisions behind it](build-excercise/README.md)
- [The brief](build-excercise/BRIEF.md)

Commands, layout and coding rules are in [AGENTS.md](AGENTS.md).
