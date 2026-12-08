set -e
[ -f /.dockerenv ] || { echo "refusing to run outside a container: this test overwrites system files"; exit 1; }
cd /tmp
PGBIN=/usr/lib/postgresql/18/bin
D=/var/lib/postgresql/t
LOG=/var/lib/postgresql/t.log
CALLS=/root/calls
t() { local d=$1; shift; "$@" || { echo "FAIL: $d"; exit 1; }; }
n() { local d=$1; shift; if "$@" >/dev/null 2>&1; then echo "FAIL: $d"; exit 1; fi; }
q() { gosu postgres /usr/pgsql/bin/psql -XAtq -d postgres "$@"; }

mkdir -p /tmp/repo/apps /etc/sudoers.d /etc/systemd/system
cp -R /src/bin /src/deploy /src/install.sh /src/package.json /tmp/repo/
touch /tmp/repo/pnpm-lock.yaml /tmp/repo/pnpm-workspace.yaml /tmp/repo/turbo.json
mv /tmp/repo/bin/solopg /tmp/repo/bin/solopg.real
cat > /tmp/repo/bin/solopg <<'S'
#!/bin/bash
case "${1:-}" in
  setup-pooler|setup-public) echo "$1" >> /root/calls; exit 0 ;;
esac
exec "$(dirname "$(readlink -f "$0")")/solopg.real" "$@"
S
chmod +x /tmp/repo/bin/solopg
stub() { { echo '#!/bin/bash'; cat; } > "/usr/local/bin/$1"; chmod +x "/usr/local/bin/$1"; }
stub systemctl <<'S'
echo "systemctl $*" >> /root/calls
S
stub visudo <<'S'
[ ! -e /root/visudo_fail ]
S
stub node <<'S'
echo v24.0.0
S
stub corepack <<'S'
echo "corepack $*" >> /root/calls
S
stub pnpm <<'S'
echo "pnpm $*" >> /root/calls
case "$*" in
  *"@solopg/web build"*) [ ! -e /root/build_fail ] || exit 1; mkdir -p apps/web/.next/cache/x; touch apps/web/.next/cache/x/f ;;
  *migrate*) [ -n "${DATABASE_URL:-}" ] && echo ok > /root/migrate_env_ok ;;
esac
exit 0
S
stub curl <<'S'
echo "curl $*" >> /root/calls
S
printf '#!/bin/bash\nshift 2; exec gosu postgres "$@"\n' > /usr/bin/sudo; chmod +x /usr/bin/sudo

echo "--- 1 postgres without pigsty is refused and nothing changes"
if out=$(bash /tmp/repo/install.sh 2>&1); then echo "FAIL: install succeeded without Pigsty"; exit 1; fi
echo "$out"
t "no refusal message" grep -q 'Pigsty was not found' <<<"$out"
for p in /opt/solopg /opt/solopg-api /usr/local/bin/solopg /etc/solopg.conf /etc/solopg.key /etc/solopg-api.env; do
  t "$p was created" [ ! -e $p ]
done

echo "--- 1b an unfinished Pigsty install gets its own message"
mkdir -p /root/pigsty; touch /root/pigsty/pigsty.yml
if out=$(bash /tmp/repo/install.sh 2>&1); then echo "FAIL: install succeeded with an unfinished Pigsty"; exit 1; fi
t "no unfinished-install message" grep -q 'did not finish' <<<"$out"
t "no deploy.yml hint" grep -q 'deploy.yml' <<<"$out"
rm -rf /root/pigsty

