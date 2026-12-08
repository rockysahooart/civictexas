# Network access, VPN compatibility and domain reputation

An audit of whether texascivic.org can be reached from VPNs, privacy-focused DNS, filtered networks and other
countries. It records what was tested, what was found, what was changed, and what depends on others.

The tests ran on the evening of 7 December 2026, Central time (early on 8 December UTC), about a day after
the domain was registered. Rerun them after changes to DNS, Vercel settings or the domain.

## Summary

- **No VPN, proxy or country is blocked by the site or by Vercel.** The site has no middleware, no
  `vercel.json`, no geographic rules and no user-agent rules. The Vercel firewall has no custom rules. In the
  past day it challenged or denied only scanners.
- **DNS, TLS and redirects are correct** on the apex and on www. 22 public resolvers answered correctly over
  plain DNS, including filtering, family and VPN-provider resolvers. Mullvad's three resolvers, NextDNS and
  Quad9 also answered correctly over DNS over HTTPS.
- **Requests from about 40 datacenter networks in about 35 countries succeeded.** The exceptions were two
  timeouts that appear to be on the probes' side, and three 500 errors. The 500s were not caused by the network:
  a burst of simultaneous requests filled the database connection pooler. This change fixes that.
- **No security vendor that could be checked automatically flags the domain.** The domain is new, so most
  vendors have not categorized it yet. That, not a bad reputation, is the main remaining risk. Corporate and
  VPN "newly registered domain" filters may block it for roughly 30 days after registration.
- **Not tested: real VPN tunnels.** No consumer VPN client was connected during this audit. VPN-provider DNS
  resolvers and datacenter exit networks were tested, but that is not the same as testing through a VPN app.
  The checklist at the end covers that.

## DNS, certificates and redirects

| Check | Result |
| --- | --- |
| Registrar, nameservers | Bought through Vercel (WHOIS registrar: Name.com), auto-renewing; `ns1.vercel-dns.com`, `ns2.vercel-dns.com`. Registered 2026-12-08 03:33 UTC. |
| Apex A records | 216.198.79.1, 216.198.79.65, 64.29.17.1, 64.29.17.65 (Vercel). No AAAA records (IPv4 only). |
| www | Resolves to the same Vercel addresses. |
| DNSSEC | Not enabled (no DS record). Optional; not required for access. |
| CAA | Allows letsencrypt.org, pki.goog and sectigo.com. |
| Certificates | Let's Encrypt, separate certificates for the apex and www, valid until 8 March 2027. Vercel renews them. |
| TLS | TLS 1.2 and TLS 1.3 both negotiate. |
| HSTS | `max-age=63072000` (two years). No `preload`, so no commitment to the browser preload list. |
| http → https | 308 Permanent Redirect. |
| www → apex | 308 Permanent Redirect, path preserved. |
| civictexas-seven.vercel.app | 307 Temporary Redirect to texascivic.org, path preserved. Certificate `*.vercel.app` (Google Trust Services). |
| Mail records | No MX. SPF `v=spf1 -all` and DMARC `v=DMARC1; p=reject; adkim=s; aspf=s`, added during this audit (see below). |

The `.org` zone caches a "domain does not exist" answer for one hour (SOA negative TTL 3600 s). A resolver that
looked the domain up before its nameservers were live can therefore keep failing for up to an hour. That was the
cause of "Safari can't find the server" on one phone on launch day. It cleared without changes.

## Filtered and privacy-focused DNS

Each resolver was asked for `texascivic.org`, `www.texascivic.org`, and `example.com` as a control.

