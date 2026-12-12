# Nymrel Community Tools

Open [community.nymrel.com](https://community.nymrel.com/). The install menu in the footer explains how to use the six tools offline. Load the site online first. Only static files enter the offline cache. External links, national shelter updates and phone services require connectivity.

Serve the repository root locally with `python3 -m http.server 8000`, then open
<http://localhost:8000/tools/community/>. Run `npm run check` from the root
after installing the verification dependencies in the project README.

- **Lifeline** shows five preset messages in 21 languages. The rest of the interface uses English. Print or save all five messages alongside English
  with the family meeting plan. Add optional medical details, evacuation routes and supply locations. Printed and text copies include those details. Translations are draft aids for communication.
- **CareCircle** keeps tasks, appointments and caregiver notes and past medication events in the tab. Record completed doses only.
  Exchange an editable JSON file for handoffs. Import replaces the current plan
  after confirmation. Dates use local wall time, so agree on a time zone.
  Future open items offer calendar reminders with a 15-minute advance alert
  when time permits.
- **SafeReturn** drafts SMS messages and generates an iCalendar reminder.
  The user sends the messages and imports the reminder. The countdown depends
  on an open tab. An extension draft keeps the original time active until
  the user confirms agreement. Import a fresh reminder after rescheduling.
  Opt-in device notifications require browser permission and an active tab. Contacts can import a separate pair of calendar prompts. These remain scheduled even after arrival. A contact can also opt into a live link. The open page checks every 30 seconds and prompts follow-up at the deadline and 15 minutes later. Suspended tabs and lost connections interrupt monitoring.
- **ReliefMap** requests nationwide open disaster shelters from FEMA on demand. The feed may lag and does not confirm space. ZIP searches open Findhelp. The tool also filters Portland-area service listings. Provider links and
  directions open external sites. Address coordinates use December 2026
  [Census geocoding](https://geocoding.geo.census.gov/). Optional browser
  location is used locally to sort by straight-line distance. Check listings
  with providers before travel. A printable shortlist survives changes to search
  filters in this tab. When adding a listing, update its coordinates too.
- **AccessPath** lists selected Portland facilities with links to venue accessibility information and finds direct rail connections in a Portland schedule snapshot.
  When a direct route is unavailable, it suggests up to three possible changes
  between lines sharing the same platform ID, ordered by listed stop count.
  It uses vehicle and boarding flags, without accounting for service times,
  transfer timing, disruptions or pedestrian access. See the update procedure below.
- **Paperwork Relief** reads pasted English instructions and local UTF-8 text files up to 16,000 characters, suggests
  categories with keyword rules and explains selected terms. Users review
  the checklist, choose reminder times for flagged dates and submit any
  applications directly to the relevant office.

Calendar downloads contain generic titles and times. Import the file and verify
alerts in your calendar app. Plan edits and deletions leave imported events in
the calendar, so remove outdated reminders there.

Form data stays in page memory. Lifeline and CareCircle offer encrypted .nymrel files using AES-256-GCM with a fresh 16-byte salt, 12-byte nonce and a PBKDF2-SHA256 key (600,000 iterations). Passphrases cannot be recovered. Keep a safe copy and share the passphrase separately. Other exports are plain text, JSON, calendar files or printouts. Handle saved copies as private records. External sites and
apps have their own privacy practices.

## Update rail connections

Download the [TriMet static feed](https://developer.trimet.org/schedule/gtfs.zip)
and run `python3 tools/community/routes.py /path/to/gtfs.zip` with Python 3.10+.
Review the resulting `rail.js` and run the trip tests before publishing. Route
patterns include only trips and platforms marked accessible, with regular
boarding and alighting at both ends. The page stops suggesting connections
after the feed expires. Check [TriMet service alerts](https://trimet.org/alerts/)
and [data terms](https://developer.trimet.org/terms_of_use.shtml).

## Release checks

SafeReturn does not send texts or contact emergency services. Agree on a
backup and confirm receipt directly. Only a deadline and state are stored
in a Cloudflare Durable Object. Access expires 24 hours after the deadline.
The tab retains the random control key in session storage. Only share the
read-only link, whose fragment contains the SHA-256 digest of that key.
Deploy changes to the status service from `workers/safereturn` with
`npx wrangler deploy` before releasing a compatible client. Run the sharing
tests for consent, lost connections, time zones, cancellation and overdue prompts.

Run `node scripts/publish-community.mjs --package` to emit the static Vercel
request. The packager derives a cache revision from the public files. On main,
the GitHub CI production job validates this package after all test jobs pass.
Automatic Vercel publishing needs a project-authorized GitHub Actions secret
named `COMMUNITY_VERCEL_TOKEN`. Without it the workflow records a notice.
Set `COMMUNITY_URL` to the deployment origin including its trailing slash
and run `npx playwright test tests/community.spec.mjs tests/offline.spec.mjs tests/sharing.spec.mjs`.
