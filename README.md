# Outreach Autopilot — 100% Free Job & Startup Outreach System

A full-stack outreach automation CRM built on **Next.js (App Router) + TypeScript + Tailwind CSS + Neon PostgreSQL + GitHub Actions Cron + Gmail SMTP**.  
Zero paid servers required (**₹0/month**).

## Architecture

1. **Vercel (Free Tier):** Hosts the protected admin dashboard (`/`) and REST API (`/api/leads`, `/api/auth/login`).
2. **Neon PostgreSQL (Free Tier):** Stores startup leads, personalized email drafts, deduplication constraints (`leads_unique_email_idx`, `leads_unique_job_url_idx`), and `email_logs`.
3. **GitHub Actions (Free Tier — 2,000+ mins/mo):**
   - `discover-jobs.yml`: Runs daily at 9:00 AM IST to fetch matching remote/India roles and insert `draft` leads.
   - `outreach-cron.yml`: Runs Mon–Fri (10 AM, 12 PM, 2 PM, 4 PM IST) to send staggered batches (max 5 per run, capped by `DAILY_EMAIL_LIMIT`) for `approved` leads and sends threaded 5-day follow-ups (`In-Reply-To`).
4. **Gmail App Password (Free):** Sends plain-text emails directly from your Gmail account for maximum primary-inbox deliverability.

---

## Step-by-Step Free Setup (15 Minutes)

### 1. Create Free Neon PostgreSQL Database
1. Sign up at [neon.tech](https://neon.tech) (no credit card needed).
2. Create a project (choose **Singapore / AWS ap-southeast-1** for low latency from India).
3. Copy your connection string (`postgresql://...sslmode=require`).

### 2. Create a Gmail App Password
1. Go to [myaccount.google.com/security](https://myaccount.google.com/security) and ensure **2-Step Verification** is ON.
2. Search for **App passwords**, create one named `Outreach Autopilot`, and copy the 16-character code.

### 3. Initialize Local Env & Database Tables
```bash
cp .env.example .env
# Fill in DATABASE_URL, ADMIN_PASSWORD, GMAIL_USER, and GMAIL_APP_PASSWORD

npm install
npm run db:init
npm run dev
```
Open `http://localhost:3000` and unlock with `ADMIN_PASSWORD`.

*(Tip: Fix your portfolio resume link from `/pradeep_resumu.pdf` to `/pradeep_resume.pdf` or set `RESUME_URL` in `.env` to match your live resume URL.)*

### 4. Deploy Dashboard to Vercel (Free)
1. Push `outreach-autopilot` to a **private GitHub repository**.
2. Import the repo at [vercel.com](https://vercel.com) and add these Environment Variables:
   - `DATABASE_URL`
   - `ADMIN_PASSWORD`
   - `GMAIL_USER`
   - `GMAIL_APP_PASSWORD`
   - `SENDER_NAME` (`Yandrapu Pradeep`)
   - `PORTFOLIO_URL` (`https://yandrapu-pradeep.vercel.app`)
   - `RESUME_URL` (`https://yandrapu-pradeep.vercel.app/pradeep_resume.pdf`)
   - `GEMINI_API_KEY` *(optional — free tier from Google AI Studio for custom hooks)*

### 5. Enable GitHub Actions Cron Workers (Free)
In your GitHub repository → **Settings → Secrets and variables → Actions → New repository secret**, add:
- `DATABASE_URL`
- `GMAIL_USER`
- `GMAIL_APP_PASSWORD`
- `SENDER_NAME`
- `PORTFOLIO_URL`
- `RESUME_URL`
- `DAILY_EMAIL_LIMIT` (e.g. `18`)
- `FOLLOWUP_AFTER_DAYS` (e.g. `5`)
- `GEMINI_API_KEY` *(optional)*

Then go to the **Actions** tab on GitHub, enable workflows, and test **Run workflow** manually once!
