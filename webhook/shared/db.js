import pg from 'pg';
pg.types.setTypeParser(20, Number);
export function database(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 8 });
  pool.on('error', (error) => console.error(JSON.stringify({ event: 'db_error', detail: error.message })));
  return pool;
}
// BEGIN, all writes and COMMIT always use the SAME client from pool.connect().
export async function tx(pool, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally { client.release(); }
}
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
