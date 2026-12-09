set -e
[ -f /.dockerenv ] || { echo "refusing to run outside a container: this test overwrites system files"; exit 1; }
cd /tmp
PGBIN=/usr/lib/postgresql/18/bin
D=/var/lib/postgresql/t
mkdir -p /usr/pgsql /root/pigsty /pg
chown postgres /pg
ln -sfn $PGBIN /usr/pgsql/bin
printf '#!/bin/bash\nshift 2; exec gosu postgres "$@"\n' > /usr/bin/sudo; chmod +x /usr/bin/sudo
cat > /usr/bin/systemd-run <<'P'
#!/bin/bash
while [[ "$1" == --* ]]; do shift; done
setsid "$@" </dev/null >/dev/null 2>&1 &
P
chmod +x /usr/bin/systemd-run
ln -s /src/bin/solopg /usr/local/bin/solopg
cat > /usr/local/bin/pgbackrest <<'P'
#!/bin/bash
case " $* " in
  *" info "*) cat /tmp/info ;;
  *" check "*) : ;;
  *" restore "*)
    echo "$*" >> /tmp/restores
    [ ! -e /tmp/restore_fail ] || { echo "ERROR: [075]: no backup set found to restore"; exit 75; }
    for a in "$@"; do case "$a" in --pg1-path=*) d=${a#*=} ;; esac; done
    cp -a /tmp/base/. "$d"
    touch "$d/recovery.signal"
    printf "restore_command = 'false'\nrecovery_target = 'immediate'\nrecovery_target_action = 'pause'\n" >> "$d/postgresql.auto.conf" ;;
esac
P
chmod +x /usr/local/bin/pgbackrest
cat > /usr/local/bin/df <<'P'
#!/bin/bash
if [ -e /tmp/df_small ]; then printf 'Filesystem 1024-blocks Used Available Capacity Mounted on\n/dev/x 100 90 10 90%% /\n'; else exec /usr/bin/df "$@"; fi
P
chmod +x /usr/local/bin/df
mkdir -p $D; chown postgres $D
gosu postgres $PGBIN/initdb -D $D -A trust --auth-host=scram-sha-256 >/dev/null
gosu postgres $PGBIN/pg_ctl -D $D -l /var/lib/postgresql/t.log -w -o "-c listen_addresses=127.0.0.1" start >/dev/null
cp /src/test/fixtures/pigsty.yml /root/pigsty/
printf 'PIGSTY_HOME=/root/pigsty\nCLUSTER=pg-meta\nPRIVATE_HOST=10.0.0.2\nPUBLIC_HOST=\nPG_PORT=5432\nPOOLER_PORT=6432\n' > /etc/solopg.conf
F=/src/bin/solopg
J=/var/lib/solopg/restore-db
SIDE=/pg/solopg-restore
q() { gosu postgres /usr/pgsql/bin/psql -XAtq -d postgres "$@"; }
t() { local d=$1; shift; "$@" || { echo "FAIL: $d"; exit 1; }; }
n() { local d=$1; shift; if "$@" >/dev/null 2>&1; then echo "FAIL: $d"; exit 1; fi; }
refuse() { local d=$1 m=$2 o; shift 2; if o=$("$@" 2>&1 </dev/null); then echo "FAIL: $d: exited 0"; exit 1; fi; grep -q -- "$m" <<<"$o" || { echo "FAIL: $d: wrong message: $o"; exit 1; }; [ ! -e /tmp/restores ] || { echo "FAIL: $d: the backup was read"; exit 1; }; }
at() { date -u -d "@$1" '+%Y-%m-%d %H:%M:%S'; }
clean() { t "the temporary copy is gone" [ ! -e $SIDE ]; t "the temporary server is stopped" [ -z "$(pgrep -f -- "-D /pg/solopg-restore/data" || true)" ]; }
wait_for() { for _ in $(seq 60); do [ "$($F restore "$1" --status | head -1)" = "state=running" ] || return 0; sleep 1; done; return 1; }
NOW=$(date +%s)
printf '[{"name":"pg-meta","backup":[{"error":false,"timestamp":{"start":%s,"stop":%s}}]}]\n' $((NOW - 7300)) $((NOW - 7200)) > /tmp/info
OK=$(at $((NOW - 3600)))

$F create app >/dev/null
$F create evil >/dev/null
q -c "create database stranger"
q -d app -c "create extension pg_trgm" -c "create table marker (note text)" -c "insert into marker values ('before')" -c "alter table marker owner to app"
q -d evil -c "create function f() returns event_trigger language plpgsql as 'begin end'" -c "create event trigger et on ddl_command_start execute function f()"
gosu postgres $PGBIN/pg_basebackup -D /tmp/base -X fetch -c fast
q -d app -c "insert into marker values ('after')"

echo "--- 1 refusals change nothing"
refuse "no arguments" "usage: solopg restore <database>" $F restore
refuse "the old whole-server form" "usage: solopg restore <database>" $F restore --time "$OK"
refuse "no time" "usage: solopg restore <database>" $F restore app
refuse "an unknown option" "usage: solopg restore <database>" $F restore app --time "$OK" --force
refuse "a time with a zone" "usage: solopg restore <database>" $F restore app --time "$OK+02"
refuse "a bad name" "names must be lowercase" $F restore 'a;b' --time "$OK"
refuse "a name too long to copy beside" "too long a name" $F restore "$(printf 'a%.0s' $(seq 60))" --time "$OK"
refuse "a protected database" "postgres is protected" $F restore postgres --time "$OK"
refuse "a database Solopg did not create" "stranger was not created by Solopg" $F restore stranger --time "$OK"
refuse "a date that does not exist" "not a real date" $F restore app --time "2026-13-45 10:00:00"
refuse "a time before the oldest backup" "earliest time you can restore to is just after $(at $((NOW - 7200)))" $F restore app --time "$(at $((NOW - 9000)))"
refuse "a time in the future" "is in the future" $F restore app --time "$(at $((NOW + 3600)))"
touch /tmp/df_small
refuse "a full disk" "not enough room to restore app" $F restore app --time "$OK"
refuse "a full disk, from the dashboard" "not enough room to restore app" $F restore-db app --time "$OK" --start
rm /tmp/df_small
q -c "create role app_restored"
refuse "a user of that name already there" "app_restored already exists" $F restore app --time "$OK"
q -c "drop role app_restored"
t "refusals made no database" [ "$(q -c "select count(*) from pg_database where datname like '%_restored'")" = 0 ]
t "status before any restore" [ "$($F restore app --status)" = "state=none" ]
refuse "the whole-server restore still asks for a time" "usage: solopg restore --all --time" $F restore --all

echo "--- 2 a restore in the foreground"
out=$($F restore app --time "${OK%:*}"); echo "$out"
t "the backup was read for this database only" grep -q -- "--db-include=app " /tmp/restores
t "the copy has its own spool and lock folders" grep -q -- "--spool-path=/pg/solopg-restore/spool --lock-path=/pg/solopg-restore/lock" /tmp/restores
t "the copy is never archived" grep -q -- "--archive-mode=off" /tmp/restores
t "the copy pauses, never promotes" grep -q -- "--target-action=pause" /tmp/restores
t "the time is passed as UTC" grep -q -- "--target=${OK%:*}:00+00" /tmp/restores
t "the copy has the row from before" [ "$(q -d app_restored -c "select string_agg(note, ',') from marker")" = before ]
t "the live database is untouched" [ "$(q -d app -c "select string_agg(note, ',' order by note) from marker")" = "after,before" ]
t "the extension came along" [ "$(q -d app_restored -c "select count(*) from pg_extension where extname='pg_trgm'")" = 1 ]
t "the copy belongs to its own user" [ "$(q -c "select pg_get_userbyid(datdba) from pg_database where datname='app_restored'")" = app_restored ]
t "the table belongs to that user" [ "$(q -d app_restored -c "select tableowner from pg_tables where tablename='marker'")" = app_restored ]
t "it is registered as a branch of app" [ "$(q -d solopg -c "select parent from registry where name='app_restored'")" = app ]
URL=$(grep '^DIRECT_URL=' <<<"$out")
t "the printed password works" [ "$(PGPASSWORD=$(sed -E 's|.*://[a-z_]+:([^@]*)@.*|\1|' <<<"$URL") /usr/pgsql/bin/psql -h 127.0.0.1 -XAtq -U app_restored -d app_restored -c "select count(*) from marker")" = 1 ]
t "url shows it" grep -q 'app_restored' <<<"$($F url app_restored)"
clean
rm /tmp/restores
refuse "a second restore beside the first" "app_restored already exists" $F restore app --time "$OK"
t "drop removes the copy" $F drop app_restored --yes

echo "--- 3 failures clean up"
touch /tmp/restore_fail
n "a backup that cannot be read" $F restore app --time "$OK"
rm /tmp/restore_fail
clean
t "nothing was made" [ "$(q -c "select count(*) from pg_database where datname='app_restored'")$(q -c "select count(*) from pg_roles where rolname='app_restored'")" = 00 ]
out=$($F restore evil --time "$OK" 2>&1) && { echo "FAIL: a copy that cannot be loaded exited 0"; exit 1; }
t "it says the copy was removed" grep -q 'evil_restored was removed again' <<<"$out"
clean
t "the half-made database is gone" [ "$(q -c "select count(*) from pg_database where datname='evil_restored'")$(q -c "select count(*) from pg_roles where rolname='evil_restored'")" = 00 ]
t "and is not in the registry" [ "$(q -d solopg -c "select count(*) from registry where name='evil_restored'")" = 0 ]
mkdir -p $SIDE/stale
t "a restore after a killed one" $F restore app --time "$OK"
t "the stale folder was replaced and removed" [ ! -e $SIDE ]
$F drop app_restored --yes >/dev/null

echo "--- 3b replace"
rm -f /tmp/restores
refuse "replace without a terminal or --yes" "no terminal to confirm on" $F restore app --time "$OK" --replace
PWBEFORE=$(q -d solopg -c "select password_enc from registry where name='app'")
out=$($F restore app --time "$OK" --replace --yes); echo "$out"
t "app holds only the row from before" [ "$(q -d app -c "select string_agg(note, ',') from marker")" = before ]
t "app still belongs to its own user" [ "$(q -c "select pg_get_userbyid(datdba) from pg_database where datname='app'")" = app ]
t "the table belongs to app" [ "$(q -d app -c "select tableowner from pg_tables where tablename='marker'")" = app ]
t "the stored password did not change" [ "$(q -d solopg -c "select password_enc from registry where name='app'")" = "$PWBEFORE" ]
t "the stored password still works" [ "$(PGPASSWORD=$($F url app | sed -n -E 's|^DIRECT_URL=.*://[a-z_]+:([^@]*)@.*|\1|p') /usr/pgsql/bin/psql -h 127.0.0.1 -XAtq -U app -d app -c "select count(*) from marker")" = 1 ]
t "app accepts connections" [ "$(q -c "select datallowconn from pg_database where datname='app'")" = t ]
t "no copy, old data or extra user is left" [ "$(q -c "select count(*) from pg_database where datname in ('app_restored','app_replaced')")$(q -c "select count(*) from pg_roles where rolname='app_restored'")$(q -d solopg -c "select count(*) from registry where name='app_restored'")" = 000 ]
t "it says the connection strings are unchanged" grep -q 'connection strings are unchanged' <<<"$out"
clean
out=$($F restore evil --time "$OK" --replace --yes 2>&1) && { echo "FAIL: a replace that cannot be loaded exited 0"; exit 1; }
t "a failed replace leaves the database as it was" [ "$(q -d evil -c "select count(*) from pg_event_trigger")$(q -c "select datallowconn from pg_database where datname='evil'")" = 1t ]
clean
rm -f /tmp/restores
q -d app -c "insert into marker values ('after')"

printf '#!/bin/bash\nexit 1\n' > /root/pigsty/pgsql-pitr.yml; chmod +x /root/pigsty/pgsql-pitr.yml
rm -f /tmp/restores
flock /var/lib/solopg/restore-db/lock sleep 2 &
sleep 0.5
refuse "the whole-server restore while one database is being restored" "one database is being restored" $F restore --all --time "$OK" --yes
wait

echo "--- 4 in the background"
out=$($F restore-db app --time "$OK" --start)
t "start message" grep -q 'restore of app started' <<<"$out"
t "the restore ended" wait_for app
t "state is done" [ "$($F restore-db app --status | head -1)" = "state=done" ]
t "the log shows the end" grep -q 'restore finished' <<<"$($F restore app --status)"
n "the log shows the result marker" grep -q '^result=' <<<"$($F restore app --status)"
n "the log shows a password" grep -q 'postgres://' $J/app.log
t "the log folder is private" [ "$(stat -c %a $J)" = 700 ]
t "the background copy has the row from before" [ "$(q -d app_restored -c "select string_agg(note, ',') from marker")" = before ]
clean
rm -f /tmp/restores
flock $J/lock sleep 3 &
sleep 0.5
refuse "a restore while another runs" "of another database is running" $F restore-db evil --time "$OK" --start
wait
flock $J/app.lock sleep 2 &
sleep 0.5
$F restore-db app --time "$OK" --job >/dev/null 2>&1 &
sleep 1
t "a second job does not empty the log while the first holds the lock" grep -q 'restore finished' $J/app.log
n "a job without a time" $F restore-db app --job
t "nor does a job without a time" grep -q 'restore finished' $J/app.log
t "state is running while the lock is held" [ "$($F restore app --status | head -1)" = "state=running" ]
wait
$F restore-db evil --time "$OK" --start >/dev/null
t "the failing restore ended" wait_for evil
t "state is failed" [ "$($F restore evil --status | head -1)" = "state=failed" ]
t "the log says why" grep -q 'event trigger' <<<"$($F restore evil --status)"
clean
t "other databases were left alone" [ "$(q -c "select count(*) from pg_database where datname in ('app','evil','stranger','app_restored')")" = 4 ]
echo "ALL PASSED"
