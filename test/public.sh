set -e
[ -f /.dockerenv ] || { echo "refusing to run outside a container: this test overwrites system files"; exit 1; }
mkdir -p /usr/pgsql/bin /etc/pgbouncer /pg/data /root/tls
printf '#!/bin/bash\nshift 2; exec "$@"\n' > /usr/bin/sudo; chmod +x /usr/bin/sudo
printf '#!/bin/bash\ncase "$*" in *shop*) echo shop;; *datname=?solopg?*|*to_regclass*) echo 1;; esac\n' > /usr/pgsql/bin/psql; chmod +x /usr/pgsql/bin/psql
touch /etc/solopg.key
cat > /usr/local/bin/systemctl <<'P'
#!/bin/bash
[ "$1 $2" = "reload pgbouncer" ] && [ -x /etc/solopg-tls/apply-pgbouncer-tls ] && /etc/solopg-tls/apply-pgbouncer-tls
exit 0
P
cat > /usr/local/bin/openssl <<'P'
#!/bin/bash
if [ "$1" = s_client ]; then cat "$(sed -n 's/^client_tls_cert_file = //p' /etc/pgbouncer/pgbouncer.ini)" 2>/dev/null; exit 0; fi
exec /usr/bin/openssl "$@"
P
cat > /usr/local/bin/firewall-cmd <<'P'
#!/bin/bash
[ "$*" = "--zone=public --list-ports" ] || exit 2
sed 's/,/\/tcp /g; s/$/\/tcp/' /etc/fw.ports
P
chmod +x /usr/local/bin/systemctl /usr/local/bin/openssl /usr/local/bin/firewall-cmd
mkdir -p /root/pigsty; cd /root/pigsty
cat > pgsql.yml <<'P'
#!/bin/bash
if [ -f .fail_once ]; then rm .fail_once; echo boom; exit 1; fi
case "$*" in *pgbouncer_config*) {
{ echo "[pgbouncer]"; echo "listen_port = 6432"
  grep -q 'pgbouncer_auth_query: true' pigsty.yml && echo "auth_query = select"
  if grep -qE 'pgbouncer_sslmode: (prefer|require)' pigsty.yml; then echo "client_tls_sslmode = prefer"; echo "client_tls_cert_file = /pg/cert/server.crt"; echo "client_tls_key_file = /pg/cert/server.key"; fi
  echo "[users]"; echo "shop = pool_mode=session"
} > /etc/pgbouncer/pgbouncer.ini
echo "meta = host=/var/run/postgresql port=5432 dbname=meta" > /etc/pgbouncer/database.txt
};; esac
awk '/pgb_hba_rules:/{k="pgb"} /^ *pg_hba_rules:/{k="pg"} /addr: world/{print k, $0}' pigsty.yml > .rules
for k in pgb pg; do
  grep "^$k " .rules | sed -E 's/.*user: ([a-z_]+) ,db: ([a-z_]+) .*/hostssl \2 \1 0.0.0.0\/0 scram-sha-256/' > "/tmp/$k.hba"
done
cp /tmp/pgb.hba /etc/pgbouncer/pgb_hba.conf; cp /tmp/pg.hba /pg/data/pg_hba.conf
P
cat > node.yml <<'P'
#!/bin/bash
if [ -f .fail_once ]; then rm .fail_once; echo boom; exit 1; fi
sed -nE 's/^ *node_firewall_public_port: *\[([0-9, ]*)\].*/\1/p' pigsty.yml | tr -d ' ' > /etc/fw.ports
P
chmod +x pgsql.yml node.yml
echo "meta = host=/var/run/postgresql port=5432 dbname=meta" > /etc/pgbouncer/database.txt
fresh() { cp /src/test/fixtures/pigsty.yml pigsty.yml; rm -f pigsty.yml.solopg.bak; }
fresh
printf 'PIGSTY_HOME=/root/pigsty\nCLUSTER=pg-meta\nPRIVATE_HOST=10.0.0.2\nPUBLIC_HOST=\nPG_PORT=5432\nPOOLER_PORT=6432\nAPI_PORT=4400\nWEB_PORT=4401\n' > /etc/solopg.conf
PP=/src/bin/solopg
KEYS='^( *)(pgb_hba_rules|pg_hba_rules): *(\[ *\])? *(#.*)?$'
D=db.example.test
O=/usr/bin/openssl
$O req -x509 -newkey rsa:2048 -nodes -keyout /root/tls/good.key -out /root/tls/good.crt -subj "/CN=$D" -addext "subjectAltName=DNS:$D" -days 2 2>/dev/null
$O req -x509 -newkey rsa:2048 -nodes -keyout /root/tls/other.key -out /root/tls/other.crt -subj "/CN=other.example.test" -addext "subjectAltName=DNS:other.example.test" -days 2 2>/dev/null
feed() { printf '%s\n%s\n' "$1" "$2" | script -qec "$PP setup-public" /dev/null; }

