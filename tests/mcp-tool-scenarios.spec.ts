import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterEach, describe, expect, it } from 'vitest';

import { startGateway, stopAllGateways } from './helpers/gateway-harness.js';

type HttpStatusScenario = {
  id: string;
  kind: 'http_status';
  authorization: string | null;
  expectStatus: number;
};

type ListToolsScenario = {
  id: string;
  kind: 'list_tools';
  token: string;
  expectToolNames: string[];
};

type CallToolScenario = {
  id: string;
  kind: 'call_tool';
  token: string;
  tool: string;
  arguments: Record<string, string | number>;
  expectIsError?: boolean;
  textMustContain?: string[];
};

type GatewayScenario = HttpStatusScenario | ListToolsScenario | CallToolScenario;

async function loadScenarios(): Promise<GatewayScenario[]> {
  const content = await readFile(path.resolve('evals/datasets/mcp-tool-scenarios.jsonl'), 'utf8');
  return content.trim().split('\n').map((line) => JSON.parse(line) as GatewayScenario);
}

function textFromToolResult(result: unknown): string {
  const payload = result as { content?: Array<{ type: string; text?: string }> };
  return (payload.content ?? [])
    .filter((part) => part.type === 'text' && part.text)
    .map((part) => part.text)
    .join('\n');
}

async function withMcpClient(token: string, url: string, run: (client: Client) => Promise<void>) {
  const client = new Client({ name: 'gateway-scenario-test', version: '0.1.0' });
  const transport = new StreamableHTTPClientTransport(new URL(url), {
    requestInit: { headers: { authorization: `Bearer ${token}` } }
  });
  await client.connect(transport);
  try {
    await run(client);
  } finally {
    await client.close();
  }
}

const scenarios = await loadScenarios();

afterEach(async () => {
  await stopAllGateways();
});

describe('MCP gateway scenarios (inventory dataset)', () => {
  for (const scenario of scenarios) {
    it(scenario.id, async () => {
      const url = await startGateway();

      if (scenario.kind === 'http_status') {
        const headers: Record<string, string> = { 'content-type': 'application/json' };
        if (scenario.authorization) headers.authorization = scenario.authorization;
        const response = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })
        });
        expect(response.status).toBe(scenario.expectStatus);
        return;
      }

      await withMcpClient(scenario.token, url, async (client) => {
        if (scenario.kind === 'list_tools') {
          const { tools } = await client.listTools();
          expect(tools.map((tool) => tool.name).sort()).toEqual([...scenario.expectToolNames].sort());
          return;
        }

        const result = await client.callTool({
          name: scenario.tool,
          arguments: scenario.arguments
        });
        expect(Boolean((result as { isError?: boolean }).isError)).toBe(Boolean(scenario.expectIsError));
        const text = textFromToolResult(result);
        for (const fragment of scenario.textMustContain ?? []) {
          expect(text).toContain(fragment);
        }
      });
    });
  }
});