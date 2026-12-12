# Nymrel Community Tools

Serve the repository root locally with `python3 -m http.server 8000`, then open
<http://localhost:8000/tools/community/>. Run `npm run check` from the root
after installing the verification dependencies in the project README.

- **Lifeline** shows preset communication cards in English, Spanish, French
  and Simplified Chinese. It also prints a family meeting plan and links to the
  emergency wallet card. Translations are draft aids for communication.
- **CareCircle** keeps tasks, appointments and caregiver notes in the tab.
  Exchange an editable JSON file for handoffs. Import replaces the current plan
  after confirmation. Dates use local wall time, so agree on a time zone.
- **SafeReturn** drafts SMS messages and generates an iCalendar reminder.
  The user sends the messages and imports the reminder. The countdown depends
  on an open tab. There is no background monitoring or automatic escalation.
- **ReliefMap** filters Portland-area service listings. Provider links and
  directions open external sites. Address coordinates use December 2026
  [Census geocoding](https://geocoding.geo.census.gov/). Optional browser
  location is used locally to sort by straight-line distance. Check listings
  with providers before travel. When adding a listing, update its coordinates too.
- **AccessPath** finds direct rail connections in a Portland schedule snapshot.
  It uses vehicle and boarding flags, without accounting for service times,
  transfers, disruptions or pedestrian access. See the update procedure below.
- **Paperwork Relief** preserves original English instructions, suggests
  categories with keyword rules and explains selected terms. Users review
  the checklist and submit any applications directly to the relevant office.

Form data stays in page memory. Exported files are plain text, JSON, calendar
files or printouts. Handle saved copies as private records. External sites and
apps have their own privacy practices.

## Update rail connections

Download the [TriMet static feed](https://developer.trimet.org/schedule/gtfs.zip)
and run `python3 tools/community/routes.py /path/to/gtfs.zip` with Python 3.10+.
Review the resulting `rail.js` and run the trip tests before publishing. Route
patterns include only trips and platforms marked accessible, with regular
boarding and alighting at both ends. The page stops suggesting connections
after the feed expires. Check [TriMet service alerts](https://trimet.org/alerts/)
and [data terms](https://developer.trimet.org/terms_of_use.shtml).

## Static hosting

Publish `index.html`, `community.js`, `community.css` and `rail.js` at the site
root. Include the sibling `emergency-card` directory at `/emergency-card/`,
`/assets/vendor/qrcode.js` and the repository license. To run browser checks
against a deployment, set `COMMUNITY_URL` to its absolute root URL including
the trailing slash and run `npx playwright test tests/community.spec.mjs`.
