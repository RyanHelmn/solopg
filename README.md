<p align="center">
  <img src=".github/banner.svg" alt="solopg: create, branch and share Postgres databases on a server you own" width="100%">
</p>

# Solopg

Solopg is for running Postgres on a server you own without giving up the bits of a hosted service you'd miss. You create a database, branch it, copy its connection strings and decide which databases the internet can reach. There's a command line and a dashboard, and both do the same things.

It doesn't run PostgreSQL itself. [Pigsty](https://pigsty.io) does that. Solopg plugs into a Pigsty server you already have, or installs Pigsty first if the server is bare.

## What you get

- `solopg create shop` makes a database with a user and password of its own.
- `solopg branch shop dev` copies `shop` into `shop_dev`. The branch gets separate credentials, so it can't touch its parent, and you can re-copy it from the parent whenever it goes stale.
- Connection strings come pooled and direct, as `.env` lines, full URLs or separate fields. Passwords are stored encrypted on the server.
- Every database is private until you expose it, one at a time, over TLS.
- The dashboard does all of this in a browser. It sits behind a sign-in. You reach it by the server's IP address, by a hostname over HTTPS, or through an SSH tunnel.
- Each database has an explorer in the dashboard: browse tables with sorting and filters, and run SQL in an editor. Both connect as the database's own user, never as a superuser, a statement that runs longer than 30 seconds is stopped, and so is a whole run after 35.
- Databases that were there before Solopg can be adopted, then branched like the rest.

## Requirements

A Debian 13 server you have root on, with Pigsty on it. If the server is bare, the installer offers to install the latest Pigsty for you. If it finds PostgreSQL without Pigsty, it stops and changes nothing.

## Install

Run this on the server as root:

```bash
curl -fsSL https://raw.githubusercontent.com/RyanHelmn/solopg/main/install.sh | bash
```

The installer works through four steps:

1. It looks for Pigsty, and installs it if you say yes.
2. It installs the `solopg` command and asks for the server's addresses and ports.
3. It sets up pooled connections. If you give it a hostname and a certificate, it sets up public access too.
4. It installs the API and dashboard as two services, then prints the dashboard address and the setup code. If you gave a dashboard address, it sets that up first.

## Use it

```bash
solopg create shop              # new database, prints its connection strings
solopg branch shop dev          # copy it to shop_dev with its own login
solopg url shop_dev             # show the strings again
solopg branch shop dev --refresh  # re-copy from shop
solopg expose shop_dev          # reachable from the internet over TLS
solopg unexpose shop_dev        # private again
solopg drop shop_dev            # asks you to type the name first
```

### Dashboard

There are three ways to reach it.

**IP address.** This is the default. Pigsty's Nginx serves the dashboard at `http://<server-ip>` on port 80, with no DNS record and no certificate. The connection is not encrypted, so your sign-in password and the database passwords the dashboard shows can be read on the way. Use it for a first look or on a network you trust. Open port 80 if the server has a firewall. To set it yourself:

```bash
solopg config set DASHBOARD_HOST 203.0.113.7
solopg setup-dashboard
```

**HTTPS on a hostname.** This is the one to use for real work. Point a DNS record for the hostname at the server and open ports 80 and 443. Nginx then serves the dashboard with a Let's Encrypt certificate. Answer the installer's address and email questions, or set them yourself:

```bash
solopg config set DASHBOARD_HOST solopg.example.com
solopg config set DASHBOARD_EMAIL you@example.com
solopg setup-dashboard
```

Run `solopg setup-dashboard` again after changing the dashboard's port. To go back to the tunnel, clear the address with `solopg config set DASHBOARD_HOST ''` and run it again.

While an address is set, signing in through an SSH tunnel no longer works. Ports 80 and 443 also serve Pigsty's own pages, such as Grafana, so change their default passwords.

**SSH tunnel only.** Answer `none` to the installer's address question. The dashboard only listens on the server's loopback address, so open a tunnel from your machine first:

```bash
ssh -L 4401:127.0.0.1:4401 root@your-server
```

Then visit `http://localhost:4401`.

The first account needs a setup code. The installer prints it, and `solopg setup-code` shows it again until the account exists. Sign-up closes once there is an account.

You can change the dashboard's port in Settings. The two services restart on their own. The PostgreSQL and pooler ports are shown there too, but Solopg only reads them from Pigsty and never moves them.

## Commands

| Command | What it does |
| --- | --- |
| `solopg init` | Detect Pigsty and write `/etc/solopg.conf` |
| `solopg status` | Show what is on this server |
| `solopg config` | Show settings |
| `solopg config set <KEY> <value>` | Change a setting. A new API port or dashboard port restarts the API and dashboard |
| `solopg create <name>` | Make a database with its own user and password |
| `solopg url <database>` | Show a database's connection strings |
| `solopg list` | List databases |
| `solopg branch <database> <name>` | Copy a database into `<database>_<name>` (`--refresh`, `--expose`, `--yes`) |
| `solopg drop <database>` | Delete a database and its user (`--yes`) |
| `solopg adopt <database>` | Register a database made another way |
| `solopg stats <database>` | Size, open connections and the slowest queries, as JSON |
| `solopg extension <database>` | List extensions as JSON; add `on <name>` or `off <name>` to switch one |
| `solopg rotate <database>` | Give a database a new password; the old one stops working at once (`--yes`) |
| `solopg expose <database>` | Open one database to the internet over TLS |
| `solopg unexpose <database>` | Make it private again |
| `solopg setup-pooler` | Make pooled connections work for new databases |
| `solopg setup-public` | Install a TLS certificate and open the pooler port |
| `solopg setup-dashboard` | Serve the dashboard at `https://<DASHBOARD_HOST>` through Pigsty's Nginx, or by SSH tunnel only when it is blank |
| `solopg setup-code` | Show the code the sign-up page asks for |
| `solopg import <name>` | Copy a database from Neon, Supabase or any PostgreSQL server; it asks for the connection string (`--refresh`, `--yes`) |
| `solopg alerts` | Show the alert settings and what the checks say now (`set`, `test`, `check`) |
| `solopg backup` | Show where backups go and how the last ones went; `backup s3` moves them to S3-compatible storage, encrypted, `backup now` takes a full backup, `backup passphrase` shows the passphrase |
| `solopg restore <database> --time "2026-01-31 14:05:00"` | Copy one database as it was at that UTC time, from the backups, into a new database `<database>_restored` with its own user and password. The database itself and the rest of the server are not touched. Also in the dashboard: a database's menu, Restore to a point in time |
| `solopg restore <database> --time "2026-01-31 14:05:00" --replace` | The same, but the copy is put in place of the database once it is complete: what was in it is replaced, and its user, password and connection strings stay the same. Asks you to type the database name. Also in the dashboard: choose Replace in the restore window |
| `solopg restore --all --time "2026-01-31 14:05:00"` | Put every database on the server back to how it was at that UTC time, from the backups. Root only, asks you to type the cluster name; the current data is kept in `/pg/data-backup` unless `--discard` |
| `solopg update` | Install the latest Solopg from GitHub. Your databases, settings and account are kept |

## How it is built

There are three parts. `bin/` is the command line, written in Bash, and it's the only part that changes PostgreSQL or Pigsty. `apps/api` is a small NestJS service that runs that command line as an unprivileged user through a narrow sudo rule. For the explorer it also connects straight to PostgreSQL on the loopback address, as that database's own user. `apps/web` is the Next.js dashboard, which only ever talks to the API.

## Development

```bash
pnpm install
pnpm turbo run typecheck lint test
```

The shell tests run in throwaway PostgreSQL containers. Don't run `install.sh`, anything in `bin/` or the test scripts on your own machine: they expect to be root on a database server.

```bash
for t in test/*.sh; do docker run --rm -v "$PWD":/src:ro postgres:18 bash "/src/$t" || break; done
```

## Licence

Apache-2.0.
