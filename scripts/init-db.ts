import fs from 'node:fs';
import path from 'node:path';
import { getPool } from '../src/lib/db';

async function main() {
  const schemaPath = path.join(process.cwd(), 'db', 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  const pool = getPool();

  try {
    await pool.query(sql);
    console.log('Database schema initialized successfully.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Failed to initialize database schema:', err);
  process.exit(1);
});
