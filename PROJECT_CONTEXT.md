# PROJECT_CONTEXT — Lokendra Gautam Professional Website

## Status
Live at https://lokendra-gautam.web.app since 2026-12-30. The contact form is confirmed working by the owner. Pull requests get checks and a preview; merges to `main` go live after the owner approves.

## Architecture
Static site, no build step, no runtime dependencies. The only external request is the contact form's POST to Google Apps Script.

```
public/                    THE WEBSITE. The only folder that will ever be deployed
  index.html               Single page: Home, Impact, About, Experience, Projects (case studies), Expertise, Credentials, Contact
  404.html                 Shown by Firebase for unknown addresses; uses root-relative paths
  robots.txt sitemap.xml   Search engine files; must use the same address as the canonical line
  assets/css/main.css      Design system (CSS variables at top) + all component styles
  assets/js/main.js        Vanilla JS: header, mobile nav, scroll-spy, reveal, tabs, contact form (GOOGLE_APPS_SCRIPT_URL)
  assets/js/hero.js        Hero background canvas and intro/project slider (slide text is in index.html; keep figures matching the case studies)
  assets/fonts/            Fonts with their OFL licence files
  assets/img/
apps-script/Code.gs        Contact form backend; pasted into Google Apps Script by the owner
tests/                     Automated checks (own package.json and lockfile)
deploy/                    Locked firebase-tools, used only by the deployment job
firebase.json              Hosting settings and security headers (the tests serve with these)
data/profile.json          Master profile seed for a future phase
tools/og-image.svg         Source of og-image.png
docs/                      CI_GUIDE.md (how the pipeline works), FIREBASE_SETUP.md, LAUNCH_GUIDE.md, DEPLOYMENT_GUIDE.md (form, content, domain)
.github/workflows/ci.yml   Checks, preview for pull requests, approved live deployment from main
```

## Git workflow
`main` mirrors production. Work on `feature/*`, open a pull request, wait for green checks, the owner reviews and merges. Never push to `main` directly.

## Security rules
- Never commit secrets, keys, the private terms or the recipient address. Private terms live in the GitHub secret `PRIVATE_TERMS` and in the ignored file `tests/private-terms.txt`.
- **This repository is public.** Files, commit messages, pull requests and CI logs can be read by anyone.
- Pin GitHub Actions to full commit SHAs. Give workflows the least permission they need.

## Design decisions
- **Palette**: midnight navy (#060b15 / #0a1220), graphite, silver/platinum text, teal accent (#5aa6a6 dark / #2f7778 light), champagne highlight (#c6b08a). Dark and ivory sections alternate for an editorial, institutional rhythm.
- **Type**: Serif display (Source Serif 4) for authority; Inter for reading; mono for metadata labels (a quiet engineering signal instead of "terminal" visuals).
- **Hero**: headline + "profile ledger" card styled like a term sheet. No trading screens, no illustrations.
- **Impact**: six metrics, each attributed to employer + initiative.
- **Case studies**: accessible WAI-ARIA tabs (arrow keys, Home/End, deep link `#case-N`); each = challenge, problem, contribution, approach, conceptual SVG diagram, technologies, results. All panels visible without JS.
- **Expertise**: 7 requested categories + Leadership & Governance + Principles card; no proficiency bars.
- **Motion**: subtle fade-up reveals, one hero line trace; all disabled under `prefers-reduced-motion`.
- **Contact form**: validates client-side, then POSTs URLSearchParams (simple request, no preflight) to `GOOGLE_APPS_SCRIPT_URL` (main.js). Success only on `{ok:true}` read from the googleusercontent redirect; the live /exec URL is set and is not a secret. Honeypot field. Email never auto-revealed.

## Content and privacy rules
- Organisation names: use exactly the names and labels already on the page. Do not add others. `PRIVATE_TERMS` enforces this.
- No SEBI. Oracle only as a skill (Expertise → Linux & Infrastructure).
- The resume PDF is never modified and never hosted. All resume CTAs → LinkedIn profile (recruiters see the resume there).
- Email shown only via the "Show email address" click: EMAIL_CODES in main.js (reversed, +7 char codes); never in the HTML. No phone. No plain mailto in the HTML.
- Form backend: `apps-script/Code.gs` (source only, not in release). doPost validates, limits, rate-limits, MailApp.sendEmail with replyTo; RECIPIENT placeholder `YOUR_EMAIL@gmail.com`. Unit tests: tests/test-apps-script.js.
- No data-centre locations, exchange connectivity details, IPs or tuning values; diagrams conceptual.


## Testing
From `tests/`: `npm ci`, then `npm test` (everything) or one of `test:html`, `test:form`, `test:release`, `test:browser`. 60 browser checks and 21 contact form unit tests. Details and debugging: `docs/CI_GUIDE.md`.

## Change log
- 2026-12-20: Fixed mobile menu collapsing to header height after scroll (backdrop-filter created a containing block for the fixed menu); tightened menu link size.

- 2026-12-20: Added portrait (assets/img/portrait.webp + .jpg fallback, 800x1000) to hero above a condensed 3-row ledger.

- 2026-12-20 (QA release): removed email + mailto; private-endpoint form; sanitised PDF; a11y fixes (contrast, roles, labels, button types, focus trap); OG PNG, touch icon, robots.txt, responsive portrait srcset; removed example.com canonical; dead CSS removed; QA suite + reports; release folder split from source.

- 2026-12-20 (revision 2): per owner, reverted all PDF edits and removed the PDF from the site; resume → LinkedIn; organisation names → sector descriptions + role summary lines; SEBI/Oracle removed (Oracle added to skills); scraper-resistant email reveal; form mailto fallback.

- 2026-12-20 (revision 3): restored the TIAA, Play Games 24x7 and Capgemini names; organisation labels finalised.

- 2026-12-20 (revision 4): Experience converted to tabs (same pattern as Projects, light theme; #role-N deep links); career strip removed; tab script generalised to all [role=tablist].

- 2026-12-20 (revision 5): removed the visible "The crux" label (owner: it was a brief, not copy); role summary lines kept.

- 2026-12-20 (revision 6): contact form now sends email directly via FormSubmit (no mail app); FormSubmit 'needs activation' handled as failure with fallback; CSP connect-src updated.
- 2026-12-20 (revision 7): FormSubmit removed; contact form now posts to a Google Apps Script web app (apps-script/Code.gs). No subject field in the UI: subject derived as "Enquiry from Name (Org)". maxlength added to inputs.

## Pending / future (not implemented by design)
- Custom domain (optional): see docs/DEPLOYMENT_GUIDE.md section 3.
- Future platform layers: master profile (start from `data/profile.json`), AI resume customisation, JD analysis, role-specific resumes, LinkedIn suggestions, achievement manager, application tracker, private admin dashboard. Suggested path: keep this site as the public `/` route; add the platform under a separate authenticated app that reads/writes the profile data.

## How to resume work
Edit files in `public/` in place; no regeneration needed. Content lives in `public/index.html` (one `<section>` per area, marked with `<!-- ===== X ===== -->` comments). Styles are grouped by section in `main.css`. Run the tests, then open a pull request.