echo "--- 2 pigsty present: first run, with a failing visudo"
mkdir -p /usr/pgsql /etc/pgbouncer /root/pigsty /pg/data
ln -sfn $PGBIN /usr/pgsql/bin
mkdir -p $D; chown postgres $D
gosu postgres $PGBIN/initdb -D $D -A trust --auth-host=scram-sha-256 >/dev/null
gosu postgres $PGBIN/pg_ctl -D $D -l $LOG -w -o "-c log_statement=all -c log_min_duration_statement=0 -c listen_addresses=127.0.0.1" start >/dev/null
q -c "create role dbuser_dba login; create role dbuser_monitor login"
cp /src/test/fixtures/pigsty.yml /root/pigsty/
cat > /root/pigsty/pgsql.yml <<'S'
#!/bin/bash
echo "pgsql.yml $*" >> /root/calls
grep -q 'user: solopg_api ,db: solopg ,addr: localhost' pigsty.yml && echo "host solopg solopg_api 127.0.0.1/32 scram-sha-256" > /pg/data/pg_hba.conf
exit 0
S
chmod +x /root/pigsty/pgsql.yml
touch /root/visudo_fail
if (sleep 1; printf '\n\n\n\n') | script -qec "bash /tmp/repo/install.sh" /dev/null > /root/run1.out; then echo "FAIL: install succeeded with a failing visudo"; exit 1; fi
t "sudoers installed although visudo failed" [ ! -e /etc/sudoers.d/solopg-api ]
t "stray sudoers file left" [ -z "$(ls -A /etc/sudoers.d)" ]
t "conf has no WEB_PORT" grep -q '^WEB_PORT=4401$' /etc/solopg.conf
t "setup-pooler not called" grep -qx setup-pooler $CALLS
n "setup-public called without a public host" grep -qx setup-public $CALLS

echo "--- 3 second run, visudo passes"
rm /root/visudo_fail
cp /etc/solopg.conf /root/conf.before
bash /tmp/repo/install.sh > /root/run2.out 2>&1 || { cat /root/run2.out; echo "FAIL: second run failed"; exit 1; }
t "conf was rewritten" cmp /etc/solopg.conf /root/conf.before
t "sudoers mode" [ "$(stat -c %a /etc/sudoers.d/solopg-api)" = 440 ]
t "sudoers owner" [ "$(stat -c %U:%G /etc/sudoers.d/solopg-api)" = root:root ]
t "sudoers content" cmp /etc/sudoers.d/solopg-api /src/deploy/solopg-api.sudoers
t "env mode" [ "$(stat -c %a /etc/solopg-api.env)" = 640 ]
t "env owner" [ "$(stat -c %U:%G /etc/solopg-api.env)" = root:solopg ]
for k in DATABASE_URL BETTER_AUTH_SECRET; do
  t "env lacks $k" [ "$(grep -c "^$k=" /etc/solopg-api.env)" = 1 ]
done
t "env has more than two lines" [ "$(wc -l < /etc/solopg-api.env)" = 2 ]
t "secret too short" [ "$(sed -n 's/^BETTER_AUTH_SECRET=//p' /etc/solopg-api.env | wc -c)" -gt 32 ]
t "database url" grep -qE '^DATABASE_URL=postgres://solopg_api:[0-9a-f]+@127.0.0.1:5432/solopg\?schema=api$' /etc/solopg-api.env
for u in solopg-api solopg-web; do
  t "$u unit missing" cmp /etc/systemd/system/$u.service /src/deploy/$u.service
  t "$u not enabled" grep -q "systemctl enable .*$u" $CALLS
