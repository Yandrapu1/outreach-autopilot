import { getPool, type Lead } from '../src/lib/db';
import { sendPlainEmail } from '../src/lib/mailer';
import { buildFollowupBody } from '../src/lib/templates';

const BATCH_CAP = 5;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const dailyLimit = Math.max(1, Number(process.env.DAILY_EMAIL_LIMIT || 18));
  const followupDays = Math.max(1, Number(process.env.FOLLOWUP_AFTER_DAYS || 5));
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
      console.log(`Daily limit (${dailyLimit}) reached. Skipping follow-ups.`);
      return;
    }

    const batchSize = Math.min(BATCH_CAP, remaining);
    const leadsRes = await pool.query<Lead>(
      `SELECT * FROM leads
       WHERE status = 'sent'
         AND followup_at IS NULL
         AND replied_at IS NULL
         AND email IS NOT NULL
         AND email <> ''
         AND sent_at <= NOW() - ($1::text || ' days')::INTERVAL
       ORDER BY sent_at ASC
       LIMIT $2`,
      [followupDays, batchSize]
    );

    if (leadsRes.rowCount === 0) {
      console.log('No leads due for follow-up.');
      return;
    }

    console.log(`Sending ${leadsRes.rowCount} follow-up email(s)...`);

    for (const lead of leadsRes.rows) {
      const subject = lead.subject?.startsWith('Re:')
        ? lead.subject
        : `Re: ${lead.subject || `${lead.role_title} at ${lead.company}`}`;
      const body = buildFollowupBody(lead);

      try {
        const messageId = await sendPlainEmail({
          to: lead.email!,
          subject,
          text: body,
          inReplyTo: lead.message_id,
        });

        await pool.query(
          `UPDATE leads
           SET status = 'followup_sent',
               followup_at = NOW(),
               last_error = NULL,
               updated_at = NOW()
           WHERE id = $1`,
          [lead.id]
        );

        await pool.query(
          `INSERT INTO email_logs (lead_id, event_type, recipient, subject, details)
           VALUES ($1, 'followup_sent', $2, $3, $4)`,
          [lead.id, lead.email, subject, `Threaded follow-up (${messageId})`]
        );

        console.log(`Follow-up sent to ${lead.company} <${lead.email}>`);
        await sleep(5000);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Follow-up SMTP error';
        await pool.query(
          `UPDATE leads SET last_error = $1, updated_at = NOW() WHERE id = $2`,
          [message, lead.id]
        );
        await pool.query(
          `INSERT INTO email_logs (lead_id, event_type, recipient, subject, details)
           VALUES ($1, 'failed', $2, $3, $4)`,
          [lead.id, lead.email, subject, `Follow-up error: ${message}`]
        );
        console.error(`Follow-up failed for ${lead.company}: ${message}`);
      }
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Follow-up worker crashed:', err);
  process.exit(1);
});
