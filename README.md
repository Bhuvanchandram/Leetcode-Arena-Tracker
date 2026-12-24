# LeetCode Arena

A lightweight, responsive team analytics dashboard for public LeetCode profiles. Built with Go's standard library and vanilla HTML, CSS and JavaScript.

## Features

- Add, edit, search, sort and remove up to 100 public LeetCode usernames.
- Search, sort and compare team members.
- Team KPIs, leaderboard, difficulty distribution, per-member comparisons and contest stats.
- Acceptance rate based on LeetCode's accepted / total submission counts.
- Daily snapshots store total, Easy, Medium and Hard solved counts per member. Use the From / To date filter to see team problems solved in a selected period.
- Import/export team data as JSON to move it between browsers or share a snapshot.
- Responsive desktop, tablet and mobile layouts.
- Five-minute in-memory server cache to reduce repeated requests to LeetCode.
- No database, Docker, Node.js, npm, credentials or paid service required.

## Run locally

Requires Go 1.22 or newer.

```bash
go run .
```

Open http://localhost:8080.

## Free hosting on Render

1. Push this folder to a GitHub repository.
2. Sign in to [Render](https://render.com/), choose **New → Blueprint**, and connect the repository.
3. Render reads `render.yaml` and creates the free Go web service.
4. Open the generated `https://....onrender.com` URL.

You can also create a **Web Service** manually with runtime **Go**, build command `go build -o app .`, start command `./app`, and plan **Free**. The app reads Render's `PORT` environment variable automatically.

### Free-tier caveat

Render's free web services spin down after 15 minutes without traffic and can take around a minute to wake up. The service filesystem is ephemeral, so this app deliberately keeps team lists and history in browser localStorage instead of writing them to the server. That means data belongs to the browser/device where it was entered. Use **Export** and **Import** to move it. Render may restart free services, and the first visit after idle may be slow.

## Data and privacy

The app only requests public LeetCode profile data. It does not ask for or store LeetCode passwords, session cookies or API keys. Team usernames and saved snapshots stay in the browser's localStorage. If you clear browser storage, use Export first to keep a backup.

## Notes

- LeetCode controls its public GraphQL endpoint; availability, fields and rate limits can change. A failed lookup is shown in the UI and can be retried.
- Acceptance rate is an approximate profile-level ratio: accepted submissions divided by total submissions, as returned by LeetCode. It is not the percentage of unique problems solved.
- Date-range reporting is based on saved daily snapshots. The app compares the last snapshot before the selected start date with the latest snapshot on or before the selected end date. Refresh profiles at least once per day for the best coverage. It cannot reconstruct activity from before tracking began. Existing older snapshots may show total changes only; difficulty breakdown is available from new detailed snapshots onward.
- There is no shared multi-user account or central team database. Anyone opening the public URL has their own local team board. Add authentication and shared storage only if you later need a centrally managed team.

## Competition features

- Weighted all-time points: Easy = 1, Medium = 2, Hard = 4.
- Leaderboard sorts by points, then total accepted problems as a tie-breaker.
- Group activity calendar deduplicates accepted submissions by member + problem slug + local calendar date. Selecting a date shows the members active and their distinct accepted problem titles.
- Activity comes from LeetCode's `recentAcSubmissionList` (up to 100 recent accepted submissions returned per profile refresh). It is not a complete lifetime calendar; older days may be missing if they fall outside LeetCode's recent-submission response window.
- The date-range summary still uses profile snapshots and needs a baseline snapshot before the selected start date.
- Roster, snapshots and activity are stored in browser localStorage in this edition. Export/Import includes activity records. Different browsers do not share data; a shared persistent team store is a separate deployment upgrade.
