import { getPool } from '../src/lib/db';
import { discoverAndStoreJobs } from '../src/lib/discovery';

async function main() {
  const pool = getPool();
  try {
    const result = await discoverAndStoreJobs();
    console.log(
      `Discovery complete. Checked ${result.checked} matching roles, inserted ${result.inserted} new draft(s).`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Job discovery worker failed:', err);
  process.exit(1);
});
