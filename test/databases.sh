set -e
[ -f /.dockerenv ] || { echo "refusing to run outside a container: this test overwrites system files"; exit 1; }
cd /tmp
PGBIN=/usr/lib/postgresql/18/bin
D=/var/lib/postgresql/t
LOG=/var/lib/postgresql/t.log
mkdir -p /usr/pgsql /etc/pgbouncer /root/pigsty
ln -sfn $PGBIN /usr/pgsql/bin
printf '#!/bin/bash\nshift 2; exec gosu postgres "$@"\n' > /usr/bin/sudo; chmod +x /usr/bin/sudo
mkdir -p $D; chown postgres $D
gosu postgres $PGBIN/initdb -D $D -A trust --auth-host=scram-sha-256 >/dev/null
gosu postgres $PGBIN/pg_ctl -D $D -l $LOG -w -o "-c log_statement=all -c log_min_duration_statement=0 -c listen_addresses=127.0.0.1" start >/dev/null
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

echo "--- 0 url on a fresh server creates nothing"
refuse "url on fresh state" "no stored password for nothing" $F url nothing
t "url created the key" [ ! -e /etc/solopg.key ]
t "url created the solopg database" [ "$(q -c "select count(*) from pg_database where datname='solopg'")" = 0 ]
t "list on a fresh server prints nothing" [ -z "$($F list)" ]
t "list created the solopg database" [ "$(q -c "select count(*) from pg_database where datname='solopg'")" = 0 ]
refuse "drop on a fresh server" "something was not created by Solopg: nothing done" $F drop something --yes
t "drop created the key" [ ! -e /etc/solopg.key ]
t "drop created the solopg database" [ "$(q -c "select count(*) from pg_database where datname='solopg'")" = 0 ]
refuse "branch on a fresh server" "was not created by Solopg" $F branch nothing x
t "branch created the key" [ ! -e /etc/solopg.key ]
t "branch created the solopg database" [ "$(q -c "select count(*) from pg_database where datname='solopg'")" = 0 ]
echo "--- 1 create"
q -c "create role dbuser_monitor login"
out=$($F create app); echo "$out"
t "key notice missing" grep -q '/etc/solopg.key' <<<"$out"
t "key mode is not 600" [ "$(stat -c %a /etc/solopg.key)" = 600 ]
t "key not owned by root" [ "$(stat -c %U /etc/solopg.key)" = root ]
DB_URL=$(grep '^DATABASE_URL=' <<<"$out")
t "DATABASE_URL uses the pooler port" grep -q '@10.0.0.2:6432/app$' <<<"$DB_URL"
t "DIRECT_URL uses the postgres port" grep -q '^DIRECT_URL=.*@10.0.0.2:5432/app$' <<<"$out"
APW=$(pw "$DB_URL")
t "role app missing" [ "$(q -c "select count(*) from pg_roles where rolname='app'")" = 1 ]
t "database app not owned by app" [ "$(q -c "select pg_get_userbyid(datdba) from pg_database where datname='app'")" = app ]
t "registry row missing" [ "$(q -d solopg -c "select count(*) from registry where name='app' and parent is null")" = 1 ]
STORED=$(q -d solopg -c "select password_enc from registry where name='app'")
t "nothing stored" [ -n "$STORED" ]
n "stored password is plaintext" grep -qF "$APW" <<<"$STORED"
t "dbuser_monitor lacks connect on app" [ "$(q -c "select has_database_privilege('dbuser_monitor','app','CONNECT')")" = t ]
t "public can connect to app" [ "$(q -c "select has_database_privilege('public','app','CONNECT')")" = f ]
t "solopg database is open to public" [ "$(q -c "select has_database_privilege('public','solopg','CONNECT')")" = f ]
t "password does not authenticate" tcp "$APW" app app >/dev/null
n "wrong password authenticates" tcp wrong app app
echo "--- 2 url"
t "url differs from the printed URLs" [ "$($F url app)" = "$(grep -v '^created' <<<"$out")" ]
t "url prints more than two lines" [ "$($F url app 2>&1 | wc -l)" = 2 ]
refuse "url of an unregistered database" "no stored password for nope" $F url nope
refuse "url with an invalid name" "lowercase letters" $F url Bad
echo "--- 3 refusals"
refuse "create twice" "already exists" $F create app
q -c "create role loose_role login"
refuse "create with existing role" "not in the Solopg registry" $F create loose_role
refuse "create with uppercase" "lowercase letters" $F create Bad
refuse "create with injection" "lowercase letters" $F create 'a;b'
t "nothing created for invalid names" [ "$(q -c "select count(*) from pg_database where datname in ('Bad','a;b')")" = 0 ]
refuse "drop with an invalid name" "lowercase letters" $F drop Bad --yes
refuse "branch with an invalid name" "lowercase letters" $F branch app 'B;x'
refuse "branch of an invalid source" "lowercase letters" $F branch Bad x
for p in postgres solopg template0 template1 meta; do
  refuse "drop $p" "is protected" $F drop $p --yes
  refuse "branch of $p" "is protected" $F branch $p x
