set -e
[ -f /.dockerenv ] || { echo "refusing to run outside a container: this test overwrites system files"; exit 1; }
cd /tmp
PGBIN=/usr/lib/postgresql/18/bin
D=/var/lib/postgresql/t
LOG=/var/lib/postgresql/t.log
mkdir -p /usr/pgsql /root/pigsty
ln -sfn $PGBIN /usr/pgsql/bin
printf '#!/bin/bash\nshift 2; exec gosu postgres "$@"\n' > /usr/bin/sudo; chmod +x /usr/bin/sudo
mkdir -p $D; chown postgres $D
gosu postgres $PGBIN/initdb -D $D -A trust --auth-host=scram-sha-256 >/dev/null
gosu postgres $PGBIN/pg_ctl -D $D -l $LOG -w -o "-c log_statement=all -c log_min_duration_statement=0 -c listen_addresses=127.0.0.1 -c shared_preload_libraries=pg_stat_statements" start >/dev/null
cp /src/test/fixtures/pigsty.yml /root/pigsty/
printf 'PIGSTY_HOME=/root/pigsty\nCLUSTER=pg-meta\nPRIVATE_HOST=10.0.0.2\nPUBLIC_HOST=\nPG_PORT=5432\nPOOLER_PORT=6432\n' > /etc/solopg.conf
F=/src/bin/solopg
q() { gosu postgres /usr/pgsql/bin/psql -XAtq -d postgres "$@"; }
tcp() { PGPASSWORD=$1 /usr/pgsql/bin/psql -h 127.0.0.1 -XAtq -U "$2" -d "$3" -c "${4:-select 1}"; }
pw() { sed -E 's|.*://[a-z_]+:([^@]*)@.*|\1|' <<<"$1"; }
t() { local d=$1; shift; "$@" || { echo "FAIL: $d"; exit 1; }; }
n() { local d=$1; shift; if "$@" >/dev/null 2>&1; then echo "FAIL: $d"; exit 1; fi; }
refuse() { local d=$1 m=$2 o; shift 2; if o=$("$@" 2>&1); then echo "FAIL: $d: exited 0"; exit 1; fi; grep -q -- "$m" <<<"$o" || { echo "FAIL: $d: wrong message: $o"; exit 1; }; }
notty() { setsid -w "$@" </dev/null; }
js() { q -c "select ('${1//\'/\'\'}'::jsonb) $2"; }

q -c "create role dbuser_monitor login"
q -c "create database other"
URL=$($F create app | grep ^DATABASE_URL)
PW1=$(pw "$URL")

