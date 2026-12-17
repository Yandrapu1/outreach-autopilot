import { VERIFIED_ATS_COMPANIES, type AtsType } from './ats-companies';
import { getPool } from './db';
import { generatePersonalizedDraft } from './templates';
import { sanitizeHttpUrl, sanitizeSingleLine } from './validation';

interface DiscoveredRole {
  company: string;
  roleTitle: string;
  location: string;
  jobUrl: string;
  source: string;
  description: string;
  customHook: string;
}

const TARGET_ROLE_KEYWORDS = [
  'full stack',
  'full-stack',
  'fullstack',
  'frontend',
  'front-end',
  'front end',
  'product engineer',
  'software engineer',
  'software developer',
  'sde',
  'react',
  'next.js',
  'nextjs',
  'node',
  'typescript',
  'web engineer',
  'ui engineer',
];

const SENIOR_OR_SPAM_KEYWORDS = [
  'staff',
  'principal',
  'director',
  'vp ',
  'vice president',
  'head of',
  'architect',
  'engineering manager',
  'manager',
  'lead',
  'senior',
  'sr.',
  'sde-3',
  'sde 3',
  'sde iii',
  'contract',
  'c2h',
  'third-party',
  'third party',
  'staffing',
  'walk-in',
  'bench',
  'consultancy',
];

const INDIA_OR_REMOTE_LOCATIONS = [
  'india',
  'hyderabad',
  'bengaluru',
  'bangalore',
  'chennai',
  'pune',
  'gurugram',
  'gurgaon',
  'delhi',
  'noida',
  'mumbai',
  'apac',
  'worldwide',
  'anywhere',
  'remote',
];

const SKILL_WEIGHTS: Array<{ label: string; patterns: string[]; weight: number }> = [
  { label: 'React', patterns: ['react', 'react.js', 'reactjs'], weight: 18 },
  { label: 'Next.js', patterns: ['next.js', 'nextjs'], weight: 16 },
  { label: 'TypeScript', patterns: ['typescript'], weight: 14 },
  { label: 'Node.js', patterns: ['node.js', 'nodejs', 'express'], weight: 14 },
  { label: 'PostgreSQL', patterns: ['postgresql', 'postgres', 'sql', 'mysql'], weight: 12 },
  { label: 'Auth/RBAC', patterns: ['oauth', 'jwt', 'rbac', 'authentication'], weight: 8 },
  { label: 'Payments', patterns: ['stripe', 'razorpay', 'payment', 'webhook'], weight: 8 },
  { label: 'UI/SEO', patterns: ['tailwind', 'ui/ux', 'seo', 'responsive', 'accessibility'], weight: 6 },
  { label: 'Linux/VPS', patterns: ['linux', 'nginx', 'docker', 'vps', 'aws'], weight: 4 },
];

function matchesAny(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

function hasHighExperienceRequirement(text: string): boolean {
  const lower = text.toLowerCase();
  const match = lower.match(/\b([5-9]|1[0-9])\s*\+?\s*(years|yrs)\b/);
  return Boolean(match);
}

function isTargetRole(title: string, location: string, description: string): boolean {
  if (!matchesAny(title, TARGET_ROLE_KEYWORDS)) return false;
  if (matchesAny(title, SENIOR_OR_SPAM_KEYWORDS)) return false;
  if (matchesAny(description, ['third-party', 'c2h', 'walk-in', 'staffing agency'])) return false;
  if (hasHighExperienceRequirement(`${title} ${description}`)) return false;
  if (!matchesAny(location, INDIA_OR_REMOTE_LOCATIONS)) return false;
  return true;
}

export function scoreRoleMatch(title: string, location: string, description: string): {
  score: number;
  matchedSkills: string[];
} {
  const haystack = `${title} ${description}`.toLowerCase();
  let score = 20; // Base score for passing role + India/Remote + non-senior gates
  const matchedSkills: string[] = [];

  for (const item of SKILL_WEIGHTS) {
    if (item.patterns.some((p) => haystack.includes(p))) {
      score += item.weight;
      matchedSkills.push(item.label);
    }
  }

  if (location.toLowerCase().includes('hyderabad')) {
    score += 10;
  } else if (location.toLowerCase().includes('india') || location.toLowerCase().includes('remote')) {
    score += 5;
  }

  return {
    score: Math.min(100, score),
    matchedSkills,
  };
}

async function fetchGreenhouseBoard(
  company: string,
  token: string
): Promise<DiscoveredRole[]> {
  try {
    const res = await fetch(
      `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      jobs?: Array<{
        title: string;
        absolute_url: string;
        content?: string;
        location?: { name?: string };
      }>;
    };

    return (data.jobs || [])
      .map((job) => ({
        company,
        roleTitle: job.title,
        location: job.location?.name || 'Remote',
        jobUrl: job.absolute_url,
        source: 'Greenhouse ATS',
        description: job.content || '',
        customHook: `Saw your ${job.title} opening on ${company}'s careers portal (${job.location?.name || 'India/Remote'}) and wanted to share my live React/Next.js + Node.js + PostgreSQL work.`,
      }))
      .filter((r) => isTargetRole(r.roleTitle, r.location, r.description));
  } catch {
    return [];
  }
}

