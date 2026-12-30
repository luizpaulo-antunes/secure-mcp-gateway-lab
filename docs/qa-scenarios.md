# QA scenarios — Secure MCP Gateway Lab

Streamable HTTP **MCP gateway** over synthetic inventory (`SKU-1001`, `SKU-1002`). Tokens are local fixtures only.

| Token | Scopes |
| --- | --- |
| `synthetic-reader-token` | `inventory:read` |
| `synthetic-operator-token` | `inventory:read`, `restock:draft` |

## Automated layers

```bash
npm run test:unit   # vitest run tests/security.spec.ts
npm run test:mcp    # integration + JSONL scenario matrix
npm run test:all    # typecheck + full vitest
```

## MCP scenario matrix (`evals/datasets/mcp-tool-scenarios.jsonl`)

- `401` without bearer token
- Inventory read happy paths and missing SKU
- Invalid SKU / quantity validation
- Reader denied on `create_restock_draft`
- Operator allowed draft with `requiresHumanApproval`

## Manual gateway

```bash
export MCP_READER_TOKEN='local-reader-value'
export MCP_OPERATOR_TOKEN='local-operator-value'
npm start
```

Default endpoint: `http://127.0.0.1:3200/mcp`.