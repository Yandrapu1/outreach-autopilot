import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { generatePersonalizedDraft } from '@/lib/templates';
import {
  ALLOWED_STATUSES,
  isValidEmail,
  sanitizeHttpUrl,
  sanitizeSingleLine,
} from '@/lib/validation';

export async function PATCH(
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

  try {
    const pool = getPool();
    const body = (await req.json()) as {
      company?: string;
      contact_name?: string | null;
      email?: string | null;
      role_title?: string;
      location?: string | null;
      job_url?: string | null;
      custom_hook?: string | null;
      subject?: string | null;
      body?: string | null;
      status?: string;
      regenerate_draft?: boolean;
    };

    const existingRes = await pool.query('SELECT * FROM leads WHERE id = $1', [leadId]);
    if (existingRes.rowCount === 0) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }
    const existing = existingRes.rows[0];

    const nextCompany =
      body.company !== undefined ? sanitizeSingleLine(body.company) : existing.company;
    const nextRole =
      body.role_title !== undefined ? sanitizeSingleLine(body.role_title) : existing.role_title;
    if (!nextCompany || !nextRole) {
      return NextResponse.json(
        { error: 'Company and role title cannot be empty.' },
        { status: 400 }
      );
    }

    const nextEmail =
      body.email !== undefined ? sanitizeSingleLine(body.email) : existing.email;
    if (nextEmail && !isValidEmail(nextEmail)) {
      return NextResponse.json({ error: 'Invalid recipient email address.' }, { status: 400 });
    }

    let nextJobUrl = existing.job_url;
    if (body.job_url !== undefined) {
      const rawUrl = body.job_url?.trim();
      nextJobUrl = rawUrl ? sanitizeHttpUrl(rawUrl) : null;
      if (rawUrl && !nextJobUrl) {
        return NextResponse.json(
          { error: 'Job URL must start with http:// or https://.' },
          { status: 400 }
        );
      }
    }

    const nextContact =
      body.contact_name !== undefined
        ? sanitizeSingleLine(body.contact_name)
        : existing.contact_name;
    const nextLocation =
      body.location !== undefined ? sanitizeSingleLine(body.location) : existing.location;
    const nextHook =
      body.custom_hook !== undefined
        ? sanitizeSingleLine(body.custom_hook)
        : existing.custom_hook;

    let nextSubject =
      body.subject !== undefined ? sanitizeSingleLine(body.subject) : existing.subject;
    let nextBody = body.body !== undefined ? body.body : existing.body;

    if (body.regenerate_draft) {
      const draft = await generatePersonalizedDraft({
        company: nextCompany,
        contactName: nextContact,
        roleTitle: nextRole,
        location: nextLocation,
        customHook: nextHook,
      });
      nextSubject = sanitizeSingleLine(draft.subject) || draft.subject;
      nextBody = draft.body;
    }

    const nextStatus = body.status ?? existing.status;
    if (!ALLOWED_STATUSES.has(nextStatus)) {
      return NextResponse.json({ error: 'Invalid status value.' }, { status: 400 });
    }

    if (nextStatus === 'approved' && !nextEmail) {
      return NextResponse.json(
        { error: 'Add a recipient email before approving for automated sending.' },
        { status: 400 }
      );
    }

    const repliedAt =
      nextStatus === 'replied' || nextStatus === 'interviewing'
        ? existing.replied_at || new Date().toISOString()
        : existing.replied_at;

    const updated = await pool.query(
      `UPDATE leads
       SET company = $1,
           contact_name = $2,
           email = $3,
           role_title = $4,
           location = $5,
           job_url = $6,
           custom_hook = $7,
           subject = $8,
           body = $9,
           status = $10,
           replied_at = $11,
           updated_at = NOW()
       WHERE id = $12
       RETURNING *`,
      [
        nextCompany,
        nextContact,
        nextEmail,
        nextRole,
        nextLocation,
        nextJobUrl,
        nextHook,
        nextSubject,
        nextBody,
        nextStatus,
        repliedAt,
        leadId,
      ]
    );

    return NextResponse.json({ lead: updated.rows[0] });
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('duplicate key value')) {
      return NextResponse.json(
        { error: 'Another lead already uses this email or job URL.' },
        { status: 409 }
      );
    }
    console.error('PATCH /api/leads/[id] error:', err);
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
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

  try {
    const pool = getPool();
    await pool.query('DELETE FROM leads WHERE id = $1', [leadId]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/leads/[id] error:', err);
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 });
  }
}
