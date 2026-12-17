import { getPool } from '../src/lib/db';
import { syncGmailReplies } from '../src/lib/replies';

async function main() {
  const pool = getPool();
  try {
    const result = await syncGmailReplies();
    console.log(
      `Checked ${result.checkedMessages} recent inbox email(s). Detected ${result.matchedReplies} new reply(ies)${
        result.companies.length > 0 ? `: ${result.companies.join(', ')}` : '.'
      }`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Reply sync failed:', err);
  process.exit(1);
});
