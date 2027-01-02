# Legal review checklist (for a qualified Indian lawyer)

This software has privacy and security features. Having features is not the same as being compliant.

## Texts
- Privacy Policy, Terms and Conditions, consent wording and refund policy: all are drafts.
- Notice content and language: what must be shown at the point of collection, and in which languages.

## DPDP Act 2023 and DPDP Rules 2025
- Which obligations apply to you today (check the current commencement dates) and which are phased in.
- Whether you are a Data Fiduciary or Significant Data Fiduciary, and any registration, officer or audit duties.
- Time limits for responding to access, correction and deletion requests. The admin queue has no automatic deadline.
- Grievance officer details and the published grievance process.
- Personal data breach response and notification procedure (none is built).
- Children under 18: verifiable parental consent rules. The app has NO age check.
- Transfers outside India: Supabase region, the AI provider and the hosting provider.
- Processor agreements with Supabase, the AI provider, Razorpay and the host.

## Retention
- How long to keep payment records (accounting and tax law). The app keeps them without the person's name after deletion.
- How long to keep security audit logs. Older entries may contain email addresses in their details.
- Retention periods for error logs, webhook records, AI usage logs and generated documents. Current values are placeholders.

## Money
- GST invoicing and tax treatment of subscriptions (the app generates no invoices).
- Terms for cancellation, renewals and refunds.

## Video interview
- Recordings of a person's face and voice are personal data. Confirm the lawful basis, consent wording and retention period.
- Audio is sent to a third-party speech-to-text provider and transcripts go to the AI provider. Confirm agreements, data location and whether they keep or train on the data.
- Recording consent is stored with a policy version. There is no re-consent flow when the policy changes.
- The app deliberately does not analyse faces, voices or emotions. Keep it that way unless counsel and a bias review approve.
- Orphaned uploads (a tab closed mid-upload) can remain until the account is deleted.Hope it finds well

## Investor outreach
- The app stores third parties' names, emails and LinkedIn links that users add. Confirm the lawful basis, notice, retention and the rights of those people.
- Unsolicited commercial email to individuals: confirm the rules that apply in India and where recipients live, plus identification and opt-out requirements. The app adds an opt-out line and a shared opt-out list (hashes only).
- Emails are sent from the operator's domain on behalf of a user. Confirm liability, terms of use and acceptable-use rules for users.
- The sender provider (Resend) processes recipients' addresses. Confirm the agreement and data location.
- LinkedIn messages are deliberately NOT automated because that breaks LinkedIn's terms.

## Investor search agent
- The app fetches public web pages and stores organization names, role email addresses and LinkedIn company links found on them. Confirm the lawful basis, notice and the rights of the people behind those addresses.
- Only role addresses on the organization's own domain are accepted, never personal addresses. Confirm this is enough.
- Confirm the terms of the search provider and of the sites being read (the agent does not read robots.txt).
- Cold email from the operator's domain on behalf of users: confirm the rules, sender identification, opt-out handling and who is responsible.

## Interview calls with guests
- Guests (not account holders) have their video and audio streamed to the host, and their voice is included in the host's recording and transcript. Confirm notice, consent wording and what happens to guest data.
- Calls are peer to peer through public STUN servers. Connection setup messages pass through Supabase Realtime. Confirm the data location and agreement.
- The invite link is a bearer secret valid for 4 hours. Anyone who has it can join.

## Language cookie and Hindi text
- A cookie named lang stores the language choice for a year. Confirm notice wording for it.
- Hindi text was AI-drafted. Have a native speaker and your lawyer review all Hindi wording, especially disclaimers, before launch.
