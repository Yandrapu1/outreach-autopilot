export interface DraftInput {
  company: string;
  contactName?: string | null;
  roleTitle: string;
  location?: string | null;
  customHook?: string | null;
}

export interface GeneratedDraft {
  subject: string;
  body: string;
  usedAi: boolean;
}

const DEFAULT_PORTFOLIO = 'https://yandrapu-pradeep.vercel.app';
const DEFAULT_RESUME = 'https://yandrapu-pradeep.vercel.app/pradeep_resume.pdf';
const DEFAULT_SENDER = 'Yandrapu Pradeep';

export function buildDeterministicDraft(input: DraftInput): GeneratedDraft {
  const sender = process.env.SENDER_NAME || DEFAULT_SENDER;
  const portfolio = process.env.PORTFOLIO_URL || DEFAULT_PORTFOLIO;
  const resume = process.env.RESUME_URL || DEFAULT_RESUME;

  const greetingName = input.contactName?.trim()
    ? input.contactName.trim().split(/\s+/)[0]
    : `${input.company} team`;

  const hookLine = input.customHook?.trim()
    ? `${input.customHook.trim()}\n\n`
    : `I saw your opening for ${input.roleTitle} at ${input.company} and wanted to reach out directly.\n\n`;

  const subject = `${input.roleTitle} at ${input.company} — Full-Stack Product Builder (Next.js / Node / Postgres)`;

  const body = `Hi ${greetingName},

${hookLine}Over the past year I've shipped 5+ live production platforms end-to-end (React/Next.js, TypeScript, Node.js, PostgreSQL)—including UI/UX, technical SEO, HTTP-only JWT + RBAC admin portals, Razorpay/Stripe webhooks, and Ubuntu/Nginx VPS deployments with 99.9% uptime.

Two quick live examples:
- Bagel Master (UK client): https://bagelmaster.co.uk (Stripe + zero-loss Neon-to-VPS PostgreSQL migration)
- Fittza: https://fittza.com (storefront + RBAC admin & Razorpay webhooks)

Portfolio & architecture notes: ${portfolio}
Resume: ${resume}

Would love to jump on a quick 10-minute chat or take a practical build assignment if you're still hiring.

Best,
${sender}
Hyderabad, India`;

  return { subject, body, usedAi: false };
}

export async function generatePersonalizedDraft(
  input: DraftInput
): Promise<GeneratedDraft> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const fallback = buildDeterministicDraft(input);

  if (!apiKey) {
    return fallback;
  }

  const sender = process.env.SENDER_NAME || DEFAULT_SENDER;
  const portfolio = process.env.PORTFOLIO_URL || DEFAULT_PORTFOLIO;
  const resume = process.env.RESUME_URL || DEFAULT_RESUME;

  const prompt = `Write a concise, natural, plain-text cold outreach email (under 130 words) from ${sender} (Hyderabad, India) applying for "${input.roleTitle}" at "${input.company}" (${input.location || 'Hyderabad/Remote'}).
Recipient name: ${input.contactName || 'Hiring Team'}.
Context/Hook: ${input.customHook || 'Fast-growing product startup hiring full-stack builders.'}

Candidate verified facts (do NOT invent anything else):
- 1+ yr experience shipping 5+ live production apps (React.js, Next.js, TypeScript, Node.js, Express, PostgreSQL)
- Strong in UI/UX, technical SEO, HTTP-only JWT + OAuth + RBAC admin portals, Razorpay/Stripe webhooks, Linux VPS/Nginx/PM2 (99.9% uptime)
- Shipped UK client platform bagelmaster.co.uk with Stripe + zero-loss PostgreSQL migration, and fittza.com with RBAC + Razorpay webhooks
- Portfolio: ${portfolio}
- Resume: ${resume}

Return valid JSON only with keys "subject" and "body". Plain text only, no markdown, no buzzwords.`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.5,
          },
        }),
      }
    );

    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return fallback;

    const parsed = JSON.parse(rawText) as { subject?: string; body?: string };
    if (parsed.subject && parsed.body) {
      return {
        subject: parsed.subject.trim(),
        body: parsed.body.trim(),
        usedAi: true,
      };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function buildFollowupBody(lead: {
  company: string;
  contact_name: string | null;
  role_title: string;
}): string {
  const sender = process.env.SENDER_NAME || DEFAULT_SENDER;
  const portfolio = process.env.PORTFOLIO_URL || DEFAULT_PORTFOLIO;
  const greetingName = lead.contact_name?.trim()
    ? lead.contact_name.trim().split(/\s+/)[0]
    : `${lead.company} team`;

  return `Hi ${greetingName},

Just floating this back up in case it got buried—still very interested in contributing to ${lead.company} as a ${lead.role_title}.

If helpful, happy to share a quick walkthrough of my live Next.js + Node.js + PostgreSQL systems (${portfolio}) or complete a practical take-home build.

Best,
${sender}`;
}
