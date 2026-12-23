# Deployment Guide: Lokendra Gautam Professional Website

> **Partly superseded.** The site now lives in `public/`; there are no separate source and release folders. Sections 4, 5, 8 and 9 (content, contact form, email) still apply, with paths under `public/`. Do not follow section 6: Firebase deployment will run through GitHub Actions and gets its own guide.

This guide explains how to preview, test and deploy the site yourself. Nothing has been deployed and no hosting has been configured.

---

## 1. Folder structure

You received two folders:

```
lokendra-gautam-website-release/    ← DEPLOY THIS (only what the website needs)
├── index.html                      The whole website (one page)
├── robots.txt                      Allows search engines to index the site
└── assets/
    ├── css/main.css                All styles. Colours and fonts are set at the top (:root)
    ├── js/main.js                  Menu, tabs, contact form. GOOGLE_APPS_SCRIPT_URL is set at the top
    ├── fonts/                      Inter, Source Serif 4, JetBrains Mono (self-hosted WOFF2)
    └── img/                        portrait.webp / portrait-480.webp / portrait.jpg,
                                    favicon.svg, apple-touch-icon.png, og-image.png

There's no resume PDF in either folder by design. Your resume is shared only through LinkedIn.

lokendra-gautam-website-source/     ← KEEP THIS (your editable project; do not deploy)
├── (everything in the release folder, plus:)
├── data/profile.json               Structured master profile for your future career platform
├── tests/                          Automated QA suite (run-tests.js, package.json)
├── tools/og-image.svg              Source for og-image.png
├── README.md, PROJECT_CONTEXT.md, QA_REPORT.md, DEPLOYMENT_GUIDE.md
```

## 2. Run the website locally

The site needs no build step. Either:

- **Double-click** `index.html`. Everything works.
- **Recommended:** serve the folder over HTTP:
  ```bash
  cd lokendra-gautam-website-release
  python -m http.server 8000        # Windows: py -m http.server 8000
  ```
  Then open http://localhost:8000

## 3. Test it

### Automated (optional, needs Node.js 18+ and Google Chrome)
```bash
cd lokendra-gautam-website-source/tests
npm install
# Windows PowerShell:
$env:CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"; node run-tests.js ..\..\lokendra-gautam-website-release
# macOS/Linux:
CHROME_PATH="/path/to/chrome" node run-tests.js ../../lokendra-gautam-website-release
```
This runs 40 checks (navigation, tabs, keyboard, form, email protection, confidentiality scan, five viewport widths, mobile menu, axe accessibility, no-JS). Results and screenshots go to `tests/output/`.

### Manual checklist (about 5 minutes)
1. Desktop: click each menu item. The page should scroll to the right section.
2. Projects: click all 6 case-study tabs. Then click one tab and use the arrow keys.
3. Click **Resume & profile on LinkedIn** and the header **Resume on LinkedIn** link. Both should open your LinkedIn profile. In the Contact section, click **Show email address**. Your email and a Copy button should appear. Then right-click → View Page Source and search for "gmail". It should not be found.
4. Click **LinkedIn profile**. Your profile should open in a new tab.
5. Contact form: submit it empty (3 errors should show), then with a bad email, then with valid details. Delivery works once the Apps Script web app is deployed and its URL is in `main.js` (§5).
6. Phone (or browser dev tools at 390px and 320px): open the ☰ menu after scrolling down. All options should be readable, and tapping one should close the menu.
7. Press **Tab** once on page load. "Skip to content" should appear.

## 4. Files to change before deployment

| File | What to change | Required? |
|---|---|---|
| `apps-script/Code.gs` (source folder, pasted into Google Apps Script) | `RECIPIENT = 'YOUR_EMAIL@gmail.com'` → your address (it lives only inside your Google account, never on the website) | **Yes** |
| `assets/js/main.js` | `GOOGLE_APPS_SCRIPT_URL` → your web app's `/exec` URL (see §5) | **Yes**, or the form says "online messaging is not available yet" |
| `index.html` (in `<head>`, at the `DEPLOY:` comment) | Add `<link rel="canonical" href="https://YOUR-DOMAIN/">` and `<meta property="og:url" content="https://YOUR-DOMAIN/">`, and make og:image absolute: `https://YOUR-DOMAIN/assets/img/og-image.png` | After you know your URL (the Firebase default `https://PROJECT-ID.web.app/` works too) |
| `robots.txt` | Uncomment the `Sitemap:` line with your domain | Optional |
| `sitemap.xml` (new file, release root) | See the template in §6 | Optional |