async function fetchLeverBoard(company: string, token: string): Promise<DiscoveredRole[]> {
  try {
    const res = await fetch(
      `https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (!res.ok) return [];
    const jobs = (await res.json()) as Array<{
      text: string;
      hostedUrl: string;
      descriptionPlain?: string;
      categories?: { location?: string };
    }>;

    return (Array.isArray(jobs) ? jobs : [])
      .map((job) => ({
        company,
        roleTitle: job.text,
        location: job.categories?.location || 'India',
        jobUrl: job.hostedUrl,
        source: 'Lever ATS',
        description: job.descriptionPlain || '',
        customHook: `Saw your ${job.text} opening on ${company}'s careers page (${job.categories?.location || 'India'}) and wanted to share my production Next.js + Node.js + PostgreSQL systems.`,
      }))
      .filter((r) => isTargetRole(r.roleTitle, r.location, r.description));
  } catch {
    return [];
  }
}

async function fetchAshbyBoard(company: string, token: string): Promise<DiscoveredRole[]> {
  try {
    const res = await fetch(
      `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      jobs?: Array<{
        title: string;
        jobUrl: string;
        location?: string;
        isRemote?: boolean;
        descriptionPlain?: string;
      }>;
    };

    return (data.jobs || [])
      .map((job) => {
        const loc = job.isRemote
          ? `Remote · ${job.location || 'India'}`
          : job.location || 'India';
        return {
          company,
          roleTitle: job.title,
          location: loc,
          jobUrl: job.jobUrl,
          source: 'Ashby ATS',
          description: job.descriptionPlain || '',
          customHook: `Saw your ${job.title} role at ${company} (${loc}) and wanted to share my live React/Next.js + Node.js + PostgreSQL work.`,
        };
      })
      .filter((r) => isTargetRole(r.roleTitle, r.location, r.description));
  } catch {
    return [];
  }
}

async function fetchSmartRecruitersBoard(
  company: string,
  token: string
): Promise<DiscoveredRole[]> {
  try {
    const res = await fetch(
      `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(token)}/postings?limit=50`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      content?: Array<{
        id: string;
        name: string;
        location?: { fullLocation?: string; city?: string; country?: string; remote?: boolean };
      }>;
    };

    return (data.content || [])
      .map((job) => {
        const loc =
          job.location?.fullLocation ||
          [job.location?.city, job.location?.country].filter(Boolean).join(', ') ||
          (job.location?.remote ? 'Remote' : 'India');
        return {
          company,
          roleTitle: job.name,
          location: job.location?.remote ? `Remote · ${loc}` : loc,
          jobUrl: `https://jobs.smartrecruiters.com/${encodeURIComponent(token)}/${encodeURIComponent(job.id)}`,
          source: 'SmartRecruiters ATS',
          description: '',
          customHook: `Saw your ${job.name} opening at ${company} (${loc}) and wanted to share my live React/Next.js + Node.js + PostgreSQL systems.`,
        };
      })
      .filter((r) => isTargetRole(r.roleTitle, r.location, r.description));
  } catch {
    return [];
  }
}

async function fetchWorkdayBoard(
  company: string,
  token: string
): Promise<DiscoveredRole[]> {
  try {
    const [host, site] = token.split('/');
    if (!host || !site) return [];
    const tenant = host.split('.')[0];

    const res = await fetch(`https://${host}/wday/cxs/${tenant}/${site}/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0',
      },
      body: JSON.stringify({
        appliedFacets: {},
        limit: 20,
        offset: 0,
        searchText: 'Software Engineer India',
      }),
      signal: AbortSignal.timeout(10_000),
    });

    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) return [];

    const data = (await res.json()) as {
      jobPostings?: Array<{
        title: string;
        externalPath: string;
        locationsText?: string;
      }>;
    };

    return (data.jobPostings || [])
      .map((job) => {
        const loc = job.locationsText || 'India';
        const pathPart = job.externalPath.startsWith('/')
          ? job.externalPath
          : `/${job.externalPath}`;
        return {
          company,
          roleTitle: job.title,
          location: loc,
          jobUrl: `https://${host}/${site}${pathPart}`,
          source: 'Workday ATS',
          description: '',
          customHook: `Saw your ${job.title} opening at ${company} (${loc}) and wanted to share my production React/Next.js + Node.js + PostgreSQL work.`,
        };
      })
      .filter((r) => isTargetRole(r.roleTitle, r.location, r.description));
  } catch {
    return [];
  }
}

