# Professional website

Personal portfolio of Lokendra Gautam, live at https://lokendra-gautam.web.app: one static page in HTML, CSS and plain JavaScript. No build step.

| Folder | Purpose |
|---|---|
| `public/` | The website, and the only folder that is deployed |
| `tests/` | Automated checks |
| `deploy/`, `firebase.json` | Firebase tool and hosting settings |
| `apps-script/` | Contact form backend, pasted into Google Apps Script by hand |
| `docs/` | Guides. Start with [CI_GUIDE.md](docs/CI_GUIDE.md) |
| `data/`, `tools/` | Source material that is never published |

## Run it locally

```bash
python -m http.server 8000 --directory public    # Windows: py -m http.server ...
```

Open http://localhost:8000.

## Test it

Needs Node.js 24 and Google Chrome.

```bash
cd tests
npm ci
npm test
```

Before the first run, create `tests/private-terms.txt` with one confidential word per line. Git ignores this file. If Chrome is not at `/usr/bin/google-chrome`, set `CHROME_PATH` to its location.

## Make a change

1. `git switch main && git pull`, then `git switch -c feature/short-name`
2. Edit files in `public/` and run the tests.
3. Commit, push and open a pull request to `main`.
4. Merge when the checks are green and you are happy with the change.

Pull requests get a temporary preview link once [Firebase is set up](docs/FIREBASE_SETUP.md). Merging to `main` publishes the live site after your approval; see the [launch guide](docs/LAUNCH_GUIDE.md), which also covers rollback. Architecture, content rules and history: [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md).

## Licence

All rights reserved; see [LICENSE](LICENSE). The fonts are under the SIL Open Font License.
