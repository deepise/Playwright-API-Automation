# Connecting the Atlassian MCP (Confluence) to Claude Code

The repo ships a project-scoped server definition in `.mcp.json` (Atlassian's hosted Rovo MCP server,
current `v2` endpoint), and `.claude/settings.json` pre-approves it for this project.

## One-time, per developer

1. Open the repo in VS Code and start Claude Code in the integrated terminal (`claude`).
2. Approve the project MCP server when prompted (it comes from `.mcp.json`).
3. Run `/mcp`, select **atlassian**, choose **Authenticate**, and finish the browser sign-in with
   your Atlassian account. Claude Code can then read only the Confluence spaces that account can read.
4. Verify: ask Claude Code *"Using the atlassian MCP, list the child pages of Confluence page <parentPageId>"*.
   Then try `/fetch-brd payments <parentPageId>` — it should print the page tree and requirement counts.

## BRD layout the framework expects
BRDs are **page trees**: a parent page (often just an overview) with child pages, grandchildren and
possibly folders, always referenced by **numeric page ID**. Put each module's parent page ID(s) in
`traceability/<module>.map.yaml › brd.roots`. Claude Code walks the whole tree and writes one snapshot per
page plus `_tree.json`. Archive/change-log/draft children are skipped by title
(`config/project.config.ts › brd.ignorePageTitlePatterns`); skip other branches with `excludePageIds`.

Alternative to the shared file (user scope, all repos):
```bash
claude mcp add --transport http atlassian https://mcp.atlassian.com/v2/mcp
```

## Things your Atlassian admin may need to do
- Enable the Rovo MCP server for your Atlassian Cloud site, and allow your Claude Code client if your
  site restricts which MCP clients can connect.
- If your network uses strict egress filtering, allow `mcp.atlassian.com` and your `*.atlassian.net` site.
- Confluence **Data Center/Server** (on-prem) is not served by Atlassian's hosted MCP. Use a self-hosted
  Confluence MCP server in `.mcp.json` instead, or rely on `npm run brd:fetch-rest` (REST + PAT).

## CI / headless runs
The hosted MCP's login is interactive, so pipelines don't use it. CI refreshes every module's page tree with
`ci/refresh-brds.sh` → `npm run brd:fetch-rest -- <module>` (Confluence REST v2 — pages plus
`direct-children` for child pages and folders, falling back to `children`; `CONFLUENCE_EMAIL` +
`CONFLUENCE_API_TOKEN` of a **read-only service account**), and Claude Code then works from those snapshots
(the `fetch-brd` skill falls back automatically when `CI=true`). Both paths write the same snapshot format,
so local and CI results are identical.

## Troubleshooting
| Symptom | Fix |
|---|---|
| `atlassian` missing from `/mcp` | Approve project servers; check `.mcp.json` is at the repo root; restart Claude Code |
| Auth loop / 401 | `/mcp` → atlassian → clear authentication, sign in again |
| Page found but empty / missing tables | Ask for the body as Markdown; complex macros may need the REST path |
| Child pages missing from `_tree.json` | Check the service account / your user can view them (restricted pages are invisible); check `ignorePageTitlePatterns` / `excludePageIds` |
| `brd:ingest` reports stale snapshots | A child page was deleted or moved out of the tree: review its requirements' tests, then delete the snapshot |
| Using the older `v1` endpoint | Atlassian is moving clients to `v2`; update the URL and re-authenticate |