echo "--- 1 config set rejects bad ports"
cp /etc/solopg.conf /root/conf.before
for v in abc 0 70000 '' 5.4; do
  if $PP config set PG_PORT "$v"; then echo "FAIL: PG_PORT '$v' accepted"; exit 1; fi
done
if $PP config set WEB_PORT abc; then echo "FAIL: WEB_PORT abc accepted"; exit 1; fi
cmp /etc/solopg.conf /root/conf.before || { echo "FAIL: rejected port changed the config"; exit 1; }
$PP config set PG_PORT 05432 >/dev/null
grep -qx 'PG_PORT=5432' /etc/solopg.conf || { echo "FAIL: port not stored without leading zeros"; exit 1; }
echo "--- 2 setup-pooler with a failing playbook restores pigsty.yml"
cp pigsty.yml /root/pigsty.before
touch .fail_once
if $PP setup-pooler; then echo "FAIL: setup-pooler succeeded with a failing playbook"; exit 1; fi
cmp pigsty.yml /root/pigsty.before || { echo "FAIL: pigsty.yml not restored"; exit 1; }
echo "--- 3 setup-pooler on the stock file"
chown postgres:postgres /etc/pgbouncer/database.txt; chmod 640 /etc/pgbouncer/database.txt
$PP setup-pooler
grep -qx ' *pgb_hba_rules: \[\]' pigsty.yml || { echo "FAIL: pgb_hba_rules is not an empty list"; exit 1; }
[ "$(stat -c '%a %U' /etc/pgbouncer/database.txt)" = "640 postgres" ] || { echo "FAIL: database.txt mode or owner changed"; exit 1; }
if compgen -G '/etc/pgbouncer/*.??????' >/dev/null; then echo "FAIL: stray temp files in /etc/pgbouncer"; exit 1; fi
grep -qE '^ *pgbouncer_auth_query: true' pigsty.yml || { echo "FAIL: auth_query not enabled"; exit 1; }
[ "$(grep -cE "$KEYS" pigsty.yml)" = 2 ] || { echo "FAIL: expose's two-lists check would fail"; exit 1; }
grep -q '^\*' /etc/pgbouncer/database.txt || { echo "FAIL: no wildcard line"; exit 1; }
echo "--- 4 expose now works on the prepared file"
$PP config set PUBLIC_HOST $D >/dev/null
$PP expose shop_dev
[ "$(cat /etc/pgbouncer/pgb_hba.conf /pg/data/pg_hba.conf | grep -cE "^hostssl +shop_dev +shop +")" = 2 ] || { echo "FAIL: no live rules"; exit 1; }
$PP unexpose shop_dev
grep -qx ' *pgb_hba_rules: \[\]' pigsty.yml || { echo "FAIL: last rule removed but the list is not []"; exit 1; }
echo "--- 5 setup-pooler again changes nothing"
cp pigsty.yml /root/pigsty.before; cp /etc/pgbouncer/database.txt /root/db.before; cp /etc/pgbouncer/pgbouncer.ini /root/ini.before
out=$($PP setup-pooler); echo "$out"
[ "$out" = "pooler already set up: nothing changed" ] || { echo "FAIL: second run did not say nothing changed"; exit 1; }
for f in "pigsty.yml /root/pigsty.before" "/etc/pgbouncer/database.txt /root/db.before" "/etc/pgbouncer/pgbouncer.ini /root/ini.before"; do
  # shellcheck disable=SC2086
  cmp $f || { echo "FAIL: second run changed files"; exit 1; }
