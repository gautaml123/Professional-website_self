# Site guide: contact form, content, domain

How to maintain the website itself. Related guides: [CI_GUIDE.md](CI_GUIDE.md) for the checks, [FIREBASE_SETUP.md](FIREBASE_SETUP.md) for previews, [LAUNCH_GUIDE.md](LAUNCH_GUIDE.md) for releases and rollback. Never deploy by hand: releases go through a pull request and your approval.

## 1. Contact form: email delivery via Google Apps Script

Already set up and confirmed working. These steps are for rebuilding it or moving it to another account.

The form posts to a small Google Apps Script web app that runs in your own Google account and emails you with `MailApp`. Your address is stored only in that script, never in the website's HTML, JavaScript or network requests. The visitor's email is set as Reply-To, so you can answer with one click.

**One-time setup (about 5 minutes):**
1. Go to [script.google.com](https://script.google.com) → **New project**. Name it e.g. "Website contact form".
2. Delete the sample code, paste the whole of `apps-script/Code.gs` and set `var RECIPIENT = 'your-address@gmail.com';`. Save.
3. **Deploy → New deployment** → type **Web app**. Set **Execute as: Me** and **Who has access: Anyone**. Click **Deploy**.
4. Authorise when asked (Google shows "unverified app" for personal scripts: **Advanced → Go to … (unsafe)** → Allow; it's your own script, sending mail as you).
5. Copy the **Web app URL** (ends in `/exec`). Open it in a browser: you should see `{"ok":true,"service":"contact-form","configured":true}`.
6. In `public/assets/js/main.js`, set:
   ```js
   var GOOGLE_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/XXXXXXXX/exec';
   ```
7. Release the change (see [LAUNCH_GUIDE.md](LAUNCH_GUIDE.md)), send yourself a test message, and check the inbox (and spam, the first time).

**How success is confirmed.** The browser sends a plain form-encoded POST (no preflight). Google answers with a redirect to `script.googleusercontent.com`, which returns `{"ok":true}` with a CORS header the page can read. The site shows "Thank you, your message has been sent" **only** after reading `{"ok":true}`. Anything else (network error, timeout after 20 s, unreadable or invalid reply) shows a failure message pointing to LinkedIn or the "Show email address" button. Your email is never revealed automatically.

**Changing the script later:** use **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. This keeps the same URL. A *New deployment* creates a new URL, which you'd have to paste into `main.js` again.

**Limits built into `Code.gs`:** name 100, email 254, subject 300, organisation 150, message 5,000 characters; at most 30 emails per hour; Google's own quota is about 100 emails per day on a free Gmail account. A hidden honeypot field silently drops basic bots. Errors are logged without any visitor details.

## 2. Update website content

Everything is in `public/index.html`. The project slides in **A. Home** repeat figures from the case studies, so change both. Each section starts with a comment such as `<!-- ===================== D. Experience ===================== -->`.

| To change… | Edit |
|---|---|
| Headline / intro | Section **A. Home** (`<h1>` and `.lede`) |
| Impact numbers | **B. Engineering Impact**: each `<article class="metric">` |
| Story | **C. About**: the `<p>` paragraphs |
| A job | **D. Experience**: a tab `<button id="rtab-N">` plus its panel `<div id="role-N">`. Copy both to add a job and keep the numbers matched |
| Case studies | **E. Case Studies**: a tab `<button id="tab-N">` plus its panel `<div id="case-N">`. Keep the numbers matched |
| Skills | **F. Technical Expertise**: `<div class="domain">` lists |
| Certifications | **G. Credentials**: `<li class="cred">` |
| Colours / fonts | Top of `public/assets/css/main.css` (`:root`) |
| Photo | Replace `public/assets/img/portrait.webp`, `portrait-480.webp` and `portrait.jpg` (4:5 ratio, at sizes 800×1000 and 480×600) |

After editing, run the tests and open a pull request (see [README.md](../README.md)). Images are cached for a day and fonts for a year, so give a replacement font a new file name.

## 3. Connect a custom domain later

1. Buy a domain (e.g. `lokendragautam.com`) from any registrar.
2. Firebase console → **Hosting** → **Add custom domain** → enter the domain.
3. Add the DNS records Firebase shows you (a TXT record for ownership, then A/CNAME records) at your registrar.
4. Wait for verification and SSL (minutes to about 24 hours). Firebase issues the HTTPS certificate automatically.
5. Optionally add `www.` too and redirect it to the main domain (an option in the same dialog).
6. Replace `https://lokendra-gautam.web.app/` everywhere in `public/`: the canonical, `og:url`, `og:image` and JSON-LD lines in `index.html`, then `robots.txt` and `sitemap.xml`. `npm run test:release` fails if the canonical, sharing, robots or sitemap address is missed. Release the change.
7. Submit the site in Google Search Console (Domain property → verify via DNS → submit the sitemap).

## 4. Resume access and contact details

- **Resume:** it isn't hosted on the site. Every "Resume" button links to your LinkedIn profile (`https://linkedin.com/in/lokendragautam`). To change the target (e.g. to a LinkedIn Featured item), search `public/index.html` for `linkedin.com/in/lokendragautam` and update every occurrence. There are also two in `public/assets/js/main.js` and the JSON-LD block.
- **Email shown on the site:** the email isn't written anywhere in the HTML. To change it, open your browser console (F12) and run:
  ```js
  [...'new.address@example.com'].reverse().map(c => c.charCodeAt(0) + 7)
  ```
  Then paste the resulting array over `EMAIL_CODES` in `public/assets/js/main.js`.
- **Never** add your phone number, a `mailto:` link or a resume PDF to `index.html`. Each would undo the privacy protections.
