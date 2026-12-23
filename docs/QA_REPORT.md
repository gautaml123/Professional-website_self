# QA Report: Lokendra Gautam Professional Website

> Historical record of the 2026-12-20 release, with private names removed. Folder names and commands below describe the old layout. Current results are in the CI runs; see [CI_GUIDE.md](CI_GUIDE.md). The "0 HTML validation errors" result used an unrecorded validator version: html-validate 11.30.0 reports one long title and three inline styles, which are accepted in `tests/htmlvalidate.json`.

**Date:** 2026-12-20 (revision 7: contact form sends email via Google Apps Script)  
**Build tested:** the release folder `lokendra-gautam-website/` (the files that get deployed)  
**Overall result:** 40/40 automated browser tests passed, 21/21 unit tests of the Apps Script backend passed, 0 HTML validation errors, 0 axe accessibility violations, and Lighthouse scores of 96–100 on mobile and 100 on desktop.  
**Production readiness:** **Not yet production-ready.** Nothing is broken technically, and every confidentiality item you raised is resolved. A few items still need your decision (§8), and the tests marked NOT EXECUTED (§7) need a manual check on your side.

## How testing was done

| Type | Tooling | Where |
|---|---|---|
| **Automated** browser tests | Headless Google Chrome via `puppeteer-core`, with a local HTTP server | `tests/run-tests.js`, which you can re-run (see DEPLOYMENT_GUIDE §3) |
| **Automated** HTML validation | `html-validate` (recommended ruleset) | `index.html` |
| **Automated** accessibility | `axe-core` 4.14 (WCAG 2.1 A/AA + best practice) | Inside the test suite |
| **Automated** performance/SEO | Lighthouse 12 (mobile + desktop presets) | Local server |
| **Automated** confidentiality scan | Banned-term scan of the served page, metadata and JSON-LD (test C-AUTO) | Inside the test suite |
| **Manual review (by Claude)** | Read every section of the site against your resume | Content & confidentiality |
| **Manual (by you)** | Not executed. Instructions are in §7 | Real devices, other browsers, live services |

Viewports tested: 1440×900, 1024×768, 768×1024, 390×844, 320×640.

---

## 1. Functional testing (automated)

