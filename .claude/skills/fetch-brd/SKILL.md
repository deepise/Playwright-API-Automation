---
name: fetch-brd
description: Fetch a module's BRD page tree (parent page + all child pages) from Confluence via the Atlassian MCP, snapshot every page into requirements/brd and extract requirements. Used by the other test-generation skills.
argument-hint: <module> [root page id ...] [child page id or section to focus on]
---

Fetch BRD for: $ARGUMENTS

1. Parse the arguments as `<module> [root page id ...] [focus]`. Page IDs are numeric. If no root IDs
   are given, read `traceability/<module>.map.yaml › brd` (roots + options + extra pages). If neither
   exists, stop and ask for the parent page ID.
2. Using the `atlassian` MCP server, walk each root's page tree exactly as described in CLAUDE.md
   ("Fetching a BRD (Confluence page tree)"): every page → `requirements/brd/<module>/<pageId>.md` with
   the full front-matter (parentId, rootPageId, ancestors, childCount), then `_tree.json`.
   Overwrite a page snapshot only if its version changed; always rewrite `_tree.json`.
3. Run `npm run brd:ingest -- <module>`.
4. Report:
   - the tree (indented titles with page IDs and versions; mark skipped and folder nodes),
   - requirement counts per page (explicit vs derived) and parser warnings,
   - Δ lines (added / removed / reworded requirement IDs per page),
   - IDs duplicated across pages, stale snapshots, pages missing a snapshot,
   - if a focus (child page ID/title or section heading) was given: the requirement IDs in it.

If the MCP server is not connected or authentication fails:
- interactive session → stop and say so (see docs/ATLASSIAN_MCP_SETUP.md);
- headless CI run (env `CI=true`) → use the existing snapshots (CI refreshes them via
  `npm run brd:fetch-rest -- <module>` before invoking you), run steps 3–4, and state that REST snapshots were used.
