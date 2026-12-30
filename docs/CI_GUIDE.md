# How the CI pipeline works

CI (continuous integration) answers one question for every change: **is this safe to merge?** After the checks, pull requests also get a preview deployment (see [FIREBASE_SETUP.md](FIREBASE_SETUP.md)). Merges to `main` publish the live site after approval (see [LAUNCH_GUIDE.md](LAUNCH_GUIDE.md)). The file that defines it is `.github/workflows/ci.yml`.

## The words, using this project

| Word | Meaning here |
|---|---|
| **Branch** | A separate line of work. `feature/new-photo` can break without touching `main` |
| **Commit** | One saved step on a branch, with a message saying what changed |
| **Pull request** | A request to move a branch into `main`. Checks and your review happen here |
| **Workflow** | The YAML file. GitHub reads every file in `.github/workflows/` |
| **Trigger** (`on:`) | When it runs: a pull request to `main`, or a push to `main` (which includes a merge) |
| **Job** | A group of steps on one computer. The two check jobs run at the same time; the deployment jobs wait for both (`needs:`) |
| **Runner** | The temporary Linux computer GitHub starts for a job and deletes afterwards |
| **Step** | One command (`run:`) or one ready-made action (`uses:`) |
| **Environment variable** (`env:`) | A named value handed to a step |
| **Secret** | An encrypted environment variable. GitHub hides its value in logs |
| **Artifact** | Files kept after the runner is deleted. Ours are the tested website and the screenshots |

## What each step does

**Both jobs** start the same way:

1. **Check out the code.** A new runner is empty, so it copies the repository first.
2. **Set up Node.js.** Uses the version in `.nvmrc`, and caches downloads so later runs are faster.
3. **Install the locked test tools.** `npm ci` installs exactly what `package-lock.json` lists. `--ignore-scripts` stops packages from running their own code during installation.

**Static checks** (fast, no browser):

| Step | Protects against | Same check on your computer, from `tests/` |
|---|---|---|
| Validate the HTML | Broken markup | `npm run test:html` |
| Test the contact form script | Mistakes in `Code.gs` (Google's services are simulated) | `npm run test:form` |
| Check the publishable folder | Unexpected files, keys or private names | `npm run test:release` |
| Check for known vulnerabilities | Unsafe test tools | `npm audit --audit-level=high` |

**Browser tests** open the site in real Chrome: navigation, tabs, keyboard use, form behaviour, five screen sizes, accessibility and broken links. Run them with `npm run test:browser`.

Two HTML rules are relaxed in `tests/htmlvalidate.json`: inline styles are allowed and the title may be 71 characters, because the existing page has both.

## Setup: the PRIVATE_TERMS secret

The scan needs to know which words are confidential, but writing them in the repository would defeat the purpose. A secret solves this.

1. In the repository, open **Settings > Secrets and variables > Actions**.
2. Click **New repository secret**. Name it `PRIVATE_TERMS`.
3. In the value, put one word per line: each name or detail that must never appear on the site or in this repository. Capital letters matter.
4. Click **Add secret**. It appears in the list, and nobody can read it back, including you.

Dependabot's pull requests cannot read this secret. Add the same one under **Settings > Secrets and variables > Dependabot**, or its checks will fail.

If the secret is missing, the checks fail on purpose. A scan that silently does nothing would be worse than none.

## When a check fails

1. On the pull request, click **Details** beside the red cross.
2. Open the step with the red cross and look for lines starting with `FAIL`.
3. For browser tests, open the run's **Summary** page and download `browser-test-results` for the screenshots.
4. Run the same command on your computer, fix the problem, commit and push. The checks restart by themselves.

This repository is public, so anyone can read these logs. The scan therefore reports "private term 2", never the word itself.

A failure stops the later steps in that job. The other job continues, so you see both results.

## Security choices

- **`permissions: contents: read`** lets the workflow read code and nothing else.
- **Pinned actions.** `actions/checkout@3d3c42e…` names one exact version. A tag such as `v7` can be moved to different code later; a full commit SHA cannot. Dependabot proposes updates.
- **`pull_request`**, not `pull_request_target`. The second one gives pull request code access to secrets even from forks.
- **`persist-credentials: false`** removes GitHub's access token from the runner after checkout.

## Changing the workflow safely

Change one thing at a time, on a branch, through a pull request. The pull request runs your edited version, so you see the effect before merging. Indentation matters in YAML: use spaces, never tabs. Do not remove a failing check to get a green result.
