# Working on Nymrel tools

Start at the Git root. Check `git status --short --branch`, `git rev-parse HEAD`
and `git ls-remote origin refs/heads/main`. Preserve existing work and check
open pull requests for overlap. If the remote is unavailable, record the
local revision and continue local checks. This checkout is sufficient for
development. No studio credentials or production tokens are needed.

## Find the right change

| Work | Source | Tests |
| --- | --- | --- |
| QR links and campaign tracking | `tools/qr-utm-generator/`, `assets/` | `tests/qr-utm-generator.spec.mjs` |
| Lifeline, CareCircle, SafeReturn, ReliefMap, AccessPath and Paperwork Relief | [Community guide](tools/community/README.md), `tools/community/` | `tests/community.spec.mjs`, `tests/offline.spec.mjs` |
| Printable emergency card | `tools/emergency-card/` | `tests/emergency-card.spec.mjs` |
| Shared check-in status | `tools/community/sharing.js`, `workers/safereturn/` | `tests/sharing.spec.mjs` |
| Offline and release files | `tools/community/sw.js`, `scripts/publish-community.mjs` | `tests/offline.spec.mjs` and package inspection |

## Run in a fresh cloud workspace

Use the Node version in `.node-version` and the npm version in `package.json`.
Read [Contributing](CONTRIBUTING.md) and run from the root.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run check
```

For a quick static check use `npm run verify:static`. To exercise one feature,
run `npx playwright test tests/sharing.spec.mjs` or substitute a test above.
Playwright starts its own server. For manual checks use `npm run serve:test`
and open `http://localhost:4173/tools/community/#safereturn` or
`http://localhost:4173/tools/qr-utm-generator/`.

Use fictional data and mocked external services. Keep campaigns local.
Never send test texts or use real contact links. Shared check-in tests mock
the status service. A passing browser suite alone cannot verify live delivery.

## Check the release without deploying

Run this from a committed checkout to compare the static package with
the public release. The first command prints only the release metadata.

```sh
node scripts/publish-community.mjs --package | node -e 'const p=JSON.parse(require("node:fs").readFileSync(0,"utf8")); console.log(p.files.find(f=>f.file==="release.json").data)'
curl -fsS https://community.nymrel.com/release.json
```

The asset digest can match across documentation-only revisions. A passing
CI job can mean package validation alone. Check the deployed revision and
digest separately. The Cloudflare status service has a separate release.
Keep new offline assets in both the service worker and static package.
Report the revision, changed paths, checks and any unverified live behavior.
