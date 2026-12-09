set -e
[ -f /.dockerenv ] || { echo "refusing to run outside a container: this test overwrites system files"; exit 1; }
cd /tmp
PGBIN=/usr/lib/postgresql/18/bin
D=/var/lib/postgresql/t
LOG=/var/lib/postgresql/t.log
mkdir -p /usr/pgsql /root/pigsty
ln -sfn $PGBIN /usr/pgsql/bin
printf '#!/bin/bash\nshift 2; exec gosu postgres "$@"\n' > /usr/bin/sudo; chmod +x /usr/bin/sudo
cat > /usr/bin/systemd-run <<'P'
#!/bin/bash
while [[ "$1" == --* ]]; do shift; done
setsid "$@" </dev/null >/dev/null 2>&1 &
P
chmod +x /usr/bin/systemd-run
ln -s /src/bin/solopg /usr/local/bin/solopg
mkdir -p $D; chown postgres $D
gosu postgres $PGBIN/initdb -D $D -A trust --auth-host=scram-sha-256 >/dev/null
gosu postgres $PGBIN/pg_ctl -D $D -l $LOG -w -o "-c log_statement=all -c log_min_duration_statement=0 -c listen_addresses=127.0.0.1" start >/dev/null
cp /src/test/fixtures/pigsty.yml /root/pigsty/
printf 'PIGSTY_HOME=/root/pigsty\nCLUSTER=pg-meta\nPRIVATE_HOST=10.0.0.2\nPUBLIC_HOST=\nPG_PORT=5432\nPOOLER_PORT=6432\n' > /etc/solopg.conf
F=/src/bin/solopg
J=/var/lib/solopg/import
q() { gosu postgres /usr/pgsql/bin/psql -XAtq -d postgres "$@"; }
tcp() { PGPASSWORD=$(sed -E 's|.*://[a-z0-9_]+:([^@]*)@.*|\1|' <<<"$($F url "$1" | head -1)") /usr/pgsql/bin/psql -h 127.0.0.1 -XAtq -U "$1" -d "$1" -c "$2"; }
t() { local d=$1; shift; "$@" || { echo "FAIL: $d"; exit 1; }; }
n() { local d=$1; shift; if "$@" >/dev/null 2>&1; then echo "FAIL: $d"; exit 1; fi; }
refuse() { local d=$1 m=$2 u=$3 o; shift 3; if o=$("$@" 2>&1 <<<"$u"); then echo "FAIL: $d: exited 0"; exit 1; fi; grep -q -- "$m" <<<"$o" || { echo "FAIL: $d: wrong message: $o"; exit 1; }; }
wait_for() { for _ in $(seq 60); do [ "$($F import-status "$1" | head -1)" = "state=running" ] || return 0; sleep 0.5; done; return 1; }

q -c "create role dbuser_monitor login"
q <<<"set log_statement = 'none'; set log_min_duration_statement = -1; create role srcuser login password 'p@ss w/1';"
q -c "create database src owner srcuser" -c "create database other"
q -d src -c "create schema ext authorization srcuser" -c "create extension pg_trgm schema ext"
PGPASSWORD='p@ss w/1' /usr/pgsql/bin/psql -h 127.0.0.1 -XAtq -U srcuser -d src <<'SQL'
create table words (id int primary key, w text);
insert into words select g, 'word' || g from generate_series(1, 50) g;
create index words_trgm on words using gin (w ext.gin_trgm_ops);
create table who (u text);
create function note() returns boolean language plpgsql as $$ begin insert into public.who values (session_user || ' ' || current_setting('is_superuser')); return true; end $$;
create table checked (id int check (note()));
insert into checked values (1);
truncate who;
SQL
URL='postgres://srcuser:p%40ss%20w%2F1@127.0.0.1:5432/src?sslmode=disable&pgbouncer=true'

echo "--- 1 refusals"
refuse "import without a name" "usage: solopg import" "$URL" $F import
refuse "import onto a protected name" "is protected" "$URL" $F import postgres
refuse "import with an unknown option" "unknown option" "$URL" $F import copy --now
refuse "import of something that is not a connection string" "not a connection string Solopg can use" "host=/var/run/postgresql dbname=postgres" $F import copy
refuse "import from a unix socket" "not a connection string Solopg can use" "postgres://postgres@%2Fvar%2Frun%2Fpostgresql/postgres" $F import copy
refuse "import from Neon's pooler" "remove -pooler" "postgres://u:p@ep-x-pooler.eu.aws.neon.tech/db" $F import copy
refuse "import from Supabase's transaction pooler" "transaction pooler" "postgres://u:p@aws-0-eu.pooler.supabase.com:6543/postgres" $F import copy
refuse "import with a broken escape" "not part of a valid escape" "postgres://srcuser:p%4@127.0.0.1:5432/src" $F import copy
refuse "import from a source without TLS, unless asked" "needs ?sslmode=disable" "postgres://srcuser:p%40ss%20w%2F1@127.0.0.1:5432/src" $F import copy
refuse "import with a wrong password" "could not connect to the source" "postgres://srcuser:wrong@127.0.0.1:5432/src" $F import copy
refuse "import over an existing database" "already exists here" "$URL" $F import other
refuse "refresh of a database Solopg did not make" "other was not created by Solopg" "$URL" $F import other --refresh --yes
t "refusals created nothing" [ "$(q -c "select count(*) from pg_roles where rolname in ('copy','other')")" = 0 ]