echo "--- 1 stats"
refuse "stats of an unregistered database" "other was not created by Solopg" $F stats other
refuse "stats with a bad name" "names must be lowercase" $F stats 'a;b'
refuse "stats with extra arguments" "usage: solopg stats" $F stats app extra
out=$($F stats app)
t "stats size is a number" [ "$(js "$out" "->> 'sizeBytes' ~ '^[0-9]+\$'")" = t ]
t "stats connections" [ "$(js "$out" "->> 'connections'")" = 0 ]
t "stats without pg_stat_statements has no slow queries" [ "$(js "$out" "-> 'slowQueries'")" = "[]" ]
q -c "create schema monitor" -c "create extension pg_stat_statements schema monitor"
tcp "$PW1" app app "create table slow_marker_table (id int)" >/dev/null
q -d app -c "select 'superuser_marker'" >/dev/null
out=$($F stats app)
t "stats lists the owner's query" grep -q 'slow_marker_table' <<<"$out"
n "stats lists a superuser's query" grep -q 'superuser_marker' <<<"$out"
t "stats rows have numbers" [ "$(js "$out" "#>> '{slowQueries,0,calls}' ~ '^[0-9]+\$'")" = t ]
t "stats is valid JSON with meanMs" [ "$(js "$out" "#> '{slowQueries,0}' ? 'meanMs'")" = t ]

echo "--- 2 extension list and on"
refuse "extension on an unregistered database" "other was not created by Solopg" $F extension other
refuse "extension on a protected database" "is protected" $F extension postgres
refuse "extension with an unknown action" "usage: solopg extension" $F extension app maybe pg_trgm
refuse "extension on without a name" "usage: solopg extension" $F extension app on
out=$($F extension app)
t "list offers pg_trgm switched off" [ "$(js "$out" "@> '[{\"name\":\"pg_trgm\",\"version\":null,\"locked\":false}]'")" = t ]
t "list shows plpgsql locked" [ "$(js "$out" "@> '[{\"name\":\"plpgsql\",\"locked\":true}]'")" = t ]
t "list hides an untrusted extension that is off" [ "$(js "$out" "@> '[{\"name\":\"file_fdw\"}]'")" = f ]
refuse "an untrusted extension" "cannot be switched on here" $F extension app on file_fdw
refuse "an extension that is not installed" "cannot be switched on here" $F extension app on vector
refuse "a hostile extension name" "is not one Solopg can handle" $F extension app on 'x";drop'
t "nothing was created by refusals" [ "$(q -d app -c "select count(*) from pg_extension")" = 1 ]
out=$($F extension app on pg_trgm)
t "on message" grep -q 'extension pg_trgm is on in app' <<<"$out"
t "a trusted extension belongs to the database owner" [ "$(q -d app -c "select pg_get_userbyid(extowner) from pg_extension where extname='pg_trgm'")" = app ]
$F extension app on pg_trgm >/dev/null
t "list shows the installed version" [ "$(js "$($F extension app)" "@> '[{\"name\":\"pg_trgm\",\"locked\":false}]'")" = t ]
n "list shows pg_trgm as off" [ "$(js "$($F extension app)" "@> '[{\"name\":\"pg_trgm\",\"version\":null}]'")" = t ]
$F extension app on pg_stat_statements >/dev/null
t "a listed extension goes into public" [ "$(q -d app -c "select n.nspname from pg_extension e join pg_namespace n on n.oid=e.extnamespace where extname='pg_stat_statements'")" = public ]

echo "--- 2a listed extensions run their install script where the owner cannot plant anything"
X=$(/usr/pgsql/bin/pg_config --sharedir)/extension
printf "comment = 'test'\ndefault_version = '1.0'\nrelocatable = true\n" > "$X/vector.control"
echo "create function vector_marker() returns int language sql as 'select 1';" > "$X/vector--1.0.sql"
printf "comment = 'test'\ndefault_version = '1.0'\nrelocatable = false\n" > "$X/postgis.control"
echo "create function postgis_marker() returns int language sql as 'select 1';" > "$X/postgis--1.0.sql"
t "list offers vector" [ "$(js "$($F extension app)" "@> '[{\"name\":\"vector\",\"version\":null,\"locked\":false}]'")" = t ]
tcp "$PW1" app app "create schema solopg_ext_tmp" >/dev/null
n "on with the owner squatting the install schema" $F extension app on vector
t "squatted install created nothing" [ "$(q -d app -c "select count(*) from pg_extension where extname='vector'")" = 0 ]
tcp "$PW1" app app "drop schema solopg_ext_tmp" >/dev/null
$F extension app on vector >/dev/null
t "a relocatable listed extension ends up in public" [ "$(q -d app -c "select n.nspname from pg_extension e join pg_namespace n on n.oid=e.extnamespace where extname='vector'")" = public ]
t "its function is in public" [ "$(tcp "$PW1" app app "select public.vector_marker()")" = 1 ]
t "the install schema is gone" [ "$(q -d app -c "select count(*) from pg_namespace where nspname='solopg_ext_tmp'")" = 0 ]
t "on twice says so" grep -q 'already on' <<<"$($F extension app on vector)"
$F extension app off vector >/dev/null
tcp "$PW1" app app "create function public.mine() returns int language sql as 'select 1'" >/dev/null
q -c "alter database app connection limit 7"
PUB="already holds functions, operators or types of its own"
refuse "a fixed-schema listed extension beside the owner's functions" "$PUB" $F extension app on postgis
t "refused install created nothing" [ "$(q -d app -c "select count(*) from pg_extension where extname='postgis'")" = 0 ]
t "refused install restored the connection limit" [ "$(q -c "select datconnlimit from pg_database where datname='app'")" = 7 ]
tcp "$PW1" app app "alter extension pg_trgm add function public.mine()" >/dev/null
refuse "the owner's function dressed up as an extension member" "$PUB" $F extension app on postgis
tcp "$PW1" app app "alter extension pg_trgm drop function public.mine(); drop function public.mine(); create type public.mood as enum ('ok')" >/dev/null
refuse "a fixed-schema listed extension beside the owner's type" "$PUB" $F extension app on postgis
tcp "$PW1" app app "drop type public.mood; create table public.keep (id int)" >/dev/null
tcp "$PW1" app app "select pg_sleep(30)" >/dev/null 2>&1 &
HELD=$!
sleep 1
$F extension app on postgis >/dev/null
n "a session stayed open through a fixed-schema install" wait $HELD
t "a fixed-schema listed extension installs beside the owner's tables" [ "$(tcp "$PW1" app app "select public.postgis_marker()")" = 1 ]
t "the install restored the connection limit" [ "$(q -c "select datconnlimit from pg_database where datname='app'")" = 7 ]
q -c "alter database app connection limit -1"
$F extension app off postgis >/dev/null
tcp "$PW1" app app "drop table public.keep" >/dev/null
rm "$X/postgis.control"
q -d app -c "create extension vector" >/dev/null
rm "$X/vector.control"
refuse "off an extension whose files are gone" "cannot be switched off here" $F extension app off vector
q -d app -c "drop extension vector" >/dev/null

echo "--- 2b extension off"
tcp "$PW1" app app "create table words (w text); create index words_trgm on words using gin (w gin_trgm_ops)" >/dev/null
refuse "off while in use" "is still in use in app" $F extension app off pg_trgm
tcp "$PW1" app app "drop index words_trgm" >/dev/null
out=$($F extension app off pg_trgm)
t "off message" grep -q 'extension pg_trgm is off in app' <<<"$out"
t "off removed it" [ "$(q -d app -c "select count(*) from pg_extension where extname='pg_trgm'")" = 0 ]
out=$($F extension app off pg_trgm)
t "off twice is a no-op" grep -q 'already off' <<<"$out"
refuse "off plpgsql" "cannot be switched off here" $F extension app off plpgsql
$F extension app off pg_stat_statements >/dev/null
q -d app -c "create schema monitor" -c "create extension pg_stat_statements schema monitor" -c "create extension file_fdw"
refuse "off an extension in the monitor schema" "cannot be switched off here" $F extension app off pg_stat_statements
refuse "off an untrusted extension an administrator added" "cannot be switched off here" $F extension app off file_fdw
t "list shows the administrator's extension locked" [ "$(js "$($F extension app)" "@> '[{\"name\":\"file_fdw\",\"locked\":true}]'")" = t ]

echo "--- 2c a database owner cannot hide or fake extensions"
tcp "$PW1" app app "create schema evil; create view evil.pg_extension as select 'faked'::name as extname, 0::oid as extnamespace, '9'::text as extversion; alter database app set search_path = evil, public" >/dev/null
t "list ignores the owner's search_path" [ "$(js "$($F extension app)" "@> '[{\"name\":\"faked\"}]'")" = f ]
t "on still works as the owner" $F extension app on citext
q -c "alter database app reset search_path"

echo "--- 3 rotate"
refuse "rotate without a name" "usage: solopg rotate" $F rotate
refuse "rotate an unregistered database" "other was not created by Solopg" $F rotate other --yes
refuse "rotate a protected database" "is protected" $F rotate solopg --yes
refuse "rotate with an unknown option" "unknown option" $F rotate app --now
refuse "rotate without a terminal" "no terminal to confirm on" notty $F rotate app
t "refused rotate kept the password" tcp "$PW1" app app
out=$( (sleep 1; echo nope) | script -qec "$F rotate app" /dev/null || true )
t "rotate with the wrong name typed" grep -q 'not confirmed: nothing changed' <<<"$out"
t "unconfirmed rotate kept the password" tcp "$PW1" app app
$F branch app dev --yes >/dev/null
out=$($F rotate app --yes)
PW2=$(pw "$(head -1 <<<"$out")")
t "rotate printed both URLs" [ "$(grep -c -E '^(DATABASE_URL|DIRECT_URL)=postgres://app:' <<<"$out")" = 2 ]
t "the password changed" [ "$PW1" != "$PW2" ]
n "the old password still works" tcp "$PW1" app app
t "the new password works" tcp "$PW2" app app
t "url shows the new password" [ "$($F url app | head -1)" = "$(head -1 <<<"$out")" ]
BPW=$(pw "$($F rotate app_dev --yes | head -1)")
t "the branch has its new password" tcp "$BPW" app_dev app_dev
t "rotate kept the branch's parent" [ "$(q -d solopg -c "select parent from registry where name='app_dev'")" = app ]
t "rotating the branch left the parent alone" tcp "$PW2" app app
(sleep 1; echo app) | script -qec "$F rotate app" /dev/null >/dev/null
PW3=$(pw "$($F url app | head -1)")
tcp "$PW3" app app "select pg_sleep(30)" >/dev/null 2>&1 &
HELD=$!
sleep 1
PW4=$(pw "$($F rotate app --yes | head -1)")
n "a session opened with the old password survived" wait $HELD
q -c "alter role app createrole"
refuse "rotate a privileged user" "is a privileged role" $F rotate app --yes
t "refused rotate kept the password" tcp "$PW4" app app
q -c "alter role app nocreaterole"
q -c "grant pg_read_server_files to app"
refuse "rotate a user that can read server files" "is a privileged role" $F rotate app --yes
q -c "revoke pg_read_server_files from app" -c "create role progs" -c "grant pg_execute_server_program to progs" -c "create role team" -c "grant progs to team" -c "grant team to app"
refuse "rotate a user that can run programs through a group" "is a privileged role" $F rotate app --yes
q -c "revoke team from app" -c "create role boss superuser" -c "grant boss to app"
refuse "rotate a member of a superuser" "is a privileged role" $F rotate app --yes
q -c "revoke boss from app" -c "grant pg_read_all_data to app"
refuse "rotate a user that can read every database" "is a privileged role" $F rotate app --yes
q -c "revoke pg_read_all_data from app" -c "create role maker createrole" -c "grant maker to app"
refuse "rotate a member of a role that can create roles" "is a privileged role" $F rotate app --yes
q -c "revoke maker from app"
t "refused rotates kept the password" tcp "$PW4" app app
cat > /usr/local/bin/openssl <<'P'
#!/bin/bash
[ "$1" = enc ] && [ -e /tmp/enc_fails ] && exit 1
exec /usr/bin/openssl "$@"
P
chmod +x /usr/local/bin/openssl
touch /tmp/enc_fails
tcp "$PW4" app app "select pg_sleep(30)" >/dev/null 2>&1 &
HELD=$!
sleep 1
out=$($F rotate app --yes 2>&1) && { echo "FAIL: rotate with a failing store exited 0"; exit 1; }
n "a session survived a rotate whose store failed" wait $HELD
t "failed store message" grep -q "could not be stored: run 'solopg rotate app' again" <<<"$out"
n "failed store printed the URLs" grep -q 'postgres://' <<<"$out"
rm /tmp/enc_fails
t "failed store left the old stored password" [ "$(pw "$($F url app | head -1)")" = "$PW4" ]
n "failed store kept the old password working" tcp "$PW4" app app
PW5=$(pw "$($F rotate app --yes | head -1)")
t "rotate again repairs it" tcp "$PW5" app app
for p in "$PW2" "$PW3" "$PW4" "$PW5" "$BPW" "$(pw "$($F url app | head -1)")"; do n "a rotated password is in the log" grep -qF "$p" $LOG; done
t "log was written" grep -q 'create role dbuser_monitor' $LOG
echo ALL PASSED
