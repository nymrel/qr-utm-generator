# Nymrel Community Tools

Serve the repository root locally with `python3 -m http.server 8000`, then open
<http://localhost:8000/tools/community/>. Run `npm run check` from the root
after installing the verification dependencies in the project README.

- **Lifeline** shows preset communication cards in English, Spanish, French
  and Simplified Chinese. Print or save all five messages alongside English
  with the family meeting plan. The page links to the
  emergency wallet card. Translations are draft aids for communication.
- **CareCircle** keeps tasks, appointments and caregiver notes in the tab.
  Exchange an editable JSON file for handoffs. Import replaces the current plan
  after confirmation. Dates use local wall time, so agree on a time zone.
  Future open items offer calendar reminders with a 15-minute advance alert
  when time permits.
- **SafeReturn** drafts SMS messages and generates an iCalendar reminder.
  The user sends the messages and imports the reminder. The countdown depends
  on an open tab. An extension draft keeps the original time active until
  the user confirms agreement. Import a fresh reminder after rescheduling.
  There is no background monitoring or automatic escalation.
- **ReliefMap** filters Portland-area service listings. Provider links and
  directions open external sites. Address coordinates use December 2026
  [Census geocoding](https://geocoding.geo.census.gov/). Optional browser
  location is used locally to sort by straight-line distance. Check listings
  with providers before travel. A printable shortlist survives changes to search
  filters in this tab. When adding a listing, update its coordinates too.
- **AccessPath** finds direct rail connections in a Portland schedule snapshot.
  When a direct route is unavailable, it suggests up to three possible changes
  between lines sharing the same platform ID, ordered by listed stop count.
  It uses vehicle and boarding flags, without accounting for service times,
  transfer timing, disruptions or pedestrian access. See the update procedure below.
- **Paperwork Relief** preserves original English instructions, suggests
  categories with keyword rules and explains selected terms. Users review
  the checklist, choose reminder times for flagged dates and submit any
  applications directly to the relevant office.

Calendar downloads contain generic titles and times. Import the file and verify
alerts in your calendar app. Plan edits and deletions leave imported events in
the calendar, so remove outdated reminders there.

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
