# Changelog

Significant changes, newest first. Earlier website revisions are listed in `PROJECT_CONTEXT.md`.

## Unreleased
- Canonical address, sharing tags with a full image address, sitemap and a styled 404 page.
- Font licence files, a LICENSE for the site, and guides corrected to match the live setup.
- Checks that the site address agrees across the page, robots.txt and sitemap.xml.

## 2026-12-30: hero and navigation
- Floating arrow buttons: back to top, previous section, next section.
- Hero: one slider with the introduction (photo, headline, summary) first and four featured projects, shown as flow diagrams, after it, buttons underneath, an animated server-network background and one Pause button for all motion.

## 2026-12-30
- Added the approved live deployment from `main`, a check that the live site serves the new version, and a launch and rollback guide.

## 2026-12-23
- Added Firebase Hosting settings with security headers, preview deployments for pull requests (keyless sign-in) and a setup guide.
- Imported the website into Git. `public/` replaces the separate source and release folders. The page itself is unchanged, except that the live contact form URL is set.
- The privacy scan reads its word list from a secret.
- Added continuous integration: HTML validation, contact form tests, publishable-folder and secret scan, dependency audit, browser tests.
- Updated the test browser driver (`puppeteer-core` 23.11.1 to 26.3.0) and added a lockfile.
- Browser tests now pass whether or not the real contact form URL is set.
