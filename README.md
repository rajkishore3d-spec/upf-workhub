# UPF WorkHub

A workforce management app for teams that work remotely or across several city offices. Owners assign tasks to a person or a whole city team, review submitted work, track attendance, and see activity and screenshots from a desktop agent that employees run. Employees get their own app for tasks, attendance, goals and notifications.

Built by Raj Kishore, Corvus Studio.

## What is in the repo

| Folder | What it is |
| --- | --- |
| `api` | Express and Prisma 7 API on PostgreSQL. Serves the web app, the agent and the uploads. |
| `web` | React, TypeScript and Vite. The owner dashboard and the employee app. |
| `electron-agent` | Electron wrapper that runs the employee app on Windows and reports activity to the API. |
| `agent` | Older C# and Node agent sources. The packaged binaries are not in the repo. |

## What it does

- Tasks: create for one employee or a whole team (BLR, AMD and so on, taken from the employee's city). Employees marked absent that day are skipped. Open tasks sort first by priority, then deadline.
- Submissions: employees submit a link, notes and an optional image (drag and drop, paste, or browse). Owners review and approve or send back for revision.
- Attendance: derived from tracked active hours, marked by the owner, or marked by the employee with the Mark My Attendance button. A manual entry is never overwritten by the automatic rule.
- Monitoring: the desktop agent records active time and takes screenshots on an interval the owner sets.
- Needs Attention: overdue tasks, inactivity and device alerts, with a Resolve All button.
- Goals, performance, notifications and an audit log that only the owner can open.

## Run it locally

You need Node.js 20 or newer and a PostgreSQL database.

```
cd api
npm install
cp .env.example .env        # then set DATABASE_URL and JWT_SECRET
npm run db:generate
npm run db:migrate
npm run seed
npm run dev                 # API on http://localhost:3001
```

```
cd web
npm install
npm run dev                 # web app on http://localhost:5173
```

To run the Windows app against your local API:

```
cd electron-agent
npm install
$env:HRC_API_URL="http://localhost:3001/api"
npm start
```

To build the Windows exe, run `npm run build` in `electron-agent` after building `web` and copying `web/dist` to `electron-agent/web-dist`.

## Demo logins

The seed script creates an owner with PIN `1234`. Set `SEED_ADMIN_PIN` before seeding to use a different one. The demo scripts in `api/prisma` create fictional employees with sample PINs, tasks and attendance. Never run them against a real database, and change every default PIN and the `JWT_SECRET` before you expose the API to a network.

## A note on monitoring

The agent records activity and screenshots. Tell your employees before you turn it on, and check the monitoring and data-retention rules where you operate.

## License

ISC. See [LICENSE](LICENSE).
