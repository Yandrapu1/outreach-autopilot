import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { sendPlainEmail } from '@/lib/mailer';
import { buildFollowupBody } from '@/lib/templates';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const leadId = Number(id);
  if (!Number.isInteger(leadId)) {
    return NextResponse.json({ error: 'Invalid lead ID' }, { status: 400 });
  }

  const pool = getPool();

  try {
    let requestedMode: 'initial' | 'followup' | undefined;
    try {
      const payload = (await req.json()) as { mode?: 'initial' | 'followup' };
      requestedMode = payload.mode;
    } catch {
      // Optional JSON body
    }

    const res = await pool.query('SELECT * FROM leads WHERE id = $1', [leadId]);
    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    const lead = res.rows[0];
    const isFollowup = requestedMode === 'followup' || lead.status === 'sent';

    if (!lead.email || !lead.subject || !lead.body) {
      return NextResponse.json(
        { error: 'Lead must have email, subject, and body before sending.' },
        { status: 400 }
      );
    }

    const subject = isFollowup
      ? lead.subject.startsWith('Re:')
        ? lead.subject
        : `Re: ${lead.subject}`
      : lead.subject;

    const text = isFollowup ? buildFollowupBody(lead) : lead.body;

    const messageId = await sendPlainEmail({
      to: lead.email,
      subject,
      text,
      inReplyTo: isFollowup ? lead.message_id : undefined,
    });

    const updated = isFollowup
      ? await pool.query(
          `UPDATE leads
           SET status = 'followup_sent',
               followup_at = NOW(),
               last_error = NULL,
               updated_at = NOW()
           WHERE id = $1
           RETURNING *`,
          [leadId]
        )
      : await pool.query(
          `UPDATE leads
           SET status = 'sent',
               sent_at = NOW(),
               message_id = $1,
               last_error = NULL,
               updated_at = NOW()
           WHERE id = $2
           RETURNING *`,
          [messageId, leadId]
        );

    const eventType = isFollowup ? 'followup_sent' : 'initial_sent';
    await pool.query(
      `INSERT INTO email_logs (lead_id, event_type, recipient, subject, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [leadId, eventType, lead.email, subject, `Manual UI send (${messageId})`]
    );

    return NextResponse.json({ lead: updated.rows[0], mode: isFollowup ? 'followup' : 'initial' });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Send failed';
    console.error('POST /api/leads/[id]/send error:', err);
    await pool.query(
      `UPDATE leads SET status = 'failed', last_error = $1, updated_at = NOW() WHERE id = $2`,
      [rawMsg, leadId]
    );
    await pool.query(
      `INSERT INTO email_logs (lead_id, event_type, details) VALUES ($1, 'failed', $2)`,
      [leadId, rawMsg]
    );
    return NextResponse.json(
      { error: 'Email delivery failed. Check Delivery Log for details.' },
      { status: 500 }
    );
  }
}
