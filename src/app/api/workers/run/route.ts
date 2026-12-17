import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { discoverAndStoreJobs } from '@/lib/discovery';
import { syncGmailReplies } from '@/lib/replies';

export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { action?: 'discover' | 'replies' };
    if (body.action === 'discover') {
      const result = await discoverAndStoreJobs();
      return NextResponse.json({ action: 'discover', ...result });
    }
    if (body.action === 'replies') {
      const result = await syncGmailReplies();
      return NextResponse.json({ action: 'replies', ...result });
    }
    return NextResponse.json({ error: 'Invalid worker action' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/workers/run error:', err);
    return NextResponse.json({ error: 'Worker execution failed' }, { status: 500 });
  }
}
