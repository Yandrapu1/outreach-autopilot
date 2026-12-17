import { getPool, type Lead } from '../src/lib/db';
import { sendPlainEmail } from '../src/lib/mailer';
import { buildDeterministicDraft } from '../src/lib/templates';

const BATCH_CAP = 5;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const dailyLimit = Math.max(1, Number(process.env.DAILY_EMAIL_LIMIT || 18));
  const pool = getPool();

  try {
    const countRes = await pool.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM email_logs
       WHERE event_type IN ('initial_sent', 'followup_sent')
         AND created_at >= NOW() - INTERVAL '24 hours'`
    );

    const sentLast24h = countRes.rows[0]?.cnt ?? 0;
    const remaining = Math.max(0, dailyLimit - sentLast24h);

    if (remaining === 0) {
      console.log(`Daily limit (${dailyLimit}) already reached. Skipping batch.`);
      return;
    }

    const batchSize = Math.min(BATCH_CAP, remaining);
    const leadsRes = await pool.query<Lead>(
      `SELECT * FROM leads
       WHERE status = 'approved'
         AND email IS NOT NULL
         AND email <> ''
       ORDER BY created_at ASC
       LIMIT $1`,
      [batchSize]
    );

    if (leadsRes.rowCount === 0) {
      console.log('No approved leads waiting to be sent.');
      return;
    }

    console.log(`Sending batch of ${leadsRes.rowCount} approved outreach email(s)...`);

    for (const lead of leadsRes.rows) {
      const fallback = buildDeterministicDraft({
        company: lead.company,
        contactName: lead.contact_name,
        roleTitle: lead.role_title,
        location: lead.location,
        customHook: lead.custom_hook,
      });

      const subject = lead.subject?.trim() || fallback.subject;
      const body = lead.body?.trim() || fallback.body;

      try {
        const messageId = await sendPlainEmail({
          to: lead.email!,
          subject,
          text: body,
        });

        await pool.query(
          `UPDATE leads
           SET status = 'sent',
               sent_at = NOW(),
               message_id = $1,
               subject = $2,
               body = $3,
               last_error = NULL,
               updated_at = NOW()
           WHERE id = $4`,
          [messageId, subject, body, lead.id]
        );

        await pool.query(
          `INSERT INTO email_logs (lead_id, event_type, recipient, subject, details)
           VALUES ($1, 'initial_sent', $2, $3, $4)`,
          [lead.id, lead.email, subject, `Cron send (${messageId})`]
        );

        console.log(`Sent to ${lead.company} <${lead.email}>`);
        await sleep(5000);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown SMTP error';
        await pool.query(
          `UPDATE leads SET status = 'failed', last_error = $1, updated_at = NOW() WHERE id = $2`,
          [message, lead.id]
        );
        await pool.query(
          `INSERT INTO email_logs (lead_id, event_type, recipient, subject, details)
           VALUES ($1, 'failed', $2, $3, $4)`,
          [lead.id, lead.email, subject, message]
        );
        console.error(`Failed sending to ${lead.company}: ${message}`);
      }
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Send worker crashed:', err);
  process.exit(1);
});