| Test ID | Description | Expected | Actual | Status | Issues identified | Fix applied |
|---|---|---|---|---|---|---|
| F-01 | Homepage loads over HTTP | 200, title set, one h1, 8 sections | 200, h1=1, sections=home,impact,about,experience,projects,expertise,credentials,contact | **PASS** | None | - |
| F-02 | Desktop navigation links scroll to their sections | 7 links each bring their section into view | 7 links OK | **PASS** | None | - |
| F-03 | All in-page anchors resolve to an element | 0 broken anchors | 0 broken | **PASS** | None | - |
| F-04 | All local asset references return HTTP 200 | 9 assets reachable | 9 OK | **PASS** | The first run failed: the test read srcset as a single URL (a test bug, not a site bug). | Added a 480w portrait variant and srcset. The test now parses srcset. |
| F-05 | Resume is not publicly downloadable; resume CTAs lead to LinkedIn | no .pdf reference in page; every "resume" link goes to LinkedIn; old PDF path returns 404 | 3 resume links -> https://linkedin.com/in/lokendragautam; pdf refs=false; GET old PDF=404 | **PASS** | None | Removed the PDF and all download links. Resume CTAs now go to LinkedIn. |
| F-06 | LinkedIn links are correct and open safely in a new tab | href linkedin.com/in/lokendragautam, target=_blank, rel=noopener noreferrer | {"href":"https://linkedin.com/in/lokendragautam","t":"_blank","rel":"noopener noreferrer"} x5 | **PASS** | None | - |
| F-07 | Case-study tabs: clicking each tab shows only its panel | 6/6 tabs show exactly one matching panel | 6/6 OK | **PASS** | None | - |
| F-22 | Experience tabs: each role opens on click, keyboard wraps, and the Projects tabs are unaffected | 4/4 roles show exactly one panel; ArrowRight on the last tab goes to the first; case 6 stays open | bad=[], ArrowRight from rtab-4 -> rtab-1, projects state kept=true | **PASS** | None | - |
| F-23 | Deep link #role-3 opens that role (mobile width) | role 3 visible | true | **PASS** | None | - |
| F-08 | Case-study tabs keyboard navigation (arrows, Home, End; roving focus) | focus + selection follow keys, wraps around | ArrowDown->tab-2 ArrowRight->tab-3 ArrowUp->tab-2 End->tab-6 Home->tab-1 ArrowLeft->tab-6 | **PASS** | None | - |
| F-09 | Deep link #case-4 opens case study 4 | panel 4 visible | true | **PASS** | None | - |
| F-10 | Contact form: empty submit is blocked with field errors | name, email, message flagged; focus moves to first error | invalid=f-name,f-email,f-msg, focus=f-name | **PASS** | None | - |
| F-11 | Contact form: invalid email rejected | only email flagged | f-email | **PASS** | None | - |
| F-20 | Email is not present in page source or rendered page until a visitor clicks "Show email address" | no address (or common encodings) in raw HTML/JS; not in rendered DOM before click | raw source leak=false; rendered DOM before click=false | **PASS** | None | New: the address is assembled from encoded character codes only after a click. |
| F-21 | Clicking "Show email address" reveals a working mailto link and a Copy button | mailto:<your address>, address text, Copy button, focus on link | {"href":"mailto:<email>","copy":true,"focus":true} | **PASS** | None | New: reveal button, mailto link and Copy button. |
| C-AUTO | No current-employer or client name, regulator, system locations or phone; earlier employers named; Oracle only in Expertise | no private terms, SEBI etc.; TIAA, Play Games 24x7, Capgemini shown; Oracle only in skills | banned found=[]; missing earlier employers=[]; Oracle outside expertise=0; in expertise=true | **PASS** | None | Employer names replaced with sector descriptions. SEBI and Oracle removed from experience and case studies. Oracle Database added to skills. |
| F-13 | Contact form → Apps Script (mocked): simple POST, 302 followed, confirmed success | one urlencoded POST, no preflight, redirect to googleusercontent read; fields name,email,organisation,subject,message; success only after {ok:true}; form reset | posts=1, content-type=application/x-www-form-urlencoded;charset=UTF-8, preflight=0, echo read=1, fields=name,email,organisation,subject,message,company_website, subject="Enquiry from Test Recruiter (Acme Capital)", msg=" | **PASS** | First revision-7 run failed: the test mock's 302 lacked the Access-Control-Allow-Origin header that Google sends (test bug, not a site bug). | Revision 7: FormSubmit replaced by a Google Apps Script web app. URLSearchParams body (simple request, no preflight); success only after reading {"ok":true}. |
| F-14 | Contact form: Backend replies {ok:false} (server error) | error message, no success text, form kept, email NOT revealed automatically | msg="Sorry, the message could not be sent. Please try again later", success shown=false, form kept=true, email revealed=false, email in text=false | **PASS** | None | New (revision 7) |
| F-24 | Contact form: Backend rejects input {ok:false,error:"invalid"} | error message, no success text, form kept, email NOT revealed automatically | msg="Sorry, some details could not be accepted. Please check your", success shown=false, form kept=true, email revealed=false, email in text=false | **PASS** | None | New (revision 7): invalid input reply |
| F-25 | Contact form: Response not readable (no CORS header): must NOT claim success | error message, no success text, form kept, email NOT revealed automatically | msg="Sorry, the message could not be sent. Please try again later", success shown=false, form kept=true, email revealed=false, email in text=false | **PASS** | None | New: opaque reply never counted as success |
| F-26 | Contact form: Network failure | error message, no success text, form kept, email NOT revealed automatically | msg="Sorry, the message could not be sent. Please try again later", success shown=false, form kept=true, email revealed=false, email in text=false | **PASS** | None | New: network failure |
| F-27 | Contact form with the URL placeholder still in place (not configured) | no request sent; "not available yet" message; email NOT revealed | posts=0, msg="Sorry, online messaging is not available yet. Plea", email revealed=false | **PASS** | None | New: placeholder URL sends nothing |
| C-FS | FormSubmit fully removed from the site | no "formsubmit" in HTML or JS | found=false | **PASS** | None | New: FormSubmit fully removed |
| F-15 | Portrait image and all three web fonts load | portrait decoded from a portrait file; 3 fonts loaded | img=419 (portrait-480.webp); Inter:loaded, Source Serif 4:loaded, JetBrains Mono:loaded | **PASS** | The first run expected 800px, but the browser correctly picked the 480w image (a test bug). | - |
| F-16 | Keyboard: first Tab reveals the skip link, Enter jumps to main content | skip-link focused and visible; hash #main | focused=skip-link top=12, hash=#main | **PASS** | None | - |
| F-17 | Keyboard: Tab order reaches hero actions and interactive controls logically | focus moves through hero links in visual order | Explore my work / Resume & profile o / Get in touch → / 2025Systems Team L / Aug 2025 — Present / 01Infrastructure P / Infrastructure Pro / LinkedInlinkedin.c / Show email address / ResumeAvailable to / f-name / f-email | **PASS** | None | - |
| F-18 | Page without JavaScript: all content readable | all 4 roles and 6 case studies visible, no content left hidden by animations | {"panels":10,"hiddenReveal":0,"navOk":7} | **PASS** | None | - |
| F-19 | No console errors or failed requests during functional tests | 0 errors, 0 failed requests | errors=[] failed=[] | **PASS** | The first revision-2 run flagged a mailto navigation as a "failed request" (expected in headless Chrome; mail app flow later removed). | - |


