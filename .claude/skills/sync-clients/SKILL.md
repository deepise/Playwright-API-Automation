---
name: sync-clients
description: Align the typed API clients in src/app/clients with the current OpenAPI endpoint index (paths, methods, operationIds, types).
argument-hint: [domain | OpenAPI tag]  (all when empty)
disable-model-invocation: true
---

Sync API clients for: $ARGUMENTS

1. `npm run spec:fetch`; list operations with `npm run spec:endpoint -- --tag=<Tag> --live`.
2. Optionally regenerate types: `npm run spec:types` (writes `src/generated/openapi.d.ts`) and use them
   for request/response types instead of hand-written interfaces.
3. For each operation ensure `src/app/clients/<domain>/<domain>.client.ts` has exactly one method named after
   the operationId (camelCase), using the OpenAPI path TEMPLATE + pathParams, a `defaultAuth` override only
   if it differs from `env.auth.default`, and `idempotencyKey` for state-creating POSTs when the API
   supports it. Follow the conventions in `src/app/clients/_example/example.client.ts`. Register new
   clients in `src/app/clients/index.ts` (keep `example`). Add any new domain to
   `config/project.config.ts › tags.domains`.
4. Do not delete a method still used by a spec; mark it `/** @deprecated removed from spec vX */` and report.
5. `npm run typecheck`. Summarise added / changed / deprecated methods.
