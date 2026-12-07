import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _dbUnreachableUntil: number | undefined;
}

const TRANSIENT_IDLE_CODES = new Set([
  'ECONNRESET',
  'ETIMEDOUT',
  'EPIPE',
  '57P01',
  '57P02',
  '57P03',
]);

function isTransientIdleDisconnect(err: Error & { code?: string }): boolean {
  if (err.code && TRANSIENT_IDLE_CODES.has(err.code)) return true;
  const msg = err.message || '';
  return (
    msg.includes('Connection terminated unexpectedly') ||
    msg.includes('Connection terminated') ||
    msg.includes('terminating connection due to administrator command')
  );
}

export function markDatabaseUnreachable(cooldownMs = 30_000): void {
  global._dbUnreachableUntil = Date.now() + cooldownMs;
}

export function isDatabaseTemporarilyUnreachable(): boolean {
  return Boolean(global._dbUnreachableUntil && Date.now() < global._dbUnreachableUntil);
}

function hasDiscreteSqlConfig(): boolean {
  return Boolean(
    process.env.SQL_HOST?.trim() &&
      process.env.SQL_USER?.trim() &&
      process.env.SQL_DB_NAME?.trim()
  );
}

function getValidPostgresConnectionString(): string | undefined {
  const raw = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim();
  if (!raw || !/^postgres(?:ql)?:\/\//i.test(raw)) {
    return undefined;
  }
  try {
    const parsed = new URL(raw);
    return parsed.hostname ? raw : undefined;
  } catch {
    return undefined;
  }
}

export function isDatabaseConnectionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  const code = e.code || e.cause?.code || '';
  const msg = `${e.message || ''} ${e.cause?.message || ''}`.toLowerCase();
  return (
    ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET', '28P01', '3D000', '57P01', '57P03'].includes(
      code
    ) ||
    msg.includes('connect econnrefused') ||
    msg.includes('timeout expired') ||
    msg.includes('connection terminated') ||
    msg.includes('getaddrinfo enotfound') ||
    msg.includes('password authentication failed') ||
    msg.includes('does not exist')
  );
}

export function isDatabaseConfigured(): boolean {
  return hasDiscreteSqlConfig() || Boolean(getValidPostgresConnectionString());
}

export const createPool = () => {
  if (!global._postgresPool) {
    const discrete = hasDiscreteSqlConfig();
    const connectionString = discrete ? undefined : getValidPostgresConnectionString();
    const useSsl =
      process.env.SQL_SSL === 'true' ||
      Boolean(
        connectionString &&
          !connectionString.includes('localhost') &&
          !connectionString.includes('127.0.0.1')
      );
    const parsedPort = process.env.SQL_PORT ? Number(process.env.SQL_PORT) : NaN;
    const timeoutMs = process.env.VERCEL ? 3000 : 6000;

    global._postgresPool = new Pool({
      ...(connectionString
        ? { connectionString }
        : {
            host: process.env.SQL_HOST,
            user: process.env.SQL_USER,
            password: process.env.SQL_PASSWORD,
            database: process.env.SQL_DB_NAME,
            ...(Number.isFinite(parsedPort) && parsedPort > 0 ? { port: parsedPort } : {}),
          }),
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
      max: 5,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: timeoutMs,
      statement_timeout: timeoutMs,
      allowExitOnIdle: true,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    global._postgresPool.on('error', (err: Error & { code?: string }) => {
      // Cloud SQL scale-to-zero / proxy idle timeouts routinely close idle sockets;
      // pg.Pool automatically evicts the closed client and reconnects on the next query.
      if (isTransientIdleDisconnect(err)) {
        return;
      }
      console.warn('SQL pool client reset:', err.message);
    });
  }
  return global._postgresPool;
};

type DbInstance = ReturnType<typeof drizzle<typeof schema>>;

let _dbInstance: DbInstance | null = null;

export function getDb(): DbInstance {
  if (!_dbInstance) {
    _dbInstance = drizzle(createPool(), { schema });
  }
  return _dbInstance;
}

export const db: DbInstance = new Proxy({} as DbInstance, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