## 2. Responsive testing (automated)

Screenshots at every width were captured and checked visually (top of page, full page, and open menu).

| Test ID | Description | Expected | Actual | Status | Issues identified | Fix applied |
|---|---|---|---|---|---|---|
| R-1440 | Layout at 1440px (desktop-1440) | no horizontal overflow (with email revealed); full nav; headline fits; no text under 10px | overflow=0px , hamburger=false, h1 fits=true, tiny text=0 | **PASS** | None | - |
| R-1024 | Layout at 1024px (tablet-1024) | no horizontal overflow (with email revealed); hamburger nav; headline fits; no text under 10px | overflow=0px , hamburger=true, h1 fits=true, tiny text=0 | **PASS** | None | - |
| M-1024 | Mobile menu at 1024px (opened after scrolling) | opens full height with at least 2 options readable; aria-expanded=true; focus trapped; Escape closes; link click navigates and closes | open=true, readable options=7/7, aria-expanded=true, trapped=true, esc=true, link closes+navigates=true | **PASS** | None | Earlier fix: the menu no longer collapses into the header after scrolling. Added a focus trap and Escape to close. |
| R-768 | Layout at 768px (tablet-768) | no horizontal overflow (with email revealed); hamburger nav; headline fits; no text under 10px | overflow=0px , hamburger=true, h1 fits=true, tiny text=0 | **PASS** | None | - |
| M-768 | Mobile menu at 768px (opened after scrolling) | opens full height with at least 2 options readable; aria-expanded=true; focus trapped; Escape closes; link click navigates and closes | open=true, readable options=7/7, aria-expanded=true, trapped=true, esc=true, link closes+navigates=true | **PASS** | None | Same as M-1024 |
| R-390 | Layout at 390px (mobile-390) | no horizontal overflow (with email revealed); hamburger nav; headline fits; no text under 10px | overflow=0px , hamburger=true, h1 fits=true, tiny text=0 | **PASS** | The revealed email first wrapped onto 3 lines on mobile (a grid rule also hit the email link) | Scoped the contact grid CSS so it no longer hits the email link; the email no longer wraps |
| M-390 | Mobile menu at 390px (opened after scrolling) | opens full height with at least 2 options readable; aria-expanded=true; focus trapped; Escape closes; link click navigates and closes | open=true, readable options=7/7, aria-expanded=true, trapped=true, esc=true, link closes+navigates=true | **PASS** | None | Same as M-1024 |
| R-320 | Layout at 320px (mobile-320) | no horizontal overflow (with email revealed); hamburger nav; headline fits; no text under 10px | overflow=0px , hamburger=true, h1 fits=true, tiny text=0 | **PASS** | None | The brand subtitle is hidden at 360px and below. The email row was checked with the address revealed (287px, fits) |
| M-320 | Mobile menu at 320px (opened after scrolling) | opens full height with at least 2 options readable; aria-expanded=true; focus trapped; Escape closes; link click navigates and closes | open=true, readable options=7/7, aria-expanded=true, trapped=true, esc=true, link closes+navigates=true | **PASS** | None | Same as M-1024 |


