# Rewind survey site

The market-viability survey for Rewind Pro, its waitlist, and the team's private results page. It is a
separate website from the product site in [`../website`](../website/README.md), deployed as its own
Vercel project. React + Vite, with Supabase storing answers and waitlist emails.

| Route | What it is |
|---|---|
| `/` | The survey (14 questions, one per screen) and the Pro waitlist (`/#waitlist`) |
| `/results` | Price analysis, demand charts and CSV export (team only) |

## Run locally

```powershell
cd survey
npm install
copy .env.example .env.local   # then fill in the values
npm run dev -- --port 5174     # http://localhost:5174
npm test
npm run build
```

## Deploy on Vercel

1. **Add New → Project**, import the same GitHub repository again, and set **Root Directory** to `survey`.
   Vercel detects Vite; `vercel.json` already sends every route to `index.html`.
2. Environment variables:

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
   | `VITE_SUPABASE_ANON_KEY` | The publishable (anon) key. Safe in the browser: row-level security only lets visitors add rows. |
   | `VITE_MAIN_URL` | The product site's URL, e.g. `https://rewind-virid.vercel.app`, for the logo and privacy-policy links |

3. Deploy, then set the product site's `VITE_SURVEY_URL` to this site's URL and redeploy that one too.

## Supabase setup

1. Run [`supabase/migrations/0001_market_survey.sql`](../supabase/migrations/0001_market_survey.sql)
   (already applied to the `rewind-web` project).
2. **Authentication → URL Configuration:** set **Site URL** to this survey site's URL and add
   `https://<survey-site>/results` (and `http://localhost:5174/results`) to **Redirect URLs**.
3. Open `/results`, sign in with the emailed link, then make yourself an admin in the SQL editor:

   ```sql
   select id, email from auth.users;
   insert into admins (user_id) values ('<your user id>');
   ```

Once there are 30 responses, `/results` shows the optimal price. Put it in the product site's
`VITE_PRO_PRICE` to show it on the Pricing page.