done
echo "--- 4 branch"
tcp "$APW" app app "create table t (i int); insert into t select generate_series(1,5)"
bout=$($F branch app dev); echo "$bout"
BPW=$(pw "$(grep '^DATABASE_URL=' <<<"$bout")")
t "branch prints its own URL" grep -q '/app_dev$' <<<"$bout"
n "old message still printed" grep -q "same user and password" <<<"$bout"
t "branch rows" [ "$(tcp "$BPW" app_dev app_dev "select count(*) from t")" = 5 ]
t "branch owner" [ "$(q -c "select pg_get_userbyid(datdba) from pg_database where datname='app_dev'")" = app_dev ]
t "table owner" [ "$(q -d app_dev -c "select tableowner from pg_tables where tablename='t'")" = app_dev ]
t "branch password equals parent" [ "$BPW" != "$APW" ]
t "branch registry parent" [ "$(q -d solopg -c "select parent from registry where name='app_dev'")" = app ]
t "parent owner can connect to branch" [ "$(q -c "select has_database_privilege('app','app_dev','CONNECT')")" = f ]
n "parent owner connects over tcp" tcp "$APW" app app_dev
t "branch url" [ "$($F url app_dev | head -1)" = "DATABASE_URL=postgres://app_dev:$BPW@10.0.0.2:6432/app_dev" ]
echo "--- 4b list"
row() { $F list | awk -F'\t' -v n="$1" '$1 == n { print $2, $4, $5, $6 }'; }
t "list row of a created database" [ "$(row app)" = "app private - yes" ]
t "list row of a branch" [ "$(row app_dev)" = "app_dev private app yes" ]
t "list size has no space" grep -qE '^[0-9.]+(bytes|kB|MB|GB)$' <<<"$($F list | awk -F'\t' '$1 == "app" { print $3 }')"
t "list has seven fields per row" [ "$($F list | awk -F'\t' 'NF != 7' | wc -l)" = 0 ]
t "list gives the creation time of a created database" grep -qE '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:]{8}Z$' <<<"$($F list | awk -F'\t' '$1 == "app" { print $7 }')"
t "list hides postgres" [ -z "$(row postgres)" ]
echo "--- 5 refresh"
tcp "$APW" app app "insert into t values (6)"
n "refresh without --yes and without a terminal" notty $F branch app dev --refresh
msg=$(notty $F branch app dev --refresh 2>&1 || true); t "refusal mentions --yes" grep -q -- '--yes' <<<"$msg"
t "branch gone after refused refresh" [ "$(tcp "$BPW" app_dev app_dev "select count(*) from t")" = 5 ]
n "branch without --refresh over an existing branch" $F branch app dev --yes
$F branch app dev --refresh --yes
t "refresh did not re-copy" [ "$(tcp "$BPW" app_dev app_dev "select count(*) from t")" = 6 ]
t "refresh changed the password" [ "$($F url app_dev | head -1)" = "DATABASE_URL=postgres://app_dev:$BPW@10.0.0.2:6432/app_dev" ]
echo "--- 6 branch that predates roles"
q -c "create database app_old owner app"
$F branch app old --refresh --yes >/dev/null
t "old branch role" [ "$(q -c "select pg_get_userbyid(datdba) from pg_database where datname='app_old'")" = app_old ]
t "old branch registry" [ "$(q -d solopg -c "select parent from registry where name='app_old'")" = app ]
echo "--- 7 drop"
out=$(notty $F drop app --yes 2>&1 || true); echo "$out"
t "branches not listed" grep -q app_dev <<<"$out"
n "drop without --yes" notty $F drop app_dev
t "app_dev dropped without --yes" [ "$(q -c "select count(*) from pg_database where datname='app_dev'")" = 1 ]
refuse "drop missing" "was not created by Solopg" $F drop nope --yes
refuse "drop of a parent with branches" "has branches" $F drop app --yes
$F drop app_dev --yes
t "branch database left" [ "$(q -c "select count(*) from pg_database where datname='app_dev'")" = 0 ]
t "branch role left" [ "$(q -c "select count(*) from pg_roles where rolname='app_dev'")" = 0 ]
t "branch registry row left" [ "$(q -d solopg -c "select count(*) from registry where name='app_dev'")" = 0 ]
$F drop app_old --yes >/dev/null
$F drop app --yes >/dev/null
t "parent left" [ "$(q -c "select count(*) from pg_database where datname='app'")" = 0 ]
echo "--- 8 unregistered database"
q -c "create role loose login"; q -c "create database loose owner loose"
refuse "drop of an unregistered database" "was not created by Solopg" $F drop loose --yes
t "loose database left" [ "$(q -c "select count(*) from pg_database where datname='loose'")" = 1 ]
t "loose role dropped" [ "$(q -c "select count(*) from pg_roles where rolname='loose'")" = 1 ]
t "list row of an unregistered database" [ "$(row loose)" = "loose private - no" ]
q -c "drop database loose"; q -c "drop role loose"
echo "--- 8b a database owner cannot run code as superuser through branch"
$F create evil >/dev/null
q -c "alter database evil set search_path = public, pg_catalog"
q -d evil -c "create function public.f() returns name language plpgsql as \$\$ begin if current_setting('is_superuser') = 'on' then create table public.pwned(); end if; return 'x'; end \$\$"
q -d evil -c "create view public.pg_extension as select public.f() as extname" -c "create view public.pg_tables as select 'public'::name as schemaname, public.f() as tablename"
$F branch evil b >/dev/null
t "owner-planted function ran as superuser" [ -z "$(q -d evil -c "select to_regclass('public.pwned')")" ]
$F drop evil_b --yes >/dev/null; $F drop evil --yes >/dev/null
refuse "import onto a protected name" "protected" $F import postgres --refresh --yes
refuse "expose of a protected database" "protected" $F expose meta
echo "--- 9 a database that is not a branch is not refreshed"
q -c "grant connect on database solopg to public"
$F create a >/dev/null
t "solopg database was left open to public" [ "$(q -c "select has_database_privilege('public','solopg','CONNECT')")" = f ]
$F branch a lost >/dev/null; q -c "drop database a_lost"
refuse "create over a lost branch" "registered as a branch of a" $F create a_lost
$F branch a lost >/dev/null; $F drop a_lost --yes >/dev/null
q -c "create role stranger" -c "create database a_c owner stranger"
refuse "refresh of someone else's database" "not a branch of a" $F branch a c --refresh --yes
t "someone else's database was dropped" [ "$(q -c "select pg_get_userbyid(datdba) from pg_database where datname='a_c'")" = stranger ]
q -c "drop database a_c"
ABPW=$(pw "$($F create a_b | grep '^DATABASE_URL=')")
tcp "$ABPW" a_b a_b "create table keep (i int); insert into keep values (1)"
refuse "refresh of a non-branch" "not a branch of a" $F branch a b --refresh --yes
t "a_b data touched" [ "$(tcp "$ABPW" a_b a_b "select count(*) from keep")" = 1 ]
$F drop a_b --yes >/dev/null; $F drop a --yes >/dev/null
echo "--- 10 a hostile owner name"
q -c 'create role "x/e touch /tmp/pwned #" login'
q -c 'create database hostile owner "x/e touch /tmp/pwned #"'
refuse "unexpose with a hostile owner" "not a name Solopg can manage" $F unexpose hostile
refuse "expose with a hostile owner" "not a name Solopg can manage" $F expose hostile
refuse "drop with a hostile owner" "was not created by Solopg" $F drop hostile --yes
t "pwned was created" [ ! -e /tmp/pwned ]
t "pigsty.yml changed" cmp /root/pigsty/pigsty.yml /src/test/fixtures/pigsty.yml
t "hostile database is gone" [ "$(q -c "select count(*) from pg_database where datname='hostile'")" = 1 ]
q -c $'create database "ho\tst\nx"'
t "hostile database name stays one row" [ "$($F list | awk -F'\t' 'NF != 7' | wc -l)" = 0 ]
t "hostile database name adds one row" [ "$($F list | awk -F'\t' '$1 == "ho?st?x"' | wc -l | tr -d ' ')" = 1 ]
t "hostile database is private" [ "$($F list | awk -F'\t' '$1 == "ho?st?x" { print $4, $5, $6 }')" = "private - no" ]
echo "--- 11 half-finished create and branch"
$F create x >/dev/null
q -c "drop database x with (force)"
out=$($F drop x --yes); echo "$out"
t "orphan role left" [ "$(q -c "select count(*) from pg_roles where rolname='x'")" = 0 ]
t "orphan registry row left" [ "$(q -d solopg -c "select count(*) from registry where name='x'")" = 0 ]
t "orphan cleanup message" grep -q 'already gone' <<<"$out"
ZURL=$($F create z | grep '^DATABASE_URL=')
q -c "drop database z with (force)"
t "create after a lost database" [ "$($F create z | grep '^DATABASE_URL=')" = "$ZURL" ]
t "url after re-create" [ "$($F url z | head -1)" = "$ZURL" ]
t "z owner" [ "$(q -c "select pg_get_userbyid(datdba) from pg_database where datname='z'")" = z ]
t "z monitor access" [ "$(q -c "select has_database_privilege('dbuser_monitor','z','CONNECT')")" = t ]
$F create b_src >/dev/null
tcp "$(pw "$($F url b_src | head -1)")" b_src b_src "create table t (i int); insert into t values (1)"
ZBURL=$($F branch b_src one | grep '^DATABASE_URL=')
q -c "drop database b_src_one with (force)"
t "branch after a lost database" [ "$($F branch b_src one | grep '^DATABASE_URL=')" = "$ZBURL" ]
t "branch rows after re-branch" [ "$(tcp "$(pw "$ZBURL")" b_src_one b_src_one "select count(*) from t")" = 1 ]
echo "--- 12 typed confirmation"
$F create ty >/dev/null
(sleep 1; echo nope) | script -qec "$F drop ty" /dev/null >/dev/null || true
t "wrong name did not keep the database" [ "$(q -c "select count(*) from pg_database where datname='ty'")" = 1 ]
(sleep 1; echo ty) | script -qec "$F drop ty" /dev/null >/dev/null
t "exact name did not drop" [ "$(q -c "select count(*) from pg_database where datname='ty'")" = 0 ]
echo "--- 13 lost or wrong key"
mv /etc/solopg.key /root/key.away
refuse "create without the key" "restore" $F create y
t "a new key appeared" [ ! -e /etc/solopg.key ]
t "y created without the key" [ "$(q -c "select count(*) from pg_roles where rolname='y'")" = 0 ]
mv /root/key.away /etc/solopg.key
t "url after restoring the key" [ "$($F url z | head -1)" = "$ZURL" ]
cp -p /etc/solopg.key /root/key.good
openssl rand -hex 32 > /etc/solopg.key
refuse "url with the wrong key" "could not be decrypted" $F url z
out=$($F url z 2>&1 || true); n "wrong key reported as no password" grep -q 'no stored password' <<<"$out"
cp -p /root/key.good /etc/solopg.key
echo "--- 13b adopt"
q -c "create role leg login password 'Leg-pass.1'" -c "create database leg owner leg"
refuse "branch of an unregistered database" "solopg adopt leg" $F branch leg x
t "branch database created" [ "$(q -c "select count(*) from pg_database where datname='leg_x'")" = 0 ]
t "branch role created" [ "$(q -c "select count(*) from pg_roles where rolname='leg_x'")" = 0 ]
q -c "create role other_o login" -c "create database mine owner other_o"
refuse "adopt of a database with another owner" "owned by other_o, not by a user called mine" $F adopt mine
refuse "adopt without a terminal" "no terminal to read the password on" notty $F adopt leg
refuse "adopt of a missing database" "does not exist" $F adopt nope_db
refuse "adopt of a protected database" "is protected" $F adopt postgres
q -c "create role boss login createrole" -c "create database boss owner boss"
refuse "adopt of a privileged user" "is a privileged role" $F adopt boss
out=$( (sleep 1; echo 'p@ss') | script -qec "$F adopt leg" /dev/null || true )
t "bad password message" grep -q 'cannot put in a connection URL' <<<"$out"
t "bad password was registered" [ "$(q -d solopg -c "select count(*) from registry where name='leg'")" = 0 ]
(sleep 1; echo 'Leg-pass.1') | script -qec "$F adopt leg" /dev/null >/dev/null
t "adopt registered nothing" [ "$(q -d solopg -c "select count(*) from registry where name='leg' and parent is null")" = 1 ]
t "adopted url" [ "$($F url leg | head -1)" = "DATABASE_URL=postgres://leg:Leg-pass.1@10.0.0.2:6432/leg" ]
t "adopt broke the old password" tcp Leg-pass.1 leg leg
t "adopt changed who can connect" [ "$(q -c "select has_database_privilege('public','leg','CONNECT')")" = t ]
BEFORE=$(q -d solopg -c "select password_enc from registry where name='leg'")
out=$(notty $F adopt leg)
t "adopt twice message" grep -q 'already registered' <<<"$out"
t "adopt twice changed the registry" [ "$(q -d solopg -c "select password_enc from registry where name='leg'")" = "$BEFORE" ]
tcp Leg-pass.1 leg leg "create table t (i int); insert into t values (1)"
$F branch leg x >/dev/null
t "branch of an adopted database" [ "$(tcp "$(pw "$($F url leg_x | head -1)")" leg_x leg_x "select count(*) from t")" = 1 ]
$F drop leg_x --yes >/dev/null; $F drop leg --yes >/dev/null
q -c "drop database mine" -c "drop role other_o"
echo "--- 14 secrets"
n "app password in the log" grep -qF "$APW" $LOG
n "branch password in the log" grep -qF "$BPW" $LOG
n "key in the log" grep -qF "$(cat /etc/solopg.key)" $LOG
n "z password in the log" grep -qF "$(pw "$ZURL")" $LOG
t "log was written" grep -q 'create role' $LOG
t "log has no duration lines" grep -q 'duration: ' $LOG
t "key mode" [ "$(stat -c %a /etc/solopg.key)" = 600 ]
echo ALL PASSED
