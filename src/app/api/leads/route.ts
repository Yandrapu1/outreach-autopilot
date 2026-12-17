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

export async function GET(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const pool = getPool();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const q = searchParams.get('q')?.trim();

    if (status && status !== 'all' && !ALLOWED_STATUSES.has(status)) {
      return NextResponse.json({ error: 'Invalid status filter' }, { status: 400 });
    }

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      conditions.push(
        `(company ILIKE $${params.length} OR role_title ILIKE $${params.length} OR COALESCE(email, '') ILIKE $${params.length} OR COALESCE(location, '') ILIKE $${params.length})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [leadsRes, statsRes, logsRes] = await Promise.all([
      pool.query(
        `SELECT * FROM leads ${whereClause} ORDER BY updated_at DESC, id DESC LIMIT 250`,
        params
      ),
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'draft')::int AS draft,
          COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
          COUNT(*) FILTER (WHERE status IN ('sent', 'followup_sent'))::int AS sent,
          COUNT(*) FILTER (WHERE status IN ('replied', 'interviewing'))::int AS replied,
          COUNT(*) FILTER (WHERE sent_at >= NOW() - INTERVAL '24 hours')::int AS sent_today
        FROM leads
      `),
      pool.query(
        `SELECT l.*, leads.company FROM email_logs l LEFT JOIN leads ON leads.id = l.lead_id ORDER BY l.created_at DESC LIMIT 30`
      ),
    ]);

    return NextResponse.json({
      leads: leadsRes.rows,
      stats: statsRes.rows[0],
      logs: logsRes.rows,
    });
  } catch (err) {
    console.error('GET /api/leads error:', err);
    return NextResponse.json({ error: 'Failed to load leads' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      company?: string;
      contact_name?: string;
      email?: string;
      role_title?: string;
      location?: string;
      job_url?: string;
      source?: string;
      custom_hook?: string;
      auto_approve?: boolean;
    };

    const company = sanitizeSingleLine(body.company);
    const roleTitle = sanitizeSingleLine(body.role_title);
    if (!company || !roleTitle) {
      return NextResponse.json(
        { error: 'Company and role title are required.' },
        { status: 400 }
      );
    }

    const rawEmail = sanitizeSingleLine(body.email);
    if (rawEmail && !isValidEmail(rawEmail)) {
      return NextResponse.json({ error: 'Invalid recipient email address.' }, { status: 400 });
    }

    const rawJobUrl = body.job_url?.trim();
    const safeJobUrl = rawJobUrl ? sanitizeHttpUrl(rawJobUrl) : null;
    if (rawJobUrl && !safeJobUrl) {
      return NextResponse.json(
        { error: 'Job URL must start with http:// or https://.' },
        { status: 400 }
      );
    }

    const contactName = sanitizeSingleLine(body.contact_name);
    const location = sanitizeSingleLine(body.location) || 'Hyderabad';
    const customHook = sanitizeSingleLine(body.custom_hook);
    const source = sanitizeSingleLine(body.source) || 'Manual';

    const draft = await generatePersonalizedDraft({
      company,
      contactName,
      roleTitle,
      location,
      customHook,
    });

    const status = body.auto_approve && rawEmail ? 'approved' : 'draft';
    const pool = getPool();

    const result = await pool.query(
      `INSERT INTO leads (
        company, contact_name, email, role_title, location, job_url, source, custom_hook, subject, body, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *`,
      [
        company,
        contactName,
        rawEmail,
        roleTitle,
        location,
        safeJobUrl,
        source,
        customHook,
        sanitizeSingleLine(draft.subject) || draft.subject,
        draft.body,
        status,
      ]
    );

    return NextResponse.json({ lead: result.rows[0], usedAi: draft.usedAi }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('duplicate key value')) {
      return NextResponse.json(
        { error: 'Lead with this email or job URL already exists.' },
        { status: 409 }
      );
    }
    console.error('POST /api/leads error:', err);
    return NextResponse.json({ error: 'Failed to create lead' }, { status: 500 });
  }
}
