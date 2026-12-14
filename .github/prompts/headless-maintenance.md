Headless maintenance run. BRD page trees were refreshed via REST (do not use the Atlassian MCP).
1. Read config/project.config.ts, reports/spec-diff/spec-diff.json and `git status requirements`.
2. For each module (traceability/*.map.yaml, excluding _template) that has spec drift on its
   openApiTags, or changed/added/removed BRD pages or requirements, run /regen-module <module>.
3. Then run /review-drift tests/api and include its report in your summary.
Leave the baseline (contracts/) untouched. End with the CLAUDE.md summary.
