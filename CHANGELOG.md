# Changelog

Significant changes, newest first. Earlier website revisions are listed in `PROJECT_CONTEXT.md`.

## 2026-12-23
- Imported the website into Git. `public/` replaces the separate source and release folders. The page itself is unchanged.
- Removed private names and contact details from tests, data and docs; the scan now reads them from a secret.
- Added continuous integration: HTML validation, contact form tests, publishable-folder and secret scan, dependency audit, browser tests.
- Updated the test browser driver (`puppeteer-core` 23.11.1 to 26.3.0) and added a lockfile.
- Browser tests now pass whether or not the real contact form URL is set.
