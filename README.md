# App version dashboard

Your team views and updates the app's update prompt (Android and iOS), and every save is recorded in an audit log.

## Settings

Copy `.env.example` to `.env.local` and fill it in.

| Name | Meaning |
|---|---|
| `API_BASE_URL` | The API to manage, for example `https://api-pre-prod.movodream.com` |
| `ALLOWED_EMAILS` | Team emails that may sign in, comma separated. Removing one ends that person's session. |
| `MONGODB_URI` | MongoDB connection string, including the database name |
| `READ_ONLY` | Optional. `true` turns publishing off: no update is ever sent. Use it to check a new environment safely. |

## Run

    npm install
    npm run dev                     # development, http://localhost:3000
    npm run build && npm start      # production

In production, serve it behind HTTPS: the session cookie is only sent over a secure connection.
MongoDB holds sessions, sign-in limits and the audit log. Back it up. The dashboard never edits or deletes audit entries, but anyone with database access can.

## Use it from a phone while developing

Put the phone on the same Wi-Fi, run `npm run dev`, and open the "Network" address it prints. Allow Node.js if Windows Firewall asks.
`npm start` will not work this way: sign-in needs HTTPS in production.
