# Deploying Bossie AI to production

This is a checklist, not a guarantee. Services change their screens and limits, so check each provider's current documentation. Do the whole flow with test or sandbox settings first.

## 0. Before you start
- Run: npm run typecheck, npm test, npm run test:isolation, npm run test:e2e. Fix failures first.
- Run npm audit and read the results. Do not run npm audit fix --force blindly.
- Use a NEW Supabase project for production. Never reuse the development database, which contains test users and fake subscriptions.
- Get legal review of the privacy policy, terms, consent wording, refund policy and the investor outreach feature (docs/LEGAL_REVIEW.md). Do not launch publicly before that.

## 1. Accounts you need
GitHub, Vercel (or another Next.js host), Supabase, Razorpay (live mode needs completed business verification), Resend (with a domain you own), your AI provider, your search provider (Tavily), and a domain name.

## 2. Production database (Supabase)
1. Create a new project. Choose the region closest to your users (for India, Mumbai if offered). Save the database password.
2. In the SQL Editor, run the migration files from supabase/migrations in this order, one at a time, waiting for Success each time: 0001_foundation, 0002_auth_onboarding, 0003_ideas_interview, 0004_analysis, 0005_financial, 0006_tasks_milestones, 0007_toolkit, 0008_funding, 0009_billing, 0010_admin, 0011_privacy, 0012_video_interview, 0013_outreach, 0014_outreach_agent, 0015_isolation, 0016_service_role_grants. Ignore empty stub files.
3. If a later step says "permission denied for table", the grants are missing. Tell your developer or support before continuing, because the app depends on them.
4. Authentication settings: set Site URL to your real https domain. Add your domain plus /auth/callback to Redirect URLs. Remove localhost URLs from production. Turn Confirm email ON. Set up custom SMTP (for example Resend SMTP) because the built-in email is heavily rate limited.
5. Copy the project URL, the public (anon or publishable) key and the secret (service) key. The secret key is for the server only.

## 3. Environment variables (Vercel project settings)
Public (safe to expose): NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_SITE_URL (your https domain, no trailing slash), NEXT_PUBLIC_BRAND_NAME, NEXT_PUBLIC_SUPPORT_EMAIL.
Secret (server only, never prefix with NEXT_PUBLIC): SUPABASE_SERVICE_ROLE_KEY, LLM_BASE_URL, LLM_API_KEY, LLM_MODEL, STT_MODEL (and STT_BASE_URL, STT_API_KEY if speech uses a different provider), TAVILY_API_KEY, RESEND_API_KEY, OUTREACH_FROM_EMAIL, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET.
Create fresh keys for production. Never reuse a key that has appeared in a chat, screenshot or git history.

## 4. Deploy
1. Push the code to GitHub. Check that .env.local is not in the repository.
2. In Vercel choose Add New Project, import the repository, and add the environment variables above.
3. Deploy. Several pages set a maximum run time (the analysis and interview pages). If the deploy complains about your plan's limit, lower those numbers.
4. Add your domain in the Vercel project settings and set the DNS records your registrar needs. HTTPS is automatic, and the app sends an HSTS header in production.

## 5. Email
- In Resend, add and verify your domain (add the DNS records it shows). Set OUTREACH_FROM_EMAIL to an address on that domain.
- Send a test signup email and a test password-reset email and check they arrive and the links open on your real domain.

## 6. Payments (Razorpay)
1. First test everything with test keys on the deployed site.
2. For live: switch to live keys, then create a live-mode webhook with the URL https://YOUR-DOMAIN/api/razorpay/webhook, a NEW secret, and the subscription events (authenticated, activated, charged, pending, halted, cancelled, completed, paused, resumed). Put that secret in RAZORPAY_WEBHOOK_SECRET.
3. Test-mode plan ids do not work in live mode. Use a fresh production database (the app creates plans on the first checkout), or clear the razorpay_plan_id columns in the plans table.
4. Make one small real payment, confirm the plan activates, the payment appears in history, and the webhook shows a 200 response in Razorpay. Then cancel it and confirm access until the period end.
5. Taxes and GST invoices are not handled by the app. Ask your accountant.

## 7. Your admin account
Sign up on the live site, verify the email, then in the Supabase SQL Editor run: update public.user_roles set role = 'admin' where user_id = (select id from auth.users where email = 'YOUR EMAIL'); Use a strong, unique password and an email account with two-step verification.

## 8. Monitoring and backups
- Error monitoring: add Sentry (or similar). The command npx @sentry/wizard@latest -i nextjs sets it up, but check what it changes before committing. The admin Errors page is only a basic log.
- Uptime: point a free uptime monitor at https://YOUR-DOMAIN/api/health and alert on anything but 200.
- Backups: check what backups your Supabase plan includes and test a restore at least once.
- Watch Supabase usage, AI provider usage and Razorpay for unusual activity. Use the admin Usage page for AI calls.

## 9. After deploying
- Run the browser tests against the live site: set E2E_BASE_URL to your domain and run npm run test:e2e.
- Do the Lighthouse check in Chrome DevTools on the home, pricing and dashboard pages for performance and accessibility. Fix anything below your target.
- Manually check: signup with email verification, onboarding, an idea and interview, analysis, plan, deck downloads, funding page, a payment, data export, a deletion request handled by an admin, and a suspended account being blocked.
- Test on a real phone.

## 10. Known gaps
- No automatic breach notification process, age check or parental consent flow, or re-consent when policies change.
- Only English is supported. PDFs cannot show Hindi or other scripts.
- Replies to investor outreach are logged by hand. Delivery of emails is not tracked.
- Rate limits trust the IP header your host sets.
- Data retention periods are placeholders for legal review.

## Daily reminder job
Set CRON_SECRET (a long random string) and optionally NOTIFY_FROM_EMAIL in the host settings. vercel.json schedules /api/cron/daily once a day; the host sends the secret as a Bearer token. Check your plan's cron limits. Test first with ?dry=1. Run migration 0018.
