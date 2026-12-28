# Deployment guide: Vercel + Supabase

**Status: the code is ready; nothing has been deployed yet.** It has not been run against a real Supabase database either:
the first run of step 1 is that test.

One Vercel project serves everything from one address: the website at `/` and the API at `/api` (see `vercel.json`,
which uses [Vercel Services](https://vercel.com/docs/services), a beta feature). Supabase holds the data, including uploaded files.

## 1. Database: Supabase
1. Create a project at supabase.com. Save the database password. The current project is in
   Paris (`eu-west-3`), so `vercel.json` runs the API there too (`cdg1`). If the database moves, change `regions` to match
   (Mumbai is `bom1`): the API must sit next to the database, or every page gets slow.
2. *Connect* > **Transaction pooler** (port 6543): copy the address and put the password in it.
3. On your computer, fill the database. The script asks for the address and a password for the demo accounts:
   ```powershell
   cd backend
   .\.venv\Scripts\python -m scripts.setup_hosted
   ```
   It creates the tables, turns on row level security (so Supabase's own public API cannot read them), and prints a `JWT_SECRET`.

## 2. App: Vercel
1. vercel.com > *Add New* > *Project* > import the GitHub repository. Leave **Root Directory** as the repository root.
2. Add these environment variables before the first deploy:

   | Name | Value |
   |---|---|
   | `APP_ENV` | `production` |
   | `DATABASE_URL` | the Transaction pooler address from step 1 |
   | `JWT_SECRET` | the value the script printed |
   | `GEMINI_API_KEYS` | the keys, separated by commas (optional; without them the tutor quotes the notes only) |

3. Deploy. Every push to `main` then deploys again by itself.

## 3. After deploying (do not skip)
- Open `https://<your-app>.vercel.app/api/health`: it should show `{"status":"ok"}`.
- Log in as a student, a teacher and the admin. Ask the tutor one question. Upload a small PDF.

## Good to know
- **Free limits:** Supabase pauses a free project after 1 week without activity; restore it from the Supabase dashboard.
  Free projects have no automatic backups. Check both plans' current terms before moving to daily school use.
- **Uploads** are limited to 4 MB because Vercel refuses requests over 4.5 MB. Split bigger PDFs by chapter.
- **Demo logins** are shown on the login page only in local development. The demo password is the one chosen in step 1.
- **Real students:** remove the synthetic accounts first, and get the school's agreement on storing student data online.
- The login guard (8 wrong tries, then a 5 minute wait) counts per running server copy, so use strong passwords.
