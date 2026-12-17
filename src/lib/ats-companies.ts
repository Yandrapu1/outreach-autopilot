export type AtsType = 'greenhouse' | 'lever' | 'ashby' | 'smartrecruiters' | 'workday';

export interface AtsCompanySeed {
  name: string;
  atsType: AtsType;
  atsToken: string;
}

// Verified live public ATS endpoints for Indian & India-remote product companies
export const VERIFIED_ATS_COMPANIES: AtsCompanySeed[] = [
  { name: 'Plane', atsType: 'ashby', atsToken: 'plane' },
  { name: 'Sarvam', atsType: 'ashby', atsToken: 'sarvam' },
  { name: 'AiPrise', atsType: 'ashby', atsToken: 'aiprise' },
  { name: 'Infisical', atsType: 'ashby', atsToken: 'infisical' },
  { name: 'Pravah', atsType: 'ashby', atsToken: 'pravah' },
  { name: 'Cyberhaven', atsType: 'ashby', atsToken: 'cyberhaven' },
  { name: 'Commure', atsType: 'ashby', atsToken: 'commure' },
  { name: 'Supabase', atsType: 'ashby', atsToken: 'supabase' },
  { name: 'PostHog', atsType: 'ashby', atsToken: 'posthog' },
  { name: 'Resend', atsType: 'ashby', atsToken: 'resend' },
  { name: 'Linear', atsType: 'ashby', atsToken: 'linear' },
  { name: 'Groww', atsType: 'greenhouse', atsToken: 'groww' },
  { name: 'Stripe', atsType: 'greenhouse', atsToken: 'stripe' },
  { name: 'Vercel', atsType: 'greenhouse', atsToken: 'vercel' },
  { name: 'Meesho', atsType: 'lever', atsToken: 'meesho' },
  { name: 'CRED', atsType: 'lever', atsToken: 'cred' },
  { name: 'Zeta', atsType: 'lever', atsToken: 'zeta' },
  { name: 'Canva', atsType: 'smartrecruiters', atsToken: 'Canva' },
  { name: 'ServiceNow', atsType: 'smartrecruiters', atsToken: 'ServiceNow' },
  { name: 'Bosch', atsType: 'smartrecruiters', atsToken: 'BoschGroup' },
  {
    name: 'Salesforce',
    atsType: 'workday',
    atsToken: 'salesforce.wd12.myworkdayjobs.com/External_Career_Site',
  },
  {
    name: 'Adobe',
    atsType: 'workday',
    atsToken: 'adobe.wd5.myworkdayjobs.com/external_experienced',
  },
];

export function parseAtsBoardUrl(rawUrl: string): {
  atsType: AtsType;
  atsToken: string;
  suggestedName?: string;
} | null {
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const host = u.hostname.toLowerCase();
    const parts = u.pathname.split('/').filter(Boolean);

    if (host.includes('greenhouse.io') && parts.length >= 1) {
      const token = parts[0] === 'v1' && parts[2] ? parts[2] : parts[0];
      return { atsType: 'greenhouse', atsToken: token, suggestedName: token };
    }
    if (host.includes('lever.co') && parts.length >= 1) {
      const token = parts[0] === 'v0' && parts[2] ? parts[2] : parts[0];
      return { atsType: 'lever', atsToken: token, suggestedName: token };
    }
    if (host.includes('ashbyhq.com') && parts.length >= 1) {
      const token = parts[parts.length - 1];
      return { atsType: 'ashby', atsToken: token, suggestedName: token };
    }
    if (host.includes('smartrecruiters.com') && parts.length >= 1) {
      const token = parts[0] === 'v1' && parts[2] ? parts[2] : parts[0];
      return { atsType: 'smartrecruiters', atsToken: token, suggestedName: token };
    }
    if (host.endsWith('myworkdayjobs.com') && parts.length >= 1) {
      // Skip optional locale segment like /en-US/SiteName
      const site = /^[a-z]{2}-[A-Z]{2}$/.test(parts[0]) && parts[1] ? parts[1] : parts[0];
      const tenant = host.split('.')[0];
      return {
        atsType: 'workday',
        atsToken: `${host}/${site}`,
        suggestedName: tenant,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function verifyAtsEndpoint(
  atsType: AtsType,
  atsToken: string
): Promise<{ ok: boolean; count?: number; error?: string }> {
  try {
    if (atsType === 'greenhouse') {
      const r = await fetch(
        `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(atsToken)}/jobs`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (!r.ok) return { ok: false, error: `Greenhouse returned HTTP ${r.status}` };
      const d = (await r.json()) as { jobs?: unknown[] };
      return { ok: true, count: d.jobs?.length ?? 0 };
    }
    if (atsType === 'lever') {
      const r = await fetch(
        `https://api.lever.co/v0/postings/${encodeURIComponent(atsToken)}?mode=json`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (!r.ok) return { ok: false, error: `Lever returned HTTP ${r.status}` };
      const d = (await r.json()) as unknown[];
      return { ok: true, count: Array.isArray(d) ? d.length : 0 };
    }
    if (atsType === 'ashby') {
      const r = await fetch(
        `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(atsToken)}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (!r.ok) return { ok: false, error: `Ashby returned HTTP ${r.status}` };
      const d = (await r.json()) as { jobs?: unknown[] };
      return { ok: true, count: d.jobs?.length ?? 0 };
    }
    if (atsType === 'smartrecruiters') {
      const r = await fetch(
        `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(atsToken)}/postings?limit=5`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (!r.ok) return { ok: false, error: `SmartRecruiters returned HTTP ${r.status}` };
      const d = (await r.json()) as { totalFound?: number; content?: unknown[] };
      return { ok: true, count: d.totalFound ?? d.content?.length ?? 0 };
    }

    const [host, site] = atsToken.split('/');
    if (!host || !site) {
      return { ok: false, error: 'Workday token must be formatted as host/site.' };
    }
    const tenant = host.split('.')[0];
    const r = await fetch(`https://${host}/wday/cxs/${tenant}/${site}/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0',
      },
      body: JSON.stringify({ appliedFacets: {}, limit: 5, offset: 0, searchText: 'India' }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return { ok: false, error: `Workday returned HTTP ${r.status}` };
    const ct = r.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { ok: false, error: 'Workday returned non-JSON response (rate limited).' };
    }
    const d = (await r.json()) as { total?: number; jobPostings?: unknown[] };
    return { ok: true, count: d.total ?? d.jobPostings?.length ?? 0 };
  } catch {
    return { ok: false, error: 'Could not reach ATS endpoint.' };
  }
}
