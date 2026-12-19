import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { isVercelRuntime, requireEnv } from './env';

declare global {
  // eslint-disable-next-line no-var
  var __veriflowPgPool: Pool | undefined;
}

export function isDirectSupabaseIpv6Url(connectionString: string): boolean {
  try {
    const parsed = new URL(connectionString);
    return /^db\.[a-z0-9]+\.supabase\.co$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

export function getPool(): Pool {
  if (!global.__veriflowPgPool) {
    const connectionString = requireEnv('DATABASE_URL');
    const isLocal =
      connectionString.includes('localhost') ||
      connectionString.includes('127.0.0.1');
    const serverless = isVercelRuntime();

    const pool = new Pool({
      connectionString,
      max: serverless ? 3 : 10,
      idleTimeoutMillis: serverless ? 10_000 : 30_000,
      connectionTimeoutMillis: 8_000,
      allowExitOnIdle: serverless,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    });

    // Prevent unhandled 'error' events when Supabase pooler recycles idle connections
    pool.on('error', () => {
      // pg automatically discards the broken idle client and opens a fresh one next query
    });

    global.__veriflowPgPool = pool;
  }
  return global.__veriflowPgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  const pool = getPool();
  return pool.query<T>(text, params);
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
