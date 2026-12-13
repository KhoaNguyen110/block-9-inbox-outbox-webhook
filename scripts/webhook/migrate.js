import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { config } from '../../webhook/shared/config.js';
import { tx } from '../../webhook/shared/db.js';

export async function migrate() {
  const admin = new pg.Client({ connectionString: process.env.WEBHOOK_ADMIN_DATABASE_URL || 'postgres://webhook_admin:local-lab-admin@127.0.0.1:55433/postgres' });
  await admin.connect();
  try {
    // Fixed lab identifiers only. Runtime services never receive admin credentials from this module.
    for (const side of ['sender', 'receiver']) {
      const role = `webhook_${side}`;
      if (!(await admin.query('SELECT 1 FROM pg_roles WHERE rolname=$1', [role])).rowCount) {
        await admin.query(`CREATE ROLE ${role} LOGIN PASSWORD 'local-lab-${side}'`);
      }
      if (!(await admin.query('SELECT 1 FROM pg_database WHERE datname=$1', [role])).rowCount) {
        await admin.query(`CREATE DATABASE ${role} OWNER ${role}`);
      }
      await admin.query(`REVOKE CONNECT ON DATABASE ${role} FROM PUBLIC`);
    }
  } finally { await admin.end(); }
  for (const [side, connectionString] of [['sender', config.senderDb], ['receiver', config.receiverDb]]) {
    const pool = new pg.Pool({ connectionString });
    try {
      await tx(pool, async (client) => {
        await client.query(await readFile(new URL(`../../webhook/db/${side}.sql`, import.meta.url), 'utf8'));
        if (side === 'sender') await client.query(await readFile(new URL('../../webhook/db/fixture.sql', import.meta.url), 'utf8'));
      });
    } finally { await pool.end(); }
  }
}