| Resolver | Result |
| --- | --- |
| Cloudflare 1.1.1.1, 1.1.1.2 (malware), 1.1.1.3 (family) | Correct answer |
| Google 8.8.8.8 | Correct answer |
| Quad9 9.9.9.9 and 9.9.9.11 (threat blocking) | Correct answer; also correct over DNS over HTTPS |
| OpenDNS Home, OpenDNS FamilyShield | Correct answer |
| CleanBrowsing Security, CleanBrowsing Family | Correct answer |
| AdGuard Default, AdGuard Family | Correct answer |
| Control D malware, Control D ads and malware | Correct answer |
| Comodo Secure DNS | Correct answer |
| NordVPN DNS 103.86.96.100 | Correct answer |
| Surfshark DNS 162.252.172.57 | Correct answer |
| Mullvad DNS (unfiltered, base, all filters) | Plain DNS refused every query, the control included; Mullvad serves only encrypted DNS. Over DNS over HTTPS: correct answer on all three. |
| NextDNS (DNS over HTTPS, default profile) | Correct answer |
| DNS4EU Protective, Protective + Child | Correct answer |
| UltraDNS Threat Protection | Correct answer |
| Yandex Safe | Correct answer |
| Level3 4.2.2.2 | Correct answer |
| dns0.eu | No answer for any name, the control included (service offline). Not a block. |

No resolver blocked or redirected the domain. A NextDNS user who has turned on the optional "Block newly
registered domains" setting would be blocked for its first 30 days; the default profile does not block it.

## Access from other networks and countries

