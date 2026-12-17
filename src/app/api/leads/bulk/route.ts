import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { buildDeterministicDraft } from '@/lib/templates';
import { isValidEmail, sanitizeHttpUrl, sanitizeSingleLine } from '@/lib/validation';

interface BulkItem {
  company: string;
  contact_name?: string;
  email?: string;
  role_title?: string;
  location?: string;
  job_url?: string;
  custom_hook?: string;
}

export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      items?: BulkItem[];
      auto_approve?: boolean;
    };

    const items = (body.items || []).filter((item) => sanitizeSingleLine(item.company));
    if (items.length === 0) {
      return NextResponse.json(
        { error: 'Provide at least one row with a company name.' },
        { status: 400 }
      );
    }

    const pool = getPool();
    let inserted = 0;
    let skipped = 0;

    for (const raw of items.slice(0, 100)) {
      const company = sanitizeSingleLine(raw.company);
      if (!company) {
        skipped += 1;
        continue;
      }

      const roleTitle =
        sanitizeSingleLine(raw.role_title) || 'Full Stack Engineer (Next.js / Node.js)';
      const rawEmail = sanitizeSingleLine(raw.email);
      const email = rawEmail && isValidEmail(rawEmail) ? rawEmail : null;
      if (rawEmail && !email) {
        skipped += 1;
        continue;
      }

      const location = sanitizeSingleLine(raw.location) || 'Hyderabad';
      const jobUrl = sanitizeHttpUrl(raw.job_url);
      const customHook = sanitizeSingleLine(raw.custom_hook);
      const contactName = sanitizeSingleLine(raw.contact_name);

      const draft = buildDeterministicDraft({
        company,
        contactName,
        roleTitle,
        location,
        customHook,
      });

      const status = body.auto_approve && email ? 'approved' : 'draft';

      const res = await pool.query(
        `INSERT INTO leads (
          company, contact_name, email, role_title, location, job_url, source, custom_hook, subject, body, status
        ) VALUES ($1, $2, $3, $4, $5, $6, 'Bulk Import', $7, $8, $9, $10)
        ON CONFLICT DO NOTHING
        RETURNING id`,
        [
          company,
          contactName,
          email,
          roleTitle,
          location,
          jobUrl,
          customHook,
          sanitizeSingleLine(draft.subject) || draft.subject,
          draft.body,
          status,
        ]
      );

      if ((res.rowCount ?? 0) > 0) {
        inserted += 1;
      } else {
        skipped += 1;
      }
    }

    return NextResponse.json({ inserted, skipped }, { status: 201 });
  } catch (err) {
    console.error('POST /api/leads/bulk error:', err);
    return NextResponse.json({ error: 'Bulk import failed' }, { status: 500 });
  }
}
