import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import {
  parseAtsBoardUrl,
  verifyAtsEndpoint,
  type AtsType,
} from '@/lib/ats-companies';
import { getPool } from '@/lib/db';
import { ensureCompanyTables } from '@/lib/discovery';
import { sanitizeSingleLine } from '@/lib/validation';

const VALID_ATS = new Set<AtsType>([
  'greenhouse',
  'lever',
  'ashby',
  'smartrecruiters',
  'workday',
]);

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const companies = await ensureCompanyTables();
    return NextResponse.json({ companies });
  } catch (err) {
    console.error('GET /api/companies error:', err);
    return NextResponse.json({ error: 'Failed to load companies' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      name?: string;
      url?: string;
      ats_type?: AtsType;
      ats_token?: string;
    };

    let atsType = body.ats_type;
    let atsToken = sanitizeSingleLine(body.ats_token);
    let name = sanitizeSingleLine(body.name);

    if (body.url?.trim()) {
      const parsed = parseAtsBoardUrl(body.url);
      if (!parsed) {
        return NextResponse.json(
          {
            error:
              'Unrecognized ATS URL. Supports Greenhouse, Lever, Ashby, SmartRecruiters, and Workday URLs.',
          },
          { status: 400 }
        );
      }
      atsType = parsed.atsType;
      atsToken = parsed.atsToken;
      if (!name && parsed.suggestedName) {
        name =
          parsed.suggestedName.charAt(0).toUpperCase() + parsed.suggestedName.slice(1);
      }
    }

    if (!name || !atsType || !atsToken || !VALID_ATS.has(atsType)) {
      return NextResponse.json(
        { error: 'Company name, ATS type, and token (or board URL) are required.' },
        { status: 400 }
      );
    }

    const check = await verifyAtsEndpoint(atsType, atsToken);
    if (!check.ok) {
      return NextResponse.json(
        { error: check.error || 'ATS endpoint verification failed.' },
        { status: 400 }
      );
    }

    await ensureCompanyTables();
    const pool = getPool();
    const res = await pool.query(
      `INSERT INTO companies (name, ats_type, ats_token, enabled)
       VALUES ($1, $2, $3, TRUE)
       RETURNING *`,
      [name, atsType, atsToken]
    );

    return NextResponse.json(
      { company: res.rows[0], liveJobs: check.count ?? 0 },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('duplicate key value')) {
      return NextResponse.json(
        { error: 'This company ATS feed is already in your list.' },
        { status: 409 }
      );
    }
    console.error('POST /api/companies error:', err);
    return NextResponse.json({ error: 'Failed to add company' }, { status: 500 });
  }
}