[check-host.net](https://check-host.net) sent HTTP requests from its datacenter nodes. Datacenter addresses
are the kind VPN exits use, so this is the nearest free substitute for VPN egress testing. It is not a VPN test.

| URL | Result |
| --- | --- |
| `https://texascivic.org/` | 38 of 40 nodes: 200 OK. Hong Kong: 500. Iran (ir6): connection timeout. |
| `https://texascivic.org/calendar` | 37 of 40 nodes: 200 OK. Vietnam: 500. Romania (ro1), Russia (ru1): connection timeout. |
| `https://civictexas-seven.vercel.app/` | 38 nodes: 307 to texascivic.org. One node pending, one no answer. |

No node received a 403, a challenge page or a block page.

The timeouts look like probe-side problems. The same Romania node loaded the homepage in 4 s but timed out on
/calendar. Three other Iranian nodes and four other Russian nodes succeeded.

**The 500s were a capacity problem, not a network one.** Vercel's runtime logs show three
`(EMAXCONN) max client connections reached, limit: 200` errors (two on `/`, one on `/calendar`). They happened
within the same four seconds as the probes. About 80 probe requests that query the database arrived within
those few seconds. Each serverless
instance opens up to five pooled connections, so a burst like that fills Supabase's 200-client pooler limit. A
follow-up burst of 40 simultaneous homepage requests and 40 simultaneous /calendar requests returned 200 on
every request. Any traffic spike would cause the same failure for any visitor, on a VPN or not.

## Vercel firewall, protection and rate limits

Read from the Vercel dashboard; nothing was changed.

| Setting | State |
| --- | --- |
| System mitigations (DDoS) | Active. Left as is. |
| Custom firewall rules | None. |
| Bot protection | Off. |
| AI bots | Allowed. |
| BotID | Not set up. |
| OWASP managed rules | Not available on the Hobby plan. |
| Deployment protection | "Standard Protection": preview and per-deployment URLs need a Vercel login; production domains are public. No password protection, no trusted-IP list. |

Firewall activity over the past day: 32.2k requests allowed, 103 challenged, 14 denied.

- **Challenged:** the DDoS mitigation challenged 103 requests from a scanner calling itself `TLM-Audit-Scanner/2.0`,
  three from `Go-http-client/2.0`, and two from out-of-date browser strings typical of bots.
- **Denied:** all from the LeakIX scanner (`l9scan`), denied by Vercel's managed "malicious client" list.
- **Not challenged:** the 80-request concurrency burst above, sent from one residential address.

So the firewall currently stops scanners and nothing else. Vercel's system mitigations are always on, and should stay
that way. If a VPN user is ever shown a challenge, the narrow fix is a custom rule that
bypasses challenges for that path. Don't disable the system mitigations to fix it.

The only address-aware code in the app is the rate limit on problem reports
(`supabase/migrations/20261203000002_report_rate_limits.sql`): five reports per submitter per hour, 20 per bill
per day, 200 site-wide per hour. The submitter is identified by a hash of the address that rotates daily, and
the address itself is never stored. Many VPN users share one exit address, so on a busy exit the fifth
report in an hour could block the next person on that exit. Reading the site is never rate-limited. This was
left as is: the limit only affects report submissions, and loosening it would weaken spam protection.

## Domain reputation

| Service | Result | How it was checked |
| --- | --- | --- |
| Google Safe Browsing | Not flagged ("no available data") for texascivic.org and the vercel.app address | Transparency Report lookup |
| VirusTotal | 0 of 92 vendors flag it; no categories assigned yet | Domain report |
| Spamhaus DBL | Not listed | DNS query, with Spamhaus's test domain as a control (listed) |
| SURBL | Not listed | DNS query, with the SURBL test entry as a control |
| URIBL | Not listed | DNS query, with the URIBL test entry as a control |
| Cloudflare Radar | "Categorization information currently unavailable" (not yet categorized) | Domain page |
| Cisco Talos | Not checked: the lookup page requires a browser challenge | Manual lookup needed |
| Fortinet FortiGuard | Not checked: the lookup page refused automated access | Manual lookup needed |
| Palo Alto Networks URL filtering | Not checked: the lookup requires a CAPTCHA | Manual lookup needed |
| Broadcom (Symantec) Site Review | Not checked: the lookup requires a CAPTCHA | Manual lookup needed |
| McAfee / Trellix TrustedSource | Not checked: the lookup requires a CAPTCHA | Manual lookup needed |
| Zscaler URL lookup | Not checked: requires an account or CAPTCHA | Manual lookup needed |

No incorrect classification was found. The CAPTCHA was not bypassed on the six services marked "Manual lookup
needed", so their results are unknown. For a domain registered a day ago, they most likely say "not rated" or
"newly registered".

### Why some networks may still block it for a while

Many enterprise firewalls, school filters and VPN "threat protection" features block domains that are only a
few days or weeks old. They do this for every new domain, whatever its content. Examples include Cisco Umbrella
(newly seen domains), Palo Alto and Zscaler (newly registered domain categories), Cloudflare Gateway, NordVPN
Threat Protection and the optional NextDNS setting. These blocks usually lift on their own after about 30 days.
A vendor category ("Government / Politics" or "News") often lifts them sooner, because policies are written per
category.

## False-positive and categorization requests

Use these if a reader reports a block, or to ask for a category ahead of time. Each one is a public submission
from the site owner, so make it yourself. Suggested category: Government / Legal, or Politics. Suggested
description: "Nonpartisan, nonprofit public information site that tracks Texas legislation from official state
sources."

| Vendor | Where to submit | Notes |
| --- | --- | --- |
| Cisco Talos (also Umbrella and Meraki) | talosintelligence.com → Reputation Center → Support → "Web categorization" or "Reputation" ticket | Needs a free Cisco account. |
| Fortinet FortiGuard | fortiguard.com/webfilter → "Submit for review" | Choose the suggested category. No account needed. |
| Palo Alto Networks | urlfiltering.paloaltonetworks.com → "Request change" | Free; asks for an email address. |
| Broadcom / Symantec (Blue Coat) | sitereview.bluecoat.com → look up the URL → "Request a review" | Free. |
| McAfee / Trellix | trustedsource.org → "Check single URL" → "Request a re-categorization" | Free. |
| Zscaler | sitereview.zscaler.com → look up the URL → "Suggest a different category" | Free. |
| Cloudflare (Radar, Gateway, 1.1.1.3) | radar.cloudflare.com/domains/feedback | Domain categorization feedback form. |
| Google Safe Browsing | safebrowsing.google.com/safebrowsing/report_error/ | Only if Google ever flags it; also Search Console → Security issues. |
| Microsoft Defender SmartScreen | microsoft.com/wdsi/support/report-unsafe-site → "Report an incorrectly blocked site" | Only if Edge or Windows shows a warning. |
| Quad9 | quad9.net → Support → "Report a false positive" | Quad9 blocks only on threat feeds; it currently resolves. |
| NextDNS | help.nextdns.io or the domain in the user's own allowlist | Newly-registered blocking is a per-user setting. |
| AdGuard DNS | reports.adguard.com | AdGuard DNS currently resolves the domain. |
| Spamhaus DBL | check.spamhaus.org → "Request removal" | Only if listed; it is not. |
| VirusTotal | Ask the flagging vendor directly. VirusTotal shows vendors' verdicts but cannot change them. | No vendor flags it. |

## The vercel.app address as a temporary alternative

`civictexas-seven.vercel.app` redirects to texascivic.org. It cannot act as a fallback while it redirects,
because a network that blocks texascivic.org also blocks where the redirect leads.

For a reader whose network blocks the new domain, it could serve the site directly instead. Here is what that
involves:

- **How:** Vercel → Project → Settings → Domains → `civictexas-seven.vercel.app` → Edit → set it to serve the
  production deployment instead of redirecting. Free, and reversible at any time.
- **Reputation:** `*.vercel.app` addresses share vercel.app's long-established reputation, so most filters allow
  them. Some schools and companies block all of `*.vercel.app` because anyone can publish there, so this helps
  some networks, not all.
- **Search indexing:** this change adds `X-Robots-Tag: noindex` to every response served on the vercel.app
  host. Search engines would therefore keep indexing only texascivic.org. While the redirect is in place the
  header is never sent, because Vercel redirects before the app runs.
- **Links:** sitemap, robots.txt and social metadata already use texascivic.org (`NEXT_PUBLIC_SITE_URL`), so
  pages served on the old address still point people to the new one.
- **Recommendation:** keep the redirect unless readers report a block. Switching costs nothing, and the noindex
  header means it can be done in a minute if needed. After about 30 days, once the new domain is categorized,
  switch back to the redirect.

## Changes made in this audit

1. **Pooler saturation is retried, then shown as "data unavailable".**
   - `web/src/lib/db-errors.ts` recognizes Supabase's `EMAXCONN` error and Postgres's "too many connections"
     (53300).
   - `web/src/lib/db.ts` retries such a query twice, after about 0.2 s and about 0.6 s. The pooler refuses the
     connection before any query runs, so a retry cannot repeat a write.
   - If the retries also fail, the error is treated as "data unavailable", which each page already handles
     with a message, instead of a 500 error.
   - Unit tests are in `web/src/lib/lib.test.ts`.
2. **`X-Robots-Tag: noindex` on the vercel.app host** (`web/next.config.ts`), as described above.
3. **SPF and DMARC records**, added in Vercel → Domains → texascivic.org → DNS records with the owner's
   approval. The domain sends no email, so these say so and stop others from sending mail that claims to be
   from it. Some reputation services also count missing records against a domain. Both resolve at Vercel's
   nameservers and at Cloudflare, Google and Quad9.
   - `TXT` on `@`: `v=spf1 -all`
   - `TXT` on `_dmarc`: `v=DMARC1; p=reject; adkim=s; aspf=s`

   Replace both records before the domain ever starts sending email, or that mail will be rejected.

Nothing else was changed in Vercel or DNS, and nothing in Supabase. No protection was turned off and no paid
service was added.

## Recommended, needs the owner's approval

- **Categorization requests** to the vendors above, so category-based policies allow the site sooner.
- **The vercel.app fallback**, only if readers report a block.

## Remaining external dependencies

- Vendor categorization of a new domain: weeks, and outside this project's control.
- Newly-registered-domain blocks on corporate, school and VPN filters: usually lift after about 30 days.
- Supabase's pooler limit of 200 clients is fixed for this plan. The retry absorbs short bursts. Sustained
  traffic well beyond today's would need caching of the public pages or a larger plan. A larger plan costs
  money, so it needs approval.
- Vercel's system DDoS mitigations decide on their own whom to challenge. No real visitor has been challenged
  so far.

## Checklist for testing through real VPNs

Nobody tested real VPNs in this audit. Run this before claiming VPN compatibility.

1. Connect the VPN app (NordVPN, Proton VPN free tier, Mullvad, Surfshark, iCloud Private Relay, Cloudflare
   WARP). Turn its threat-protection or ad-blocking feature on for one run and off for another.
2. Open `https://texascivic.org/`, `/calendar` and one bill page, in Safari and in Chrome.
3. Record, for each run: the exit country, whether the page loaded, any certificate warning, any challenge
   page, and any block page (and whose it is).
4. Check Vercel → Firewall for challenges or denials at that time.
5. If a VPN's own filter blocks the site, use that provider's false-positive form. If Vercel challenges the
   visitor, add a narrow custom rule; never turn off system protections.