## 5. Contact form: email delivery via Google Apps Script

The form posts to a small Google Apps Script web app that runs in your own Google account and emails you with `MailApp`. Your address is stored only in that script, never in the website's HTML, JavaScript or network requests. The visitor's email is set as Reply-To, so you can answer with one click.

**One-time setup (about 5 minutes):**
1. Go to [script.google.com](https://script.google.com) → **New project**. Name it e.g. "Website contact form".
2. Delete the sample code, paste the whole of `apps-script/Code.gs` from the source folder, and set `var RECIPIENT = 'your-address@gmail.com';`. Save.
3. **Deploy → New deployment** → type **Web app**. Set **Execute as: Me** and **Who has access: Anyone**. Click **Deploy**.
4. Authorise when asked (Google shows "unverified app" for personal scripts: **Advanced → Go to … (unsafe)** → Allow; it's your own script, sending mail as you).
5. Copy the **Web app URL** (ends in `/exec`). Open it in a browser: you should see `{"ok":true,"service":"contact-form","configured":true}`.
6. In `assets/js/main.js` (release folder), replace the placeholder:
   ```js
   var GOOGLE_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/XXXXXXXX/exec';
   ```
7. Deploy the site, send yourself a test message, and check the inbox (and spam, the first time).

**How success is confirmed.** The browser sends a plain form-encoded POST (no preflight). Google answers with a redirect to `script.googleusercontent.com`, which returns `{"ok":true}` with a CORS header the page can read. The site shows "Thank you, your message has been sent" **only** after reading `{"ok":true}`. Anything else (network error, timeout after 20 s, unreadable or invalid reply) shows a failure message pointing to LinkedIn or the "Show email address" button. Your email is never revealed automatically.

**Changing the script later:** use **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. This keeps the same URL. A *New deployment* creates a new URL, which you'd have to paste into `main.js` again.

**Limits built into `Code.gs`:** name 100, email 254, subject 300, organisation 150, message 5,000 characters; at most 30 emails per hour; Google's own quota is about 100 emails per day on a free Gmail account. A hidden honeypot field silently drops basic bots. Errors are logged without any visitor details.

## 6. Deploy to Firebase Hosting (manual steps; not executed)

Official docs: [Configure Hosting](https://firebase.google.com/docs/hosting/full-config) · [Connect a custom domain](https://firebase.google.com/docs/hosting/custom-domain)

1. Install the tools (needs Node.js): `npm install -g firebase-tools`
2. Sign in: `firebase login`
3. Create a project at https://console.firebase.google.com (the free Spark plan is enough).
4. In an empty working folder, run:
   ```bash
   firebase init hosting
   ```
   - Use an existing project → pick yours
   - Public directory → `public`
   - Configure as a single-page app → **No**
   - Set up GitHub deploys → **No**
   - Overwrite index.html → **No**
5. Copy the **contents** of `lokendra-gautam-website-release/` into `public/`.
6. Replace the generated `firebase.json` with:
   ```json
   {
     "hosting": {
       "public": "public",
       "ignore": ["firebase.json", "**/.*"],
       "cleanUrls": true,
       "headers": [
         { "source": "**/*.@(woff2|webp|jpg|png|svg)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
         { "source": "**/*.@(css|js)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=86400" }] },
         { "source": "**", "headers": [
           { "key": "X-Content-Type-Options", "value": "nosniff" },
           { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
           { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" },
           { "key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self' 'sha256-dNdlBplWR5bDZDI+YCKolkPPL27/gS/a7SNuPT2Lg0A='; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://script.google.com https://script.googleusercontent.com; form-action 'self'; frame-ancestors 'none'; base-uri 'self'" }
         ]}
       ]
     }
   }
   ```
   **About the CSP line:** `'sha256-dNdlBplWR5bDZDI+YCKolkPPL27/gS/a7SNuPT2Lg0A='` allows the one small inline script in `index.html` (the `no-js` → `js` switch). This exact policy was tested in headless Chrome against the release folder: no console errors, and the menu and tabs work. If you edit that inline script, the hash changes. Chrome's console will then print the new `sha256-…` value to use. `connect-src` allows `script.google.com` and `script.googleusercontent.com`, which the contact form needs (Apps Script answers via a redirect to the second host).
7. Preview locally: `firebase emulators:start --only hosting` (usually http://localhost:5000)
8. Deploy: `firebase deploy --only hosting`
9. Your site goes live at `https://PROJECT-ID.web.app`. Now complete §4 (canonical/og:url) and redeploy.

**Note on caching:** images and fonts are cached for a year. If you replace `portrait.webp` with a new photo, give it a new file name (e.g. `portrait-2027.webp`) and update `index.html`.

### Sitemap template (optional; save as `public/sitemap.xml`)
```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://YOUR-DOMAIN/</loc><lastmod>2026-12-20</lastmod></url>
</urlset>
```

## 7. Connect a custom domain later

1. Buy a domain (e.g. `lokendragautam.com`) from any registrar.
2. Firebase console → **Hosting** → **Add custom domain** → enter the domain.
3. Add the DNS records Firebase shows you (a TXT record for ownership, then A/CNAME records) at your registrar.
4. Wait for verification and SSL (minutes to about 24 hours). Firebase issues the HTTPS certificate automatically.
5. Optionally add `www.` too and redirect it to the main domain (an option in the same dialog).
6. Update the canonical, `og:url`, `og:image`, `robots.txt` and `sitemap.xml` to the new domain, then redeploy.
7. Submit the site in Google Search Console (Domain property → verify via DNS → submit the sitemap).

## 8. Update website content

Everything is in `index.html`. Each section starts with a comment such as `<!-- ===================== D. Experience ===================== -->`.

| To change… | Edit |
|---|---|
| Headline / intro | Section **A. Home** (`<h1>` and `.lede`) |
| Impact numbers | **B. Engineering Impact**: each `<article class="metric">` |
| Story | **C. About**: the `<p>` paragraphs |
| A job | **D. Experience**: a tab `<button id="rtab-N">` plus its panel `<div id="role-N">`. Copy both to add a job and keep the numbers matched |
| Case studies | **E. Case Studies**: a tab `<button id="tab-N">` plus its panel `<div id="case-N">`. Keep the numbers matched |
| Skills | **F. Technical Expertise**: `<div class="domain">` lists |
| Certifications | **G. Credentials**: `<li class="cred">` |
| Colours / fonts | Top of `assets/css/main.css` (`:root`) |
| Photo | Replace `assets/img/portrait.webp`, `portrait-480.webp` and `portrait.jpg` (4:5 ratio, at sizes 800×1000 and 480×600) |

After editing, run the checks in §3, then copy the changed files into `public/` and run `firebase deploy --only hosting`.

Keep `lokendra-gautam-website-source` as your master copy. Make edits there, then copy the deployable files into the release folder (see the file list in §1).

## 9. Resume access and contact details

- **Resume:** it isn't hosted on the site. Every "Resume" button links to your LinkedIn profile (`https://linkedin.com/in/lokendragautam`). To change the target (e.g. to a LinkedIn Featured item), search `index.html` for `linkedin.com/in/lokendragautam` and update every occurrence. There are also two in `assets/js/main.js` and the JSON-LD block.
- **Email shown on the site:** the email isn't written anywhere in the HTML. To change it, open your browser console (F12) and run:
  ```js
  [...'new.address@example.com'].reverse().map(c => c.charCodeAt(0) + 7)
  ```
  Then paste the resulting array over `EMAIL_CODES` in `assets/js/main.js`.
- **Never** add your phone number, a `mailto:` link or a resume PDF to `index.html`. Each would undo the privacy protections.