## 3. Accessibility testing

### 3a. Automated

| Test ID | Description | Expected | Actual | Status | Issues identified | Fix applied |
|---|---|---|---|---|---|---|
| A-axe-1440 | axe-core WCAG 2.1 A/AA + best-practice scan at 1440px | 0 violations | 0 violations (50 rules passed) | **PASS** | 12 colour-contrast nodes, 1 aria-allowed-role, 1 label-content-name-mismatch (first run) | Fixed 3 issues: low-contrast grey text on ivory (#6a7385 to #586174), tabpanel on <article> (now <div>), brand link aria-label mismatch (removed). |
| A-axe-390 | axe-core WCAG 2.1 A/AA + best-practice scan at 390px | 0 violations | 0 violations (51 rules passed) | **PASS** | As A-axe-1440 (first run) | Same as A-axe-1440 |
| A-motion | prefers-reduced-motion: content shown without animation, no smooth scrolling | all reveal elements opaque; scroll-behavior auto | {"hidden":0,"smooth":"auto"} | **PASS** | None | - |


### 3b. Other accessibility checks

| Test ID | Description | Expected | Actual | Status | Type |
|---|---|---|---|---|---|
| A-HTML | HTML validity (html-validate) | 0 errors | First run found 14 errors: 7 buttons without `type`, 6 `aria-label`s on plain lists, empty `action`. All fixed, and the re-run shows 0 errors | **PASS** | Automated |
| A-LH | Lighthouse accessibility score | ≥ 95 | 100 mobile, 100 desktop | **PASS** | Automated |
| A-LANG | `lang="en"`, one `<h1>`, ordered headings, landmarks (header, nav, main, footer) | Present | Present | **PASS** | Manual review (Claude) |
| A-ALT | Meaningful alt text on images; decorative SVGs hidden | Portrait alt set; icons `aria-hidden`; diagrams `role="img"` + `<title>` | As expected | **PASS** | Manual review (Claude) |
| A-SR | Screen reader walkthrough (NVDA / VoiceOver) | Logical reading order, tabs announced | — | **NOT EXECUTED** | Needs a real screen reader. See §7 |

## 4. Content and confidentiality testing

Your rules (2026-12-20): no current-employer name  or client name  on the site, with earlier employers named, no public resume PDF, the PDF stays unmodified, your email is shown but must resist scraping, no phone number, keep "HFT", remove SEBI and Oracle mentions but list Oracle as a skill.

| Test ID | Description | Expected | Actual | Status | Issues identified | Fix applied | Type |
|---|---|---|---|---|---|---|---|
| C-AUTO | Banned-term scan of the served page (visible text, title, meta, JSON-LD, raw HTML) | None of: private terms, SEBI, "exchange connectivity", phone. TIAA, Play Games 24x7 and Capgemini present. Oracle only in Expertise | See the Functional table row C-AUTO | **PASS** | Revision 1 named every employer | Current employer → "High-Frequency Trading Firm"; JSON-LD `worksFor` removed | Automated |
| C-01 | No mobile number anywhere | Absent | Absent | **PASS** | — | — | Automated (C-AUTO) |
| C-02 | Resume PDF unmodified and not public | The original PDF is untouched; no PDF on the site; old URL returns 404 | The sanitised copy was deleted and the PDF removed from the site and the release. Every resume link goes to LinkedIn | **PASS** | Revision 1 published an edited PDF | Reverted at your request. Your original file was never changed | Automated (F-05) |
| C-03 | Email shown but scraper-resistant | Not in page source or initial DOM; revealed only after a click | Stored encoded in JS and assembled on click | **PASS** | — | See F-20 and F-21 | Automated |
| C-04 | Current employer hidden; earlier employers named; each role clear | Title + organisation (or sector for the HFT firm) + role summary | High-Frequency Trading Firm / TIAA Global Capabilities / Play Games 24x7 / Capgemini India (client shown as "global bank") | **PASS** | — | Added highlighted summary line per role | Manual review (Claude) |
| C-05 | SEBI and Oracle | No SEBI anywhere; Oracle only as a skill | SEBI removed from experience and case study 3. Oracle Database is listed under Linux & Infrastructure skills | **PASS** | — | — | Automated + manual |
| C-06 | No data-centre locations, exchange connectivity, internal IPs or security configuration | None | "across regions", "critical connectivity"; no IP patterns; diagrams conceptual | **PASS** | — | — | Automated + manual |
| C-07 | Experience shown as 12+ years | 12+ | Hero, ledger, About, meta description | **PASS** | — | — | Manual review (Claude) |
| C-08 | Titles and dates match the resume | Exact | Systems Team Lead, Aug 2025–Present. Senior System Administrator, Aug 2017–Aug 2025. Associate, Mar 2017–Aug 2017. Associate Consultant, Aug 2014–Mar 2017 | **PASS** | — | — | Manual review (Claude) |
| C-09 | Achievements attributed to the right role | Correct | 2,000+ and ~50% → TIAA Global Capabilities. 15–20/hr, ~2 hrs, 93%, ~80% → HFT firm | **PASS** | — | — | Manual review (Claude) |
| C-10 | No invented expertise or results | Traceable to the resume or brief | Traceable; editorial lines flagged in §8 | **PASS (approvals pending)** | — | — | Manual review (Claude) |
| C-11 | Source-only files kept out of the deploy | `data/`, `tests/`, `tools/` and docs not in the release | Confirmed by file list | **PASS** | — | — | Automated |

## 5. Performance and SEO review

| Test ID | Item | Expected | Actual | Status | Issues / fix | Type |
|---|---|---|---|---|---|---|
| P-01 | Lighthouse Performance (mobile, simulated slow 4G) | ≥ 90 | **96** (FCP 1.5 s, LCP 2.8 s, TBT 0 ms, CLS 0) | **PASS** | — | Automated |
| P-02 | Lighthouse Performance (desktop) | ≥ 90 | **100** (FCP 0.4 s, LCP 0.6 s, CLS 0) | **PASS** | — | Automated |
| P-03 | Lighthouse Best Practices / SEO | ≥ 90 | **100 / 100** on both presets | **PASS** | — | Automated |
| P-04 | Total page weight | < 1 MB | Release is about 510 KB in total. First load is about 330 KB | **PASS** | — | Automated |
| P-05 | Image optimisation | Modern format, responsive sizes | WebP 480w (16 KB) and 800w (34 KB), JPEG fallback (74 KB). Fixed dimensions, so no layout shift | **PASS** | Added a 480w variant + `srcset` | Automated |
| P-06 | Font loading | Self-hosted, `font-display: swap`, preloaded | 3 variable WOFF2 files (Latin subset); 2 preloaded | **PASS** | — | Manual review |
| P-07 | Caching and compression | Long cache for assets, gzip/brotli | Not testable locally. Lighthouse flags it on a local server | **NOT EXECUTED** | Firebase compresses automatically. Cache headers are in the DEPLOYMENT_GUIDE `firebase.json` | — |
| P-08 | Minification | Optional | CSS/JS left unminified so you can edit them (about 30 KB total) | **ACCEPTED** | Deliberate | — |
| S-01 | `<title>` and meta description | Present, descriptive | Title 67 chars; description 155 chars | **PASS** | The description was 214 chars and was trimmed to 155 so search results don't cut it off | Manual review |
| S-02 | Open Graph / Twitter | og:type, title, description, image, site_name; twitter:card | Present. og:image is now a 1200×630 PNG (social networks ignore SVG) | **PASS (domain step pending)** | og:image must become an absolute URL after you have a domain. See the guide | Manual review |
| S-03 | Canonical URL | Your real domain | **The placeholder was removed** (it pointed to example.com, which would have been harmful). A commented `DEPLOY:` marker shows where to add it | **PENDING (needs your domain)** | — | Manual review |
| S-04 | Favicon / touch icon | SVG favicon + 180px PNG | Both present | **PASS** | Added apple-touch-icon | Automated (F-04) |
| S-05 | Structured data | JSON-LD Person | Present (name, job title, location, LinkedIn, skills, alma mater). No employer and no contact details | **PASS** | — | Manual review |
| S-06 | Indexing readiness | `robots` meta + robots.txt; sitemap after a domain exists | `index, follow` and `robots.txt` present. Sitemap template is in the guide | **PASS (sitemap pending domain)** | — | Manual review |
| S-07 | Semantic HTML | Landmarks, sections with headings, lists | Valid; 0 html-validate errors | **PASS** | — | Automated |

## 6. Security and privacy review (manual review by Claude)

- **No third-party requests.** Fonts, images and scripts are all served from the site itself. There's no analytics and there are no cookies.
- **Email protection.** The address is never in the HTML. `main.js` holds it as shifted, reversed character codes and builds the link only when a visitor clicks "Show email address". This defeats plain-HTML scrapers, `mailto:` harvesters, regex scans of the JS file, and headless scrapers that render the page without clicking. No client-side method can stop a bot built to click that button, so a small amount of spam is still possible. The contact form never uses the address at all: it lives only in your Google Apps Script.
- **Form.** It posts a simple form-encoded request (no preflight) to your Google Apps Script web app, which validates the input, applies length and hourly limits, and sends with `MailApp` (Reply-To = visitor). Success is shown only after the script's `{"ok":true}` is read; network errors, timeouts, unreadable (opaque) replies and rejections all show a failure message, and the email is never revealed automatically. There's a honeypot field against basic spam bots. `Code.gs` was unit-tested with stubbed Google services (21/21, `tests/test-apps-script.js`).
- External links use `rel="noopener noreferrer"`, and the strict referrer policy is set.
- JavaScript builds the email elements with `createElement` and `textContent`. No user input is ever inserted as HTML.
- **The CSP was tested (automated):** the release was served with the DEPLOYMENT_GUIDE header in headless Chrome, with 0 console or CSP errors. The menu, tabs and email reveal all worked.

## 7. Tests NOT EXECUTED: manual instructions

| ID | Test | Why it wasn't executed | How to test it yourself |
|---|---|---|---|
| N-01 | LinkedIn links open your live profile, and recruiters can see your resume there | This environment blocks linkedin.com | Click each LinkedIn and "Resume" link. Your profile should open in a new tab. Check your LinkedIn resume visibility settings |
| N-02 | Real email delivery via Google Apps Script | This environment cannot reach Google, so the browser flow was tested against a mocked Apps Script (302 → googleusercontent JSON; F-13, F-14, F-24–F-27) and `Code.gs` against stubbed services | After setup (guide §5): open the /exec URL (expect `configured:true`), submit the form, confirm the email arrives with Reply-To set to the visitor |
| N-03 | Safari, Firefox and Edge | Only Chrome is available here | Open the site in each browser. Check the hero, case-study tabs, mobile menu and form |
| N-04 | Real iPhone/Android devices | No devices available | Open the deployed URL on your phone. Test the menu after scrolling, tab swiping in Projects, and the email reveal |
| N-05 | Screen reader | Needs NVDA/VoiceOver | Windows: NVDA plus Tab through the page. Tabs should announce as "tab, 1 of 6" |
| N-06 | Caching and compression headers | Only measurable on the real host | After deploy, run Lighthouse or PageSpeed Insights on the live URL |
| N-07 | Social share preview | Needs a public URL | After deploy, paste the URL into LinkedIn's Post Inspector |

## 8. Unresolved items requiring your approval

1. **Set up the contact form (required).** Deploy `apps-script/Code.gs` as a Google Apps Script web app with your address in `RECIPIENT`, then paste its `/exec` URL into `GOOGLE_APPS_SCRIPT_URL` in `main.js` (guide §5). Until then the form politely says online messaging isn't available yet. Real delivery could not be tested here because this environment cannot reach Google.
2. **Domain-dependent SEO.** Add the canonical URL, `og:url`, an absolute `og:image` and a sitemap once you know the domain (guide §6).
3. ~~Current employer location~~ **Resolved:** you confirmed on 2026-12-20 that "Gurugram" stays.
4. **Editorial copy not in your resume.** Please approve or edit: the four role summaries (the highlighted line at the top of each role), the About line "Reliability is engineered before an incident, not during one.", and the "How I engineer" principles.
5. **AWS certification level.** Your resume doesn't say Associate or Professional. Add the level if you like.