done
echo "--- 5b setup-pooler refuses a symlinked database.txt"
cp /etc/pgbouncer/database.txt /root/db.real; sed -i '/^\*/d' /root/db.real
rm /etc/pgbouncer/database.txt; ln -s /root/db.real /etc/pgbouncer/database.txt
if out=$($PP setup-pooler 2>&1); then echo "FAIL: symlinked database.txt accepted"; exit 1; fi
grep -q 'is a symlink' <<<"$out" || { echo "FAIL: wrong message: $out"; exit 1; }
rm /etc/pgbouncer/database.txt; cp /root/db.before /etc/pgbouncer/database.txt
echo "--- 6 setup-public refuses without a public host"
fresh; sed -i 's/\[22, 80, 443, 5432\]/[22, 80, 443, 8443]/' pigsty.yml
$PP setup-pooler >/dev/null
$PP config set PUBLIC_HOST '' >/dev/null
if out=$($PP setup-public 2>&1); then echo "FAIL: setup-public ran without PUBLIC_HOST"; exit 1; fi
grep -q 'no public hostname configured' <<<"$out" || { echo "FAIL: wrong message: $out"; exit 1; }
$PP config set PUBLIC_HOST $D >/dev/null
cp pigsty.yml /root/pigsty.before
echo "--- 7 setup-public refuses a key that does not match"
if out=$(feed /root/tls/good.crt /root/tls/other.key 2>&1); then echo "FAIL: mismatched key accepted"; exit 1; fi
grep -q 'does not match the certificate' <<<"$out" || { echo "FAIL: wrong message: $out"; exit 1; }
echo "--- 8 setup-public refuses a certificate for another name"
if out=$(feed /root/tls/other.crt /root/tls/other.key 2>&1); then echo "FAIL: certificate for another name accepted"; exit 1; fi
grep -q "does not cover $D" <<<"$out" || { echo "FAIL: wrong message: $out"; exit 1; }
[ ! -e /etc/solopg-tls/server.key ] || { echo "FAIL: key copied after refusal"; exit 1; }
cmp pigsty.yml /root/pigsty.before || { echo "FAIL: refusals changed pigsty.yml"; exit 1; }
echo "--- 9 failing playbook restores pigsty.yml"
touch .fail_once
if feed /root/tls/good.crt /root/tls/good.key >/dev/null 2>&1; then echo "FAIL: setup-public succeeded with a failing playbook"; exit 1; fi
cmp pigsty.yml /root/pigsty.before || { echo "FAIL: pigsty.yml not restored"; exit 1; }
echo "--- 10 setup-public"
out=$(feed /root/tls/good.crt /root/tls/good.key); echo "$out"
grep -q 'PRIVATE KEY' <<<"$out" && { echo "FAIL: key printed"; exit 1; }
KB=$(sed -n 2p /root/tls/good.key)
grep -qF "$KB" <<<"$out" && { echo "FAIL: key material printed"; exit 1; }
grep -q 're-run' <<<"$out" || { echo "FAIL: no renewal line"; exit 1; }
[ "$(stat -c '%a %U' /etc/solopg-tls/server.key)" = "600 postgres" ] || { echo "FAIL: key mode or owner"; exit 1; }
cmp /root/tls/good.key /etc/solopg-tls/server.key || { echo "FAIL: key not copied"; exit 1; }
[ "$(cat /etc/fw.ports)" = "22,80,443,8443,6432" ] || { echo "FAIL: ports are $(cat /etc/fw.ports)"; exit 1; }
grep -q 'direct connection strings will not work' <<<"$out" || { echo "FAIL: no direct port warning"; exit 1; }
grep -q 'pg_default_hba_rules' <<<"$out" || { echo "FAIL: warning does not mention pg_default_hba_rules"; exit 1; }
grep -q 'client_tls_cert_file = /etc/solopg-tls/server.crt' /etc/pgbouncer/pgbouncer.ini || { echo "FAIL: pgbouncer not using the certificate"; exit 1; }
[ "$(grep -c '^client_tls_cert_file' /etc/pgbouncer/pgbouncer.ini)" = 1 ] || { echo "FAIL: certificate line duplicated"; exit 1; }
[ "$(grep -n '^client_tls_cert_file' /etc/pgbouncer/pgbouncer.ini | cut -d: -f1)" -lt "$(grep -n '^\[users\]' /etc/pgbouncer/pgbouncer.ini | cut -d: -f1)" ] || { echo "FAIL: certificate line is not in the [pgbouncer] section"; exit 1; }
grep -q '^\*' /etc/pgbouncer/database.txt || { echo "FAIL: wildcard line not restored after the pgbouncer playbook"; exit 1; }
grep -q 'pgbouncer_sslmode: prefer' pigsty.yml || { echo "FAIL: sslmode not set"; exit 1; }
echo "--- 11 setup-public again changes nothing"
cp pigsty.yml /root/pigsty.before
out=$(feed /root/tls/good.crt /root/tls/good.key); echo "$out"
grep -q 'already set up: nothing changed' <<<"$out" || { echo "FAIL: second run changed something"; exit 1; }
cmp pigsty.yml /root/pigsty.before || { echo "FAIL: second run edited pigsty.yml"; exit 1; }
echo "--- 12 firewall not managed by pigsty"
sed -i '/^    node_tune:/i\    node_firewall_mode: off' pigsty.yml
cp pigsty.yml /root/pigsty.before
out=$(feed /root/tls/good.crt /root/tls/good.key); echo "$out"
grep -q 'firewall is not managed by Pigsty' <<<"$out" || { echo "FAIL: no unmanaged message"; exit 1; }
cmp pigsty.yml /root/pigsty.before || { echo "FAIL: unmanaged firewall edited pigsty.yml"; exit 1; }
echo "--- 13 the pooler port comes from pgbouncer, and an open PostgreSQL port is left alone"
fresh; $PP setup-pooler >/dev/null
$PP config set POOLER_PORT 7000 >/dev/null
out=$(feed /root/tls/good.crt /root/tls/good.key); echo "$out"
grep -q 'pgbouncer listens on 6432' <<<"$out" || { echo "FAIL: no mismatch message"; exit 1; }
[ "$(cat /etc/fw.ports)" = "22,80,443,5432,6432" ] || { echo "FAIL: ports are $(cat /etc/fw.ports)"; exit 1; }
grep -q 'will not work' <<<"$out" && { echo "FAIL: warned although the PostgreSQL port is open"; exit 1; }
$PP config set POOLER_PORT 6432 >/dev/null
echo ALL PASSED