done
t "pnpm migrate did not see DATABASE_URL" [ -e /root/migrate_env_ok ]
t "web cache dir" [ "$(stat -c %U /opt/solopg-api/apps/web/.next/cache)" = solopg ]
t "app dir writable by solopg" [ "$(stat -c %U /opt/solopg-api)" = root ]
t "solopg user has a shell" [ "$(getent passwd solopg | cut -d: -f7)" = /usr/sbin/nologin ]
t "role cannot connect to solopg" [ "$(q -c "select has_database_privilege('solopg_api','solopg','CONNECT')")" = t ]
t "role does not own schema api" [ "$(q -d solopg -c "select nspowner::regrole from pg_namespace where nspname='api'")" = solopg_api ]
t "role reads the registry" [ "$(q -d solopg -c "select has_table_privilege('solopg_api','public.registry','select')")" = f ]
t "role is in a role group" [ "$(q -c "select count(*) from pg_auth_members m join pg_roles r on r.oid=m.member where r.rolname='solopg_api'")" = 0 ]
t "cache not owned by solopg all the way down" [ -z "$(find /opt/solopg-api/apps/web/.next/cache ! -user solopg)" ]
t "cache contents missing" [ -f /opt/solopg-api/apps/web/.next/cache/x/f ]
t "api hba rule count" [ "$(grep -c 'user: solopg_api ,db: solopg ,addr: localhost ,auth: pwd' /root/pigsty/pigsty.yml)" = 1 ]
t "hba playbook run count" [ "$(grep -c '^pgsql.yml -l pg-meta -t pg_hba,pg_reload$' $CALLS)" = 1 ]
t "api hba rule not live" grep -qE '^host +solopg +solopg_api +' /pg/data/pg_hba.conf

echo "--- 4 third run keeps the env file and the password, and builds from a fresh tree"
cp /etc/solopg-api.env /root/env.before
touch /opt/solopg-api/stale /opt/solopg-api/apps/web/.next/cache/planted
bash /tmp/repo/install.sh > /root/run3.out 2>&1 || { cat /root/run3.out; echo "FAIL: third run failed"; exit 1; }
t "env file changed on re-run" cmp /etc/solopg-api.env /root/env.before
printf 'BETTER_AUTH_URL=http://localhost:4401\nWEB_ORIGIN=http://localhost:4401\n' >> /etc/solopg-api.env
bash /tmp/repo/install.sh > /root/run3b.out 2>&1 || { cat /root/run3b.out; echo "FAIL: run with legacy env lines failed"; exit 1; }
t "legacy env lines not removed" [ "$(grep -cE '^(BETTER_AUTH_URL|WEB_ORIGIN)=' /etc/solopg-api.env)" = 0 ]
t "env not preserved after removing legacy lines" cmp /etc/solopg-api.env /root/env.before
t "env mode after cleanup" [ "$(stat -c %a /etc/solopg-api.env)" = 640 ]
t "env owner after cleanup" [ "$(stat -c %U:%G /etc/solopg-api.env)" = root:solopg ]
t "deleted source file left behind" [ ! -e /opt/solopg-api/stale ]
t "file planted in the cache survived the rebuild" [ ! -e /opt/solopg-api/apps/web/.next/cache/planted ]
t "cache not owned by solopg after rebuild" [ -z "$(find /opt/solopg-api/apps/web/.next/cache ! -user solopg)" ]
t "swap dirs left behind" [ ! -e /opt/solopg-api.new ] && [ ! -e /opt/solopg-api.old ]
t "hba playbook re-run" [ "$(grep -c '^pgsql.yml ' $CALLS)" = 1 ]

echo "--- 4b a failing build keeps the previous tree"
touch /opt/solopg-api/keep /root/build_fail
if bash /tmp/repo/install.sh > /root/run4.out 2>&1; then echo "FAIL: install succeeded with a failing build"; exit 1; fi
rm /root/build_fail
t "build failure not reported" grep -q 'the build failed' /root/run4.out
t "previous tree not put back" [ -e /opt/solopg-api/keep ]
t "swap dirs left behind after failure" [ ! -e /opt/solopg-api.new ] && [ ! -e /opt/solopg-api.old ]

echo "--- 5 nothing secret is printed or logged"
PW=$(sed -n 's|^DATABASE_URL=postgres://solopg_api:\([^@]*\)@.*|\1|p' /etc/solopg-api.env)
SECRET=$(sed -n 's/^BETTER_AUTH_SECRET=//p' /etc/solopg-api.env)
for f in /root/run1.out /root/run2.out /root/run3.out /root/run4.out $LOG $CALLS; do
  n "password in $f" grep -qF "$PW" "$f"
  n "secret in $f" grep -qF "$SECRET" "$f"
done
echo ALL PASSED
