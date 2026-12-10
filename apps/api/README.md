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