echo "--- 2 import in the foreground"
out=$($F import copy <<<"$URL")
t "says it ignored an option it does not know" grep -q 'ignoring the connection option pgbouncer' <<<"$out"
t "finished" grep -q "import finished" <<<"$out"
t "table counts match" grep -q 'tables: source=3 new=3' <<<"$out"
n "printed a password" grep -q -e 'postgres://' -e 'p@ss' <<<"$out"
t "the new user can read the rows" [ "$(tcp copy "select count(*) from words")" = 50 ]
t "the new user owns the tables" [ "$(q -d copy -c "select distinct tableowner from pg_tables where schemaname='public'")" = copy ]
t "the extension is in the same schema" [ "$(q -d copy -c "select n.nspname from pg_extension e join pg_namespace n on n.oid=e.extnamespace where extname='pg_trgm'")" = ext ]
t "the index that needs the extension was copied" [ "$(q -d copy -c "select count(*) from pg_indexes where indexname='words_trgm'")" = 1 ]
t "code in the dump ran as the new user, not as a superuser" [ "$(q -d copy -c "select string_agg(distinct u, ',') from who")" = "copy off" ]
t "the copy is registered" [ "$($F list | awk -F'\t' '$1=="copy"{print $6}')" = yes ]
n "the source password is in an argument list or the log" grep -q -e 'p@ss' -e 'p%40ss' $LOG

echo "--- 3 refresh"
PGPASSWORD='p@ss w/1' /usr/pgsql/bin/psql -h 127.0.0.1 -XAtq -U srcuser -d src -c "insert into words values (51, 'new')"
before=$($F url copy)
refuse "refresh without a terminal or --yes" "no terminal to confirm on" "$URL" setsid -w $F import copy --refresh
$F import copy --refresh --yes <<<"$URL" >/dev/null
t "refresh copied the new row" [ "$(tcp copy "select count(*) from words")" = 51 ]
t "refresh kept the password" [ "$($F url copy)" = "$before" ]

echo "--- 4 extensions the source has and this server does not"
X=$(/usr/pgsql/bin/pg_config --sharedir)/extension
for e in pg_net onlysrc; do printf "comment = 'test'\ndefault_version = '1.0'\nrelocatable = true\n" > "$X/$e.control"; echo "create function ${e}_marker() returns int language sql as 'select 1';" > "$X/$e--1.0.sql"; done
q -d src -c "create extension pg_net"
out=$($F import hosted <<<"$URL")
t "names the extension it left out" grep -q 'not copied, extensions that only exist at the source.s host: pg_net' <<<"$out"
t "a host-only extension was created" [ "$(q -d hosted -c "select count(*) from pg_extension where extname='pg_net'")" = 0 ]
q -d src -c "create extension onlysrc"
rm "$X/onlysrc.control"
refuse "import needing an extension this server lacks" "not installed on this server" "$URL" $F import lacking
t "that refusal created nothing" [ "$(q -c "select count(*) from pg_roles where rolname='lacking'")" = 0 ]
printf "comment = 'test'\ndefault_version = '1.0'\nrelocatable = true\n" > "$X/onlysrc.control"
refuse "import needing an extension only an administrator may add" "not one Solopg switches on" "$URL" $F import lacking
t "that refusal created nothing either" [ "$(q -c "select count(*) from pg_roles where rolname='lacking'")" = 0 ]
q -d src -c "drop extension onlysrc" -c "drop extension pg_net" -c "create extension file_fdw" -c "create schema monitor" -c "create table monitor.t (id int)"
refuse "import needing an untrusted extension" "not one Solopg switches on" "$URL" $F import lacking
q -d src -c "create server fs foreign data wrapper file_fdw"
q -d template1 -c "create extension file_fdw" -c "create schema monitor" -c "create server fs foreign data wrapper file_fdw"
$F import tpl <<<"$URL" >/dev/null
t "an extension every new database already has does not block the import" [ "$(tcp tpl "select count(*) from words")" = 51 ]
t "the monitor schema was copied" [ -z "$(q -d tpl -c "select to_regclass('monitor.t')")" ]

