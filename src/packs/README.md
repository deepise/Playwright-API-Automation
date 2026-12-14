# Domain packs

A pack adds domain conventions on top of the application-agnostic core. Activate it in
`config/project.config.ts › packs`; the core picks up its masking rules, formats and leak patterns
automatically, and CLAUDE.md imports its `RULES.md` for Claude Code.

| Pack | What it adds |
|---|---|
| `banking` | money in integer minor units, `toEqualMoney` / `expectBalanceDelta` / `expectConserved`, IBAN/IFSC/decimal formats, PAN/account masking, banking rules for Claude Code, reference examples |

## Creating a pack (e.g. `ecommerce`, `healthcare`, `insurance`)
1. `src/packs/<name>/index.ts` exporting a `DomainPack` (see `types.ts`): sensitiveKeys, maskPatterns,
   formats, leakPatterns, rulesFile.
2. Optional helpers (`assertions.ts` with an `expect.extend`, builders, settings schema for
   `env.packSettings.<name>`).
3. `RULES.md` with domain rules for Claude Code, and add `@src/packs/<name>/RULES.md` to CLAUDE.md.
4. Register it in `src/packs/index.ts`; merge its matchers in `src/app/expect.ts`.
