# requirements/

```
requirements/
  brd/<module>/<pageId>.md               ← one snapshot per Confluence page of the module's BRD tree
                                            (front-matter + Markdown), written by Claude Code via the
                                            Atlassian MCP, or by `npm run brd:fetch-rest -- <module>` in CI
  brd/<module>/_tree.json                ← the page hierarchy: parent/child, depth, titles, folders, skipped pages
  <module>/<pageId>.requirements.json    ← extracted requirements per page (npm run brd:ingest)
```

A module's BRD = the parent page(s) in `traceability/<module>.map.yaml › brd.roots` and all descendants.
Files are flat by page ID so moving a page in Confluence doesn't break anything; the tree is in `_tree.json`.

Snapshot front-matter (required): `pageId, title, spaceKey, version, url, fetchedAt, source, module,
parentId, rootPageId, ancestors, childCount`. Complete examples: `tests/_framework/fixtures/brd-tree/`.

Requirement IDs: explicit IDs from the BRD are kept (patterns in `config/project.config.ts › brd.idPatterns`).
Items without one get `DRV-<pageId>-<section-slug>-<n>` – unique across the tree, stable unless the
section is renamed or items are reordered. Ask the BA team to add explicit IDs to requirements you rely on.
