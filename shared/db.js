import pg from 'pg';
import { config } from './config.js';

// BIGINT (OID 20) trả về dạng số cho dễ đọc; id trong bài nhỏ, không vượt Number.MAX_SAFE_INTEGER.
pg.types.setTypeParser(20, (v) => Number(v));

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });
pool.on('error', (err) => console.error('pg pool error', err.message));

// Một transaction phải chạy trọn trên MỘT client lấy từ pool.connect().
// Gọi pool.query rải rác thì BEGIN và COMMIT có thể rơi vào hai kết nối khác nhau.
export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
