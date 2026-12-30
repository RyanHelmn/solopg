set -e
[ -f /.dockerenv ] || { echo "refusing to run outside a container: this test overwrites system files"; exit 1; }
mkdir -p /usr/pgsql/bin /etc/pgbouncer /pg/data
printf '#!/bin/bash\nshift 2; exec "$@"\n' > /usr/bin/sudo; chmod +x /usr/bin/sudo
printf '#!/bin/bash\ncase "$*" in *shop*) echo shop;; *datname=?other?*) echo other;; *datname=?solopg?*|*to_regclass*) echo 1;; esac\n' > /usr/pgsql/bin/psql; chmod +x /usr/pgsql/bin/psql
touch /etc/solopg.key
mkdir -p /root/pigsty; cp /src/test/fixtures/pigsty.yml /root/pigsty/; cd /root/pigsty
sed -i '/^    pg_version:/i\    pgb_hba_rules:' pigsty.yml
cat > pgsql.yml <<'P'
#!/bin/bash
if [ -f .fail_once ]; then rm .fail_once; echo boom; exit 1; fi
sed -n '/^    pgb_hba_rules:/,/^    [a-z]/p' pigsty.yml | grep 'addr: world' | sed -E 's/.*user: ([a-z_]+) ,db: ([a-z_]+) .*/hostssl \2 \1 0.0.0.0\/0 scram-sha-256\nhostssl \2 \1 ::\/0 scram-sha-256/' > /etc/pgbouncer/pgb_hba.conf
sed -n '/^        pg_hba_rules:/,/^        [a-z]/p' pigsty.yml | grep 'addr: world' | sed -E 's/.*user: ([a-z_]+) ,db: ([a-z_]+) .*/hostssl \2 \1 0.0.0.0\/0 scram-sha-256\nhostssl \2 \1 ::\/0 scram-sha-256/' > /pg/data/pg_hba.conf
if [ -f .drop_once ]; then : > "$(cat .drop_once)"; rm .drop_once; fi
P
chmod +x pgsql.yml
printf 'PIGSTY_HOME=/root/pigsty\nCLUSTER=pg-meta\nPRIVATE_HOST=10.0.0.2\nPUBLIC_HOST=\nPG_PORT=5432\nPOOLER_PORT=6432\n' > /etc/solopg.conf
PP=/src/bin/solopg
RULE='user: shop ,db: shop_dev ,addr: world'
live() { cat /etc/pgbouncer/pgb_hba.conf /pg/data/pg_hba.conf | grep -cE "^hostssl +shop_dev +shop +" || true; }
echo "--- 1 expose with no public host (must refuse)"
if $PP expose shop_dev; then echo "FAIL: expose succeeded without a public host"; exit 1; fi
echo "--- 2 config set"
$PP config set PUBLIC_HOST db.example.com
grep -qx 'PUBLIC_HOST=db.example.com' /etc/solopg.conf || { echo "FAIL: PUBLIC_HOST not saved"; exit 1; }
cp /etc/solopg.conf /root/conf.before
if $PP config set NOPE x; then echo "FAIL: unknown key accepted"; exit 1; fi
if $PP config set PUBLIC_HOST 'a;rm -rf /'; then echo "FAIL: injection value accepted"; exit 1; fi
if $PP config set '.*' x; then echo "FAIL: regex-like key accepted"; exit 1; fi
cmp /etc/solopg.conf /root/conf.before || { echo "FAIL: rejected config set changed the config"; exit 1; }
echo "--- 2b config set restarts the services"
printf 'PIGSTY_HOME=/root/pigsty\nCLUSTER=pg-meta\nPRIVATE_HOST=10.0.0.2\nPUBLIC_HOST=db.example.com\nPG_PORT=5432\nPOOLER_PORT=6432\nAPI_PORT=4400\nWEB_PORT=4401\n' > /etc/solopg.conf
mkdir -p /root/stubs
printf '#!/bin/bash\n[ ! -e /root/run-fails ] || exit 1\necho "$*" >> /root/calls.systemd-run\n' > /root/stubs/systemd-run
printf '#!/bin/bash\n[ ! -e /root/no-unit ]\n' > /root/stubs/systemctl
printf '#!/bin/bash\n[ -f /root/listening ] && cat /root/listening; exit 0\n' > /root/stubs/ss
chmod +x /root/stubs/*
OLDPATH=$PATH; PATH=/root/stubs:$PATH
rm -f /root/calls.systemd-run
out=$($PP config set WEB_PORT 4500)
grep -qx 'WEB_PORT=4500' /etc/solopg.conf || { echo "FAIL: WEB_PORT not saved"; exit 1; }
[ "$(tail -1 <<<"$out")" = "restarting the Solopg API and dashboard" ] || { echo "FAIL: no restart line after the config: $out"; exit 1; }
[ "$(cat /root/calls.systemd-run)" = "--quiet --on-active=2 systemctl restart solopg-api solopg-web" ] || { echo "FAIL: restart not scheduled as expected"; exit 1; }
rm -f /root/calls.systemd-run
$PP config set WEB_PORT 4500 >/dev/null
[ ! -e /root/calls.systemd-run ] || { echo "FAIL: restart scheduled for an unchanged value"; exit 1; }
touch /root/no-unit
$PP config set WEB_PORT 4501 >/dev/null
[ ! -e /root/calls.systemd-run ] || { echo "FAIL: restart scheduled with no unit installed"; exit 1; }
rm /root/no-unit
touch /root/run-fails
out=$($PP config set WEB_PORT 4502) || { echo "FAIL: config set failed when the restart could not be scheduled"; exit 1; }
grep -qx 'WEB_PORT=4502' /etc/solopg.conf || { echo "FAIL: WEB_PORT not saved when the restart could not be scheduled"; exit 1; }
[ "$(tail -1 <<<"$out")" = "could not schedule the restart: run 'systemctl restart solopg-api solopg-web'" ] || { echo "FAIL: no manual restart hint: $out"; exit 1; }
rm /root/run-fails
$PP config set PUBLIC_HOST other.example.com >/dev/null
[ ! -e /root/calls.systemd-run ] || { echo "FAIL: restart scheduled for PUBLIC_HOST"; exit 1; }
cp /etc/solopg.conf /root/conf.before
if out=$($PP config set WEB_PORT 5432); then echo "FAIL: WEB_PORT equal to PG_PORT accepted"; exit 1; fi
grep -q 'WEB_PORT cannot be 5432: that is already the PG_PORT' <<<"$out" || { echo "FAIL: no clash message: $out"; exit 1; }
cmp /etc/solopg.conf /root/conf.before || { echo "FAIL: refused port clash changed the config"; exit 1; }
echo "LISTEN 0 511 0.0.0.0:4600 0.0.0.0:*" > /root/listening
if out=$($PP config set API_PORT 4600); then echo "FAIL: port in use accepted"; exit 1; fi
grep -q 'port 4600 is already in use on this server: nothing changed' <<<"$out" || { echo "FAIL: no in-use message: $out"; exit 1; }
cmp /etc/solopg.conf /root/conf.before || { echo "FAIL: refused in-use port changed the config"; exit 1; }
[ ! -e /root/calls.systemd-run ] || { echo "FAIL: restart scheduled after a refused change"; exit 1; }
rm /root/listening
if out=$($PP config set API_PORT 443); then echo "FAIL: API_PORT below 1024 accepted"; exit 1; fi
grep -q 'API_PORT must be 1024 or higher' <<<"$out" || { echo "FAIL: no low-port message: $out"; exit 1; }
cmp /etc/solopg.conf /root/conf.before || { echo "FAIL: refused value changed the config"; exit 1; }
$PP config set PRIVATE_HOST 10.0.0.9 >/dev/null
grep -qx 'PRIVATE_HOST=10.0.0.9' /etc/solopg.conf || { echo "FAIL: PRIVATE_HOST not saved"; exit 1; }
[ ! -e /root/calls.systemd-run ] || { echo "FAIL: restart scheduled for PRIVATE_HOST"; exit 1; }
PATH=$OLDPATH
printf 'PIGSTY_HOME=/root/pigsty\nCLUSTER=pg-meta\nPRIVATE_HOST=10.0.0.2\nPUBLIC_HOST=db.example.com\nPG_PORT=5432\nPOOLER_PORT=6432\n' > /etc/solopg.conf
echo "--- 3 expose"
$PP expose shop_dev
[ "$(grep -c "$RULE" pigsty.yml)" = 2 ] || { echo "FAIL: expected 2 rules in pigsty.yml"; exit 1; }
[ "$(live)" = 4 ] || { echo "FAIL: expected 4 live rules"; exit 1; }
echo "--- 4 expose again (idempotent)"
out=$($PP expose shop_dev | head -1); echo "$out"
[ "$out" = "shop_dev is already exposed" ] || { echo "FAIL: second expose did not report already exposed"; exit 1; }
[ "$(grep -c "$RULE" pigsty.yml)" = 2 ] || { echo "FAIL: rule count changed on re-run"; exit 1; }
echo "--- 5 prod untouched"
[ "$(grep -c 'db: shop ,' pigsty.yml || true)" = 0 ] || { echo "FAIL: production shop has a public rule"; exit 1; }
echo "--- 6 unexpose"
$PP unexpose shop_dev
[ "$(grep -c shop_dev pigsty.yml || true)" = 0 ] || { echo "FAIL: rules left in pigsty.yml"; exit 1; }
[ "$(wc -c < /pg/data/pg_hba.conf)" = 0 ] || { echo "FAIL: live pg_hba.conf not empty"; exit 1; }
echo "--- 7 unexpose again"
out=$($PP unexpose shop_dev); echo "$out"
[ "$out" = "shop_dev is already private" ] || { echo "FAIL: second unexpose did not report already private"; exit 1; }
echo "--- 8 unknown db"
if out=$($PP expose nope 2>&1); then echo "FAIL: unknown database accepted"; exit 1; fi
echo "$out"; grep -q 'does not exist' <<<"$out" || { echo "FAIL: no does-not-exist message"; exit 1; }
echo "--- 8b unregistered database"
if out=$($PP expose other 2>&1); then echo "FAIL: unregistered database exposed"; exit 1; fi
grep -q "solopg adopt other' first" <<<"$out" || { echo "FAIL: no adopt message: $out"; exit 1; }
[ "$(grep -c "db: other " pigsty.yml || true)" = 0 ] || { echo "FAIL: rule written for unregistered database"; exit 1; }
out=$($PP unexpose other); [ "$out" = "other is already private" ] || { echo "FAIL: unexpose of unregistered database: $out"; exit 1; }
echo "--- 9 yaml still valid + diff vs original"
diff <(sed '/pgb_hba_rules:/d' pigsty.yml) /src/test/fixtures/pigsty.yml || { echo "FAIL: round trip is not identical"; exit 1; }
echo "--- 10 legacy pooler-only rule gets upgraded to both"
sed -i 's/^    pgb_hba_rules: \[\]$/    pgb_hba_rules:/' pigsty.yml
sed -i "/^    pgb_hba_rules:/a\      - { user: shop ,db: shop_dev ,addr: world ,auth: ssl ,title: 'old' ,order: 500 }" pigsty.yml
$PP expose shop_dev
[ "$(grep -c "$RULE" pigsty.yml)" = 2 ] || { echo "FAIL: legacy rule not upgraded to 2"; exit 1; }
echo "--- 11 failed playbook restores pigsty.yml"
$PP unexpose shop_dev
cp pigsty.yml /root/pigsty.before
touch .fail_once
if $PP expose shop_dev; then echo "FAIL: expose succeeded with a failing playbook"; exit 1; fi
cmp pigsty.yml /root/pigsty.before || { echo "FAIL: pigsty.yml not restored after failed playbook"; exit 1; }
$PP expose shop_dev
[ "$(grep -c "$RULE" pigsty.yml)" = 2 ] || { echo "FAIL: expose after failure did not apply 2 rules"; exit 1; }
[ "$(live)" = 4 ] || { echo "FAIL: expected 4 live rules after retry"; exit 1; }
echo "--- 11b a rule missing from one live file is rolled back"
$PP unexpose shop_dev
for f in /etc/pgbouncer/pgb_hba.conf /pg/data/pg_hba.conf; do
  echo "$f" > .drop_once
  if out=$($PP expose shop_dev); then echo "FAIL: expose succeeded with no rule in $f"; exit 1; fi
  grep -q "no live rule for shop_dev in $f: change undone" <<<"$out" || { echo "FAIL: wrong message: $out"; exit 1; }
  cmp pigsty.yml /root/pigsty.before || { echo "FAIL: pigsty.yml not restored after a missing live rule"; exit 1; }
  [ "$(live)" = 0 ] || { echo "FAIL: live rules left after a missing live rule"; exit 1; }
done
echo "--- 12 empty pgb_hba_rules list is filled and emptied again"
$PP unexpose shop_dev
sed -i 's/^    pgb_hba_rules:.*/    pgb_hba_rules: []/' pigsty.yml
$PP expose shop_dev
grep -qx '    pgb_hba_rules:' pigsty.yml || { echo "FAIL: [] not turned into a block list"; exit 1; }
[ "$(grep -c "$RULE" pigsty.yml)" = 2 ] || { echo "FAIL: expose on [] did not write 2 rules"; exit 1; }
[ "$(live)" = 4 ] || { echo "FAIL: expected 4 live rules after expose on []"; exit 1; }
$PP unexpose shop_dev
grep -qx '    pgb_hba_rules: \[\]' pigsty.yml || { echo "FAIL: last rule removed but the list is not []"; exit 1; }
[ "$(live)" = 0 ] || { echo "FAIL: live rules left"; exit 1; }
diff <(sed '/pgb_hba_rules:/d' pigsty.yml) /src/test/fixtures/pigsty.yml || { echo "FAIL: pg_hba_rules changed"; exit 1; }
$PP expose shop_dev
sed -i "/^    pgb_hba_rules:/a\\      # kept\n      - { user: other ,db: other ,addr: world ,auth: ssl ,title: 'other' ,order: 500 }" pigsty.yml
$PP unexpose shop_dev
grep -A2 -x '    pgb_hba_rules:' pigsty.yml | grep -q 'user: other' || { echo "FAIL: a comment after the list header made unexpose collapse a list that still has rules"; exit 1; }
echo ALL PASSED
