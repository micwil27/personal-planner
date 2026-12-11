# Personal Planner API

Apply the SQL migrations in order to the local PostgreSQL database using its owner account.
Migration 005 leaves existing accounts and planner data in place. To set the initial
password for an existing account, run `npm run account:activate` from this folder and
enter the account's email and a new password at the terminal prompts. This command
only activates accounts without a password. New local accounts can use **Create an account**.

Sessions live in the local API process and expire after eight hours. Restarting the
API signs users out. For staging, set `NODE_ENV=production` and `PLANNER_ORIGIN` to the
exact HTTPS origin serving the app and API. Verify session storage and login limits
before deploying more than one API process.

## Preparing a private staging copy

Build the web app and API with `npm run build` in each app folder. Set
`PLANNER_WEB_DIR` to the absolute path of the built frontend output, then start the
API with `npm start` from this folder. This lets the frontend and API share one
origin. Use production mode and set `PLANNER_ORIGIN` to the exact HTTPS origin when hosting outside Render.
Choose the API bind address with `PLANNER_HOST` if the staging host requires it.

Create a fresh staging PostgreSQL database, apply the migrations in order as the
database owner, and configure the API to use an account with only the permissions
it needs. Use sample data and two dedicated test accounts. Follow the
[roadmap](../../ROADMAP.md) for the account isolation, recovery, restart,
backup restore, and desktop and mobile checks.

### Render staging

The root `render.yaml` defines a paid web service and a fresh managed database.
Use the HTTPS address provided by Render. The API reads `RENDER_EXTERNAL_URL`
to check browser write requests unless `PLANNER_ORIGIN` is explicitly set.
The sign-in page is publicly reachable, and `PLANNER_ALLOW_REGISTRATION=false`
closes self-service registration on both the page and the API. Keep registration closed
for staging and use sample data only.

Apply the migrations in order from an authorized connection inside the Render
private network. The Blueprint initially supplies the owner connection. Create
a limited runtime role and replace `DATABASE_URL` with its private connection
URL before sharing the staging address.

To provision two test accounts, use the staging database to insert two user
rows without passwords. Choose separate addresses controlled by your testers:

```sql
INSERT INTO users (email, display_name)
VALUES ('tester-one@example.com', 'Tester One'),
       ('tester-two@example.com', 'Tester Two');
```

From the Render service shell, run `npm --prefix apps/api run account:activate`
once for each account. Enter its email and choose a password at the hidden
prompts. The command uses the service's staging database connection.

Before sharing the address, verify that signed-out requests for planner data
return 401, direct registration attempts return 403, and each test account can
only access its own data.
