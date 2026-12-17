import { ImapFlow } from 'imapflow';
import { getPool } from './db';

export interface ReplySyncResult {
  checkedMessages: number;
  matchedReplies: number;
  companies: string[];
}

export async function syncGmailReplies(): Promise<ReplySyncResult> {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.trim();

  if (!user || !pass) {
    throw new Error('GMAIL_USER and GMAIL_APP_PASSWORD must be configured.');
  }

  const pool = getPool();
  const awaitingRes = await pool.query<{
    id: number;
    company: string;
    email: string;
    message_id: string | null;
  }>(
    `SELECT id, company, LOWER(email) AS email, message_id
     FROM leads
     WHERE status IN ('sent', 'followup_sent')
       AND replied_at IS NULL
       AND email IS NOT NULL
       AND email <> ''`
  );

  if ((awaitingRes.rowCount ?? 0) === 0) {
    return { checkedMessages: 0, matchedReplies: 0, companies: [] };
  }

  const byEmail = new Map<string, { id: number; company: string }>();
  const byMessageId = new Map<string, { id: number; company: string }>();

  for (const row of awaitingRes.rows) {
    byEmail.set(row.email, { id: row.id, company: row.company });
    if (row.message_id) {
      byMessageId.set(row.message_id.trim().toLowerCase(), {
        id: row.id,
        company: row.company,
      });
    }
  }

  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: { user, pass },
    logger: false,
  });

  const matched = new Map<number, { company: string; from: string; subject: string }>();
  let checkedMessages = 0;

  await client.connect();
  try {
    const lock = await client.getMailboxLock('INBOX');
    try {
      const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
      const uids = await client.search({ since }, { uid: true });
      const recentUids = Array.isArray(uids) ? uids.slice(-150) : [];

      if (recentUids.length > 0) {
        for await (const msg of client.fetch(recentUids, { envelope: true }, { uid: true })) {
          checkedMessages += 1;
          const env = msg.envelope;
          if (!env) continue;

          const fromAddr = env.from?.[0]?.address?.trim().toLowerCase() || '';
          const inReplyTo = env.inReplyTo?.trim().toLowerCase() || '';

          const leadMatch =
            (inReplyTo ? byMessageId.get(inReplyTo) : undefined) ||
            (fromAddr && fromAddr !== user.toLowerCase() ? byEmail.get(fromAddr) : undefined);

          if (leadMatch && !matched.has(leadMatch.id)) {
            matched.set(leadMatch.id, {
              company: leadMatch.company,
              from: fromAddr,
              subject: env.subject || 'Reply received',
            });
          }
        }
      }
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }

  const companies: string[] = [];
  for (const [leadId, info] of matched.entries()) {
    await pool.query(
      `UPDATE leads
       SET status = 'replied',
           replied_at = COALESCE(replied_at, NOW()),
           updated_at = NOW()
       WHERE id = $1`,
      [leadId]
    );
    await pool.query(
      `INSERT INTO email_logs (lead_id, event_type, recipient, subject, details)
       VALUES ($1, 'reply_detected', $2, $3, 'Detected reply in Gmail INBOX')`,
      [leadId, info.from, info.subject]
    );
    companies.push(info.company);
  }

  return {
    checkedMessages,
    matchedReplies: companies.length,
    companies,
  };
}
