import type { AddressInfo } from 'node:net';

import { createApp, type AppOptions } from '../../src/app.js';
import { TokenAuthorizer } from '../../src/security/auth.js';
import { FixedWindowRateLimiter } from '../../src/security/rate-limiter.js';

const defaultAuthorizer = () =>
  new TokenAuthorizer([
    { token: 'synthetic-reader-token', subject: 'reader', scopes: ['inventory:read'] },
    { token: 'synthetic-operator-token', subject: 'operator', scopes: ['inventory:read', 'restock:draft'] }
  ]);

export type GatewayHarnessOptions = Partial<AppOptions>;

const servers: Array<ReturnType<ReturnType<typeof createApp>['listen']>> = [];

export async function startGateway(options: GatewayHarnessOptions = {}): Promise<string> {
  const app = createApp({
    authorizer: options.authorizer ?? defaultAuthorizer(),
    auditSink: options.auditSink ?? (() => undefined),
    rateLimiter: options.rateLimiter
  });
  const server = app.listen(0, '127.0.0.1');
  servers.push(server);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}/mcp`;
}

export async function stopAllGateways(): Promise<void> {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        })
    )
  );
}

export { defaultAuthorizer, FixedWindowRateLimiter, TokenAuthorizer };