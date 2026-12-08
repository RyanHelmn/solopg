set -e
[ -f /.dockerenv ] || { echo "refusing to run outside a container: this test overwrites system files"; exit 1; }
mkdir -p /root/tls /root/pigsty
cd /root/pigsty
cat > /usr/local/bin/systemctl <<'P'
#!/bin/bash
echo "systemctl $*" >> /root/calls
P
printf '#!/bin/bash\nexit 0\n' > /usr/local/bin/systemd-run
cat > /usr/local/bin/openssl <<'P'
#!/bin/bash
if [ "$1" = s_client ]; then
  case "$*" in *-verify_return_error*-verify_hostname*) ;; *) exit 0 ;; esac
  [ -e /root/badchain ] || cat /root/served.crt 2>/dev/null
  exit 0
fi
exec /usr/bin/openssl "$@"
P
cat > infra.yml <<'P'
#!/bin/bash
echo "infra.yml $*" >> /root/calls
if [ -f .fail_once ]; then rm .fail_once; echo boom; exit 1; fi
case "$*" in *certbot_sign=true*) if grep -q '^ *solopg :' pigsty.yml && [ ! -e /root/nocert ]; then cp /root/tls/good.crt /root/served.crt; fi ;; esac
P
cat > /usr/local/bin/curl <<'P'
#!/bin/bash
H=
while [ $# -gt 0 ]; do case "$1" in -H) H=${2#Host: }; shift ;; esac; shift; done
echo "curl $H" >> /root/curls
echo "HTTP/1.1 200 OK"
if [ ! -e /root/nohdr ] && grep -q "domain: $H ," /root/pigsty/pigsty.yml; then
  echo "Content-Security-Policy: default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"
fi
P
chmod +x /usr/local/bin/curl /usr/local/bin/systemctl /usr/local/bin/systemd-run /usr/local/bin/openssl infra.yml
fresh() { cp /src/test/fixtures/pigsty.yml pigsty.yml; rm -f pigsty.yml.solopg.bak; }
fresh
printf 'PIGSTY_HOME=/root/pigsty\nCLUSTER=pg-meta\nPRIVATE_HOST=10.0.0.2\nPUBLIC_HOST=\nPG_PORT=5432\nPOOLER_PORT=6432\nAPI_PORT=4400\nWEB_PORT=4401\nDASHBOARD_HOST=\nDASHBOARD_EMAIL=\n' > /etc/solopg.conf
PP=/src/bin/solopg
D=dash.example.test
O=/usr/bin/openssl
cd /root/tls
$O req -x509 -newkey rsa:2048 -nodes -keyout ca.key -out ca.crt -subj "/CN=test ca" -days 2 2>/dev/null
$O req -newkey rsa:2048 -nodes -keyout good.key -out good.csr -subj "/CN=$D" 2>/dev/null
echo "subjectAltName=DNS:$D" > ext
$O x509 -req -in good.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out good.crt -days 2 -extfile ext 2>/dev/null
$O req -newkey rsa:2048 -nodes -keyout short.key -out short.csr -subj "/CN=$D" 2>/dev/null
$O x509 -req -in short.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out short.crt -days 1 -extfile ext 2>/dev/null
cd /root/pigsty
calls() { grep -c "^infra.yml" /root/calls || true; }
: > /root/calls

echo "--- 1 config set validates both keys"
cp /etc/solopg.conf /root/conf.before
for v in 'a_b' 'a b' 'a/b' 'a:1' 'a;b'; do
  if $PP config set DASHBOARD_HOST "$v" >/dev/null 2>&1; then echo "FAIL: host '$v' accepted"; exit 1; fi
done
for v in 'a@b' 'a&b@c.com' 'a@b.c' '@b.com' 'a b@c.com' 'a|b@c.com'; do
  if $PP config set DASHBOARD_EMAIL "$v" >/dev/null 2>&1; then echo "FAIL: email '$v' accepted"; exit 1; fi
done
cmp /etc/solopg.conf /root/conf.before || { echo "FAIL: rejected values changed the config"; exit 1; }
echo "--- 2 setup-dashboard refuses without email"
$PP config set DASHBOARD_HOST $D >/dev/null
if out=$($PP setup-dashboard 2>&1); then echo "FAIL: ran without an email"; exit 1; fi
grep -q 'no email configured' <<<"$out" || { echo "FAIL: wrong message: $out"; exit 1; }
[ "$(calls)" = 0 ] || { echo "FAIL: playbook ran"; exit 1; }
$PP config set DASHBOARD_EMAIL me+solopg@example.com >/dev/null
grep -qx 'DASHBOARD_EMAIL=me+solopg@example.com' /etc/solopg.conf || { echo "FAIL: email not stored"; exit 1; }
echo "--- 3 setup-dashboard adds the portal entry"
out=$($PP setup-dashboard); echo "$out"
grep -qxF "      solopg : { domain: $D ,endpoint: \"127.0.0.1:4401\" ,certbot: solopg ,enforce_https: true }" pigsty.yml || { echo "FAIL: entry missing"; exit 1; }
grep -qx '    certbot_email: me+solopg@example.com' pigsty.yml || { echo "FAIL: certbot_email missing"; exit 1; }
grep -q 'pgadmin : ' pigsty.yml || { echo "FAIL: other portal entries lost"; exit 1; }
[ "$(grep -c 'solopg :' pigsty.yml)" = 1 ] || { echo "FAIL: entry duplicated"; exit 1; }
grep -q "the dashboard is at https://$D" <<<"$out" || { echo "FAIL: no address printed"; exit 1; }
grep -q 'nginx_config,nginx_cert,nginx_launch' /root/calls || { echo "FAIL: nginx not configured"; exit 1; }
grep -q 'nginx_certbot,nginx_reload -e certbot_sign=true' /root/calls || { echo "FAIL: certbot not run"; exit 1; }
grep -qx 'systemctl restart solopg-api solopg-web' /root/calls || { echo "FAIL: services not restarted"; exit 1; }
grep -q 'node_firewall_public_port' <<<"$out" && { echo "FAIL: firewall warning although 80 and 443 are open"; exit 1; }
echo "--- 4 second run changes nothing"
cp pigsty.yml /root/pigsty.before; N=$(calls)
out=$($PP setup-dashboard); echo "$out"
grep -q 'nothing changed' <<<"$out" || { echo "FAIL: second run changed something"; exit 1; }
cmp pigsty.yml /root/pigsty.before || { echo "FAIL: second run edited pigsty.yml"; exit 1; }
[ "$(calls)" = "$N" ] || { echo "FAIL: playbook ran again"; exit 1; }
echo "--- 5 a new WEB_PORT is applied at once while a hostname is set"
out=$($PP config set WEB_PORT 4402); echo "$out"
grep -q "the dashboard is at https://$D" <<<"$out" || { echo "FAIL: setup did not run"; exit 1; }
grep -q 'endpoint: "127.0.0.1:4402"' pigsty.yml || { echo "FAIL: endpoint not updated"; exit 1; }
[ "$(grep -c 'solopg :' pigsty.yml)" = 1 ] || { echo "FAIL: entry duplicated"; exit 1; }
grep -q 'restarting the Solopg' <<<"$out" && { echo "FAIL: delayed restart also scheduled"; exit 1; }
echo "--- 6 a failing apply restores pigsty.yml"
cp pigsty.yml /root/pigsty.before
$PP config set DASHBOARD_HOST other.example.test >/dev/null
touch .fail_once
if $PP setup-dashboard >/dev/null 2>&1; then echo "FAIL: succeeded with a failing playbook"; exit 1; fi
cmp pigsty.yml /root/pigsty.before || { echo "FAIL: pigsty.yml not restored"; exit 1; }
echo "--- 7 a certificate that does not cover the host is reported"
if out=$($PP setup-dashboard 2>&1); then echo "FAIL: accepted a certificate for another name"; exit 1; fi
grep -q 'DNS record points at this server' <<<"$out" || { echo "FAIL: wrong message: $out"; exit 1; }
$PP config set DASHBOARD_HOST $D >/dev/null
rm -f /root/served.crt; touch /root/nocert
R=$(grep -c '^systemctl restart solopg-api solopg-web' /root/calls)
if out=$($PP setup-dashboard 2>&1); then echo "FAIL: succeeded without a certificate"; exit 1; fi
grep -q 'port 80 is open' <<<"$out" || { echo "FAIL: wrong message: $out"; exit 1; }
grep -q 'settings were kept' <<<"$out" || { echo "FAIL: no kept message: $out"; exit 1; }
[ "$(grep -c '^systemctl restart solopg-api solopg-web' /root/calls)" -gt "$R" ] || { echo "FAIL: services not restarted after a failed certificate check"; exit 1; }
rm /root/nocert
out=$($PP setup-dashboard); echo "$out"
grep -q "the dashboard is at https://$D" <<<"$out" || { echo "FAIL: retry did not finish"; exit 1; }
grep -q 'SSH tunnel no longer works' <<<"$out" || { echo "FAIL: no tunnel warning"; exit 1; }
grep -q 'Grafana' <<<"$out" || { echo "FAIL: no Grafana warning"; exit 1; }
echo "--- 7b a certificate that fails verification or expires within a day is rejected"
touch /root/badchain
if $PP setup-dashboard >/dev/null 2>&1; then echo "FAIL: accepted a certificate that does not verify"; exit 1; fi
rm /root/badchain
cp /root/tls/short.crt /root/served.crt; touch /root/nocert
if $PP setup-dashboard >/dev/null 2>&1; then echo "FAIL: accepted a certificate expiring within a day"; exit 1; fi
rm /root/nocert
$PP setup-dashboard >/dev/null || { echo "FAIL: good certificate rejected"; exit 1; }
echo "--- 8 a firewall without 80 and 443 is reported"
sed -i 's/\[22, 80, 443, 5432\]/[22, 5432]/' pigsty.yml
rm -f /root/served.crt
out=$($PP setup-dashboard 2>&1 || true); echo "$out"
grep -q 'port 80 is not in node_firewall_public_port' <<<"$out" || { echo "FAIL: no port 80 message"; exit 1; }
grep -q 'port 443 is not in node_firewall_public_port' <<<"$out" || { echo "FAIL: no port 443 message"; exit 1; }
echo "--- 9 clearing the hostname removes the entry"
$PP config set DASHBOARD_HOST '' >/dev/null
out=$($PP setup-dashboard); echo "$out"
grep -q 'solopg :' pigsty.yml && { echo "FAIL: entry still there"; exit 1; }
grep -q 'pgadmin : ' pigsty.yml || { echo "FAIL: other portal entries lost"; exit 1; }
grep -q 'SSH tunnel only' <<<"$out" || { echo "FAIL: no tunnel message"; exit 1; }
cp pigsty.yml /root/pigsty.before; N=$(calls)
out=$($PP setup-dashboard); echo "$out"
grep -q 'nothing changed' <<<"$out" || { echo "FAIL: second clear changed something"; exit 1; }
cmp pigsty.yml /root/pigsty.before || { echo "FAIL: second clear edited pigsty.yml"; exit 1; }
[ "$(calls)" = "$N" ] || { echo "FAIL: playbook ran again"; exit 1; }
echo "--- 10 no infra_portal stops with a message"
sed -i '/^ *infra_portal:/d' pigsty.yml
$PP config set DASHBOARD_HOST $D >/dev/null
if out=$($PP setup-dashboard 2>&1); then echo "FAIL: ran without infra_portal"; exit 1; fi
grep -q 'infra_portal' <<<"$out" || { echo "FAIL: wrong message: $out"; exit 1; }
echo "--- 11 only a certbot_email beside infra_portal is replaced"
fresh
sed -i '135i\      certbot_email: keep@example.test\n    certbot_email: old@example.test' pigsty.yml
$PP config set DASHBOARD_HOST $D >/dev/null
rm -f /root/served.crt
$PP setup-dashboard >/dev/null
grep -qx '      certbot_email: keep@example.test' pigsty.yml || { echo "FAIL: deeper certbot_email removed"; exit 1; }
grep -q 'old@example.test' pigsty.yml && { echo "FAIL: old certbot_email kept"; exit 1; }
[ "$(grep -c '^    certbot_email: me+solopg@example.com$' pigsty.yml)" = 1 ] || { echo "FAIL: certbot_email not set once"; exit 1; }
echo "--- 12 the entry follows the indent of the existing children"
fresh
sed -i -E 's/^      (home|pgadmin|#minio) /        \1 /' pigsty.yml
rm -f /root/served.crt
$PP setup-dashboard >/dev/null
grep -qxF "        solopg : { domain: $D ,endpoint: \"127.0.0.1:4402\" ,certbot: solopg ,enforce_https: true }" pigsty.yml || { echo "FAIL: entry not at the children's indent"; exit 1; }
echo "--- 13 an IP address is served over plain http"
fresh
: > /root/calls; rm -f /root/served.crt
I=203.0.113.7
$PP config set DASHBOARD_EMAIL '' >/dev/null
$PP config set DASHBOARD_HOST $I >/dev/null
out=$($PP setup-dashboard); echo "$out"
grep -qxF "      solopg : { domain: $I ,endpoint: \"127.0.0.1:4402\" }" pigsty.yml || { echo "FAIL: ip entry missing"; exit 1; }
grep -q 'certbot: solopg\|enforce_https' pigsty.yml && { echo "FAIL: certbot or enforce_https in the ip entry"; exit 1; }
cmp -s pigsty.yml /src/test/fixtures/pigsty.yml && { echo "FAIL: nothing written"; exit 1; }
diff <(grep -v 'solopg :' pigsty.yml) /src/test/fixtures/pigsty.yml >/dev/null || { echo "FAIL: ip mode changed more than the entry"; exit 1; }
[ "$(calls)" = 1 ] || { echo "FAIL: not exactly one playbook step"; exit 1; }
grep -q 'nginx_config,nginx_cert,nginx_launch' /root/calls || { echo "FAIL: wrong tags"; exit 1; }
grep -q certbot /root/calls && { echo "FAIL: certbot step ran"; exit 1; }
grep -q "the dashboard is at http://$I" <<<"$out" || { echo "FAIL: no address printed"; exit 1; }
grep -q 'not encrypted' <<<"$out" || { echo "FAIL: no warning"; exit 1; }
grep -q 'SSH tunnel no longer works' <<<"$out" || { echo "FAIL: no tunnel warning"; exit 1; }
echo "--- 13b second run changes nothing"
cp pigsty.yml /root/pigsty.before; N=$(calls)
out=$($PP setup-dashboard); echo "$out"
grep -q 'nothing changed' <<<"$out" || { echo "FAIL: second run changed something"; exit 1; }
cmp pigsty.yml /root/pigsty.before || { echo "FAIL: second run edited pigsty.yml"; exit 1; }
[ "$(calls)" = "$N" ] || { echo "FAIL: playbook ran again"; exit 1; }
echo "--- 13c no dashboard header means failure, settings kept"
touch /root/nohdr
if out=$($PP setup-dashboard 2>&1); then echo "FAIL: accepted a server that is not the dashboard"; exit 1; fi
grep -q 'not serving the dashboard at http://' <<<"$out" || { echo "FAIL: wrong message: $out"; exit 1; }
grep -q 'settings were kept' <<<"$out" || { echo "FAIL: no kept message"; exit 1; }
grep -q "domain: $I ," pigsty.yml || { echo "FAIL: settings not kept"; exit 1; }
rm /root/nohdr
echo "--- 13d a firewall without port 80 is reported, 443 is not"
sed -i 's/\[22, 80, 443, 5432\]/[22, 5432]/' pigsty.yml
touch /root/nohdr
out=$($PP setup-dashboard 2>&1 || true)
rm /root/nohdr
grep -q 'port 80 is not in node_firewall_public_port' <<<"$out" || { echo "FAIL: no port 80 message"; exit 1; }
grep -q 'port 443' <<<"$out" && { echo "FAIL: port 443 mentioned"; exit 1; }
echo "--- 13e switching to a hostname and back rewrites the entry"
fresh
$PP config set DASHBOARD_HOST $I >/dev/null
$PP setup-dashboard >/dev/null
$PP config set DASHBOARD_HOST $D >/dev/null
$PP config set DASHBOARD_EMAIL me+solopg@example.com >/dev/null
out=$($PP setup-dashboard); echo "$out"
grep -qxF "      solopg : { domain: $D ,endpoint: \"127.0.0.1:4402\" ,certbot: solopg ,enforce_https: true }" pigsty.yml || { echo "FAIL: hostname entry missing"; exit 1; }
[ "$(grep -c 'solopg :' pigsty.yml)" = 1 ] || { echo "FAIL: entry duplicated"; exit 1; }
grep -qx '    certbot_email: me+solopg@example.com' pigsty.yml || { echo "FAIL: certbot_email missing"; exit 1; }
$PP config set DASHBOARD_HOST $I >/dev/null
$PP setup-dashboard >/dev/null
grep -qxF "      solopg : { domain: $I ,endpoint: \"127.0.0.1:4402\" }" pigsty.yml || { echo "FAIL: ip entry not restored"; exit 1; }
[ "$(grep -c 'solopg :' pigsty.yml)" = 1 ] || { echo "FAIL: entry duplicated"; exit 1; }
echo ALL PASSED