echo "--- 5 in the background"
refuse "status of an import that never ran" "no import into never is on record" "" $F import-status never
refuse "status with a bad name" "names must be lowercase" "" $F import-status 'a;b'
out=$($F import bg --start <<<"$URL")
t "start message" grep -q 'import into bg started' <<<"$out"
t "the import ended" wait_for bg
t "state is done" [ "$($F import-status bg | head -1)" = "state=done" ]
t "the log shows the end" grep -q 'import finished' <<<"$($F import-status bg)"
n "the log shows the result marker" grep -q '^result=' <<<"$($F import-status bg)"
t "the list shows it" [ "$($F import-status | awk -F'\t' '$1=="bg"{print $2}')" = "done" ]
t "the stored connection string is gone" [ ! -e $J/bg.url ]
t "the import folder is private" [ "$(stat -c %a $J)" = 700 ]
t "the background copy has the rows" [ "$(tcp bg "select count(*) from words")" = 51 ]
flock $J/bg.lock sleep 3 &
sleep 0.5
t "state is running while the lock is held" [ "$($F import-status bg | head -1)" = "state=running" ]
refuse "a second import into the same name" "already running" "$URL" $F import bg --refresh --yes --start
wait
refuse "start of a refresh without --yes" "add --yes" "$URL" $F import bg --refresh --start
q -d src -c "create table secret (id int)" -c "revoke all on secret from public"
$F import bad --start <<<"$URL" >/dev/null
t "the failing import ended" wait_for bad
t "state is failed" [ "$($F import-status bad | head -1)" = "state=failed" ]
t "the log says why" grep -q 'pg_dump of the source failed' <<<"$($F import-status bad)"
$F drop bad --yes >/dev/null
refuse "status after the database was dropped" "no import into bad is on record" "" $F import-status bad
q -d src -c "drop table secret"
(umask 077; echo "postgres://srcuser:wrong@127.0.0.1:5432/src?sslmode=disable" > $J/early.url)
: > $J/early.log
n "a job whose source stopped answering" $F import early --yes --job
t "that job is failed" [ "$($F import-status early | head -1)" = "state=failed" ]
t "its log says why" grep -q 'could not connect to the source' <<<"$($F import-status early)"
t "its stored connection string is gone" [ ! -e $J/early.url ]
t "it created nothing" [ "$(q -c "select count(*) from pg_roles where rolname='early'")" = 0 ]
t "clear message" grep -q 'cleared the record' <<<"$($F import-status early --clear)"
refuse "status after clearing" "no import into early is on record" "" $F import-status early
(umask 077; echo "$URL" > $J/stale.url)
: > $J/stale.log
touch -d '5 minutes ago' $J/stale.url
t "a start that never ran shows as failed" [ "$($F import-status stale | head -1)" = "state=failed" ]
$F import-status stale --clear >/dev/null
t "clearing it removed the stored connection string" [ ! -e $J/stale.url ]
(umask 077; echo "$URL" > $J/twice.url)
refuse "a start while another start is handing over" "already starting" "$URL" $F import twice --start
rm $J/twice.url
flock $J/bg.lock sleep 2 &
sleep 0.5
refuse "clearing a running import" "still running" "" $F import-status bg --clear
wait

echo "--- 6 a Supabase project"
q -c "create role supabase_admin" -c "create role authenticated"
q -d src -c "grant usage on schema public to authenticated" -c "create schema auth authorization srcuser" -c "create schema storage authorization srcuser"
PGPASSWORD='p@ss w/1' /usr/pgsql/bin/psql -h 127.0.0.1 -XAtq -U srcuser -d src <<'SQL'
create table auth.users (id int primary key, email text);
insert into auth.users values (1, 'a@example.com');
create function auth.uid() returns int language sql as 'select 1';
create table storage.objects (id int);
create table profiles (id int primary key references auth.users (id));
insert into profiles values (1);
alter table profiles enable row level security;
create policy own on profiles to authenticated using (auth.uid() = id);
SQL
out=$($F import supa <<<"$URL")
t "says it is a Supabase project" grep -q 'source is a Supabase project' <<<"$out"
t "lists the schema it left out" grep -q "not copied, Supabase's own schemas: storage" <<<"$out"
t "counts the policies it left out" grep -q 'not copied, row-level security policies: 1 ' <<<"$out"
t "the sign-in users were copied as data" [ "$(tcp supa "select email from auth.users")" = "a@example.com" ]
t "the table that points at them was copied" [ "$(tcp supa "select count(*) from profiles")" = 1 ]
t "auth.uid() exists for code that calls it" [ "$(tcp supa "select auth.uid()")" = 1 ]
t "the storage schema was copied" [ "$(q -d supa -c "select count(*) from pg_namespace where nspname='storage'")" = 0 ]
t "a policy was copied" [ "$(q -d supa -c "select count(*) from pg_policy")" = 0 ]
t "table counts match without the skipped schema" grep -q 'tables: source=5 new=5' <<<"$out"
echo ALL PASSED