async function fetchBoardByType(
  name: string,
  atsType: AtsType,
  atsToken: string
): Promise<DiscoveredRole[]> {
  if (atsType === 'greenhouse') return fetchGreenhouseBoard(name, atsToken);
  if (atsType === 'lever') return fetchLeverBoard(name, atsToken);
  if (atsType === 'ashby') return fetchAshbyBoard(name, atsToken);
  if (atsType === 'smartrecruiters') return fetchSmartRecruitersBoard(name, atsToken);
  return fetchWorkdayBoard(name, atsToken);
}

async function sendTelegramAlert(
  roles: Array<{ company: string; roleTitle: string; location: string; score: number; jobUrl: string }>
) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!botToken || !chatId || roles.length === 0) return;

  const lines = roles
    .slice(0, 5)
    .map((r) => `• ${r.company} — ${r.roleTitle} (${r.location}) [${r.score}%]\n${r.jobUrl}`)
    .join('\n\n');

  const text = `New High-Match Product Roles:\n\n${lines}`;

  try {
    await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    });
  } catch {
    // Never fail discovery if Telegram notification fails
  }
}

export interface CompanyRecord {
  id: number;
  name: string;
  ats_type: AtsType;
  ats_token: string;
  enabled: boolean;
  last_polled_at: string | null;
  created_at: string;
}

export async function ensureCompanyTables(): Promise<CompanyRecord[]> {
  const pool = getPool();
  await pool.query(`
    ALTER TABLE leads ADD COLUMN IF NOT EXISTS match_score INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE leads ADD COLUMN IF NOT EXISTS matched_skills TEXT;
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS companies (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      ats_type TEXT NOT NULL CHECK (ats_type IN ('greenhouse', 'lever', 'ashby', 'smartrecruiters', 'workday')),
      ats_token TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      last_polled_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (ats_type, ats_token)
    )
  `);
  await pool.query(`
    ALTER TABLE companies ADD COLUMN IF NOT EXISTS last_polled_at TIMESTAMPTZ;
    ALTER TABLE companies DROP CONSTRAINT IF EXISTS companies_ats_type_check;
    ALTER TABLE companies ADD CONSTRAINT companies_ats_type_check
      CHECK (ats_type IN ('greenhouse', 'lever', 'ashby', 'smartrecruiters', 'workday'));
  `);

  for (const c of VERIFIED_ATS_COMPANIES) {
    await pool.query(
      `INSERT INTO companies (name, ats_type, ats_token)
       VALUES ($1, $2, $3)
       ON CONFLICT (ats_type, ats_token) DO NOTHING`,
      [c.name, c.atsType, c.atsToken]
    );
  }

  const res = await pool.query<CompanyRecord>(
    'SELECT * FROM companies ORDER BY enabled DESC, id ASC'
  );
  return res.rows;
}

export async function discoverAndStoreJobs(): Promise<{
  checked: number;
  inserted: number;
}> {
  const pool = getPool();
  const allCompanies = await ensureCompanyTables();
  const enabledCompanies = allCompanies.filter((c) => c.enabled);

  const batches = await Promise.all(
    enabledCompanies.map((c) => fetchBoardByType(c.name, c.ats_type, c.ats_token))
  );
  const discovered = batches.flat();

  if (enabledCompanies.length > 0) {
    await pool.query(
      'UPDATE companies SET last_polled_at = NOW() WHERE id = ANY($1::int[])',
      [enabledCompanies.map((c) => c.id)]
    );
  }

  let inserted = 0;
  const highMatchAlerts: Array<{
    company: string;
    roleTitle: string;
    location: string;
    score: number;
    jobUrl: string;
  }> = [];

  for (const item of discovered) {
    const safeUrl = sanitizeHttpUrl(item.jobUrl);
    if (!safeUrl) continue;

    const company = sanitizeSingleLine(item.company);
    const roleTitle = sanitizeSingleLine(item.roleTitle);
    if (!company || !roleTitle) continue;

    const location = sanitizeSingleLine(item.location) || 'India / Remote';
    const { score, matchedSkills } = scoreRoleMatch(roleTitle, location, item.description);

    const draft = await generatePersonalizedDraft({
      company,
      roleTitle,
      location,
      customHook: item.customHook,
    });

    const res = await pool.query(
      `INSERT INTO leads (
        company, role_title, location, job_url, source, custom_hook, subject, body, match_score, matched_skills, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'draft')
      ON CONFLICT DO NOTHING
      RETURNING id`,
      [
        company,
        roleTitle,
        location,
        safeUrl,
        item.source,
        sanitizeSingleLine(item.customHook),
        sanitizeSingleLine(draft.subject) || draft.subject,
        draft.body,
        score,
        matchedSkills.join(', ') || null,
      ]
    );

    if ((res.rowCount ?? 0) > 0) {
      inserted += 1;
      if (score >= 65) {
        highMatchAlerts.push({
          company,
          roleTitle,
          location,
          score,
          jobUrl: safeUrl,
        });
      }
    }
  }

  await sendTelegramAlert(highMatchAlerts);

  return { checked: discovered.length, inserted };
}
