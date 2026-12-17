import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getPool } from '@/lib/db';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const companyId = Number(id);
  if (!Number.isInteger(companyId)) {
    return NextResponse.json({ error: 'Invalid company ID' }, { status: 400 });
  }

  try {
    const body = (await req.json()) as { enabled?: boolean };
    if (typeof body.enabled !== 'boolean') {
      return NextResponse.json({ error: 'enabled boolean required' }, { status: 400 });
    }
    const pool = getPool();
    const res = await pool.query(
      'UPDATE companies SET enabled = $1 WHERE id = $2 RETURNING *',
      [body.enabled, companyId]
    );
    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }
    return NextResponse.json({ company: res.rows[0] });
  } catch (err) {
    console.error('PATCH /api/companies/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update company' }, { status: 500 });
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
  const companyId = Number(id);
  if (!Number.isInteger(companyId)) {
    return NextResponse.json({ error: 'Invalid company ID' }, { status: 400 });
  }

  try {
    const pool = getPool();
    await pool.query('DELETE FROM companies WHERE id = $1', [companyId]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/companies/[id] error:', err);
    return NextResponse.json({ error: 'Failed to delete company' }, { status: 500 });
  }
}
