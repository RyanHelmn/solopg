set -e
[ -f /.dockerenv ] || { echo "refusing to run outside a container: this test overwrites system files"; exit 1; }
cd /tmp
printf '#!/bin/bash\nshift 2; exec "$@"\n' > /usr/bin/sudo; chmod +x /usr/bin/sudo
stub() { { echo '#!/bin/bash'; cat; } > "/usr/local/bin/$1"; chmod +x "/usr/local/bin/$1"; }
stub df <<'S'
echo "Filesystem 1024-blocks Used Available Capacity Mounted on"
echo "/dev/sda1 100 50 50 $(cat /tmp/df_pct)% /"
S
stub pgbackrest <<'S'
cat /tmp/pgb.json
S
stub curl <<'S'
if [ -e /tmp/smtp_fail ] && [[ "$*" == *"-T -"* ]]; then cat >/dev/null; exit 7; fi
n=$(( $(cat /tmp/curl_n 2>/dev/null || echo 0) + 1 )); echo $n > /tmp/curl_n
{ echo "ARGS $*"; while [ $# -gt 0 ]; do if [ "$1" = -K ]; then cat "$2"; fi; shift; done; echo BODY; cat; } > /tmp/curl.$n
[ ! -e /tmp/curl_fail ]
S
stub hostname <<'S'
echo box1
S
printf 'PIGSTY_HOME=/root/pigsty\nCLUSTER=pg-meta\nPRIVATE_HOST=10.0.0.2\nPUBLIC_HOST=\nPG_PORT=5432\nPOOLER_PORT=6432\nDASHBOARD_HOST=dash.example.com\n' > /etc/solopg.conf
F=/src/bin/solopg
C=/etc/solopg-alerts.conf
t() { local d=$1; shift; "$@" || { echo "FAIL: $d"; exit 1; }; }
n() { local d=$1; shift; if "$@" >/dev/null 2>&1; then echo "FAIL: $d"; exit 1; fi; }
refuse() { local d=$1 m=$2 i=$3 o; shift 3; if o=$("$@" 2>&1 <<<"$i"); then echo "FAIL: $d: exited 0"; exit 1; fi; grep -q -- "$m" <<<"$o" || { echo "FAIL: $d: wrong message: $o"; exit 1; }; }
sends() { cat /tmp/curl_n 2>/dev/null || echo 0; }
backup() { printf '[{"backup":[{"error":false,"info":{"size":1},"timestamp":{"start":1,"stop":%s},"type":"full"},{"error":true,"info":{"size":1},"timestamp":{"start":1,"stop":%s},"type":"full"}]}]' "$1" "$(date +%s)" > /tmp/pgb.json; }
echo 20 > /tmp/df_pct
backup "$(date +%s)"

echo "--- 1 defaults"
out=$($F alerts)
t "default thresholds" [ "$(grep -c -x -e 'DISK_PERCENT=85' -e 'BACKUP_HOURS=36' -e 'CERT_DAYS=14' <<<"$out")" = 3 ]
t "disk check is ok" grep -q -P '^check\tdisk\tok\tthe disk holding / is 20% full' <<<"$out"
t "backup check is ok" grep -q -P '^check\tbackup\tok\tthe last successful backup finished 0 hours ago' <<<"$out"
t "no certificates is ok" grep -q -P '^check\tcertificate\tok\t0 certificates watched' <<<"$out"
refuse "test with nothing set" "no webhook or email is set" "" $F alerts test
refuse "an unknown action" "usage: solopg alerts" "" $F alerts later

echo "--- 2 set refuses bad values"
refuse "an unknown key" "unknown alert setting" "PIGSTY_HOME=/tmp" $F alerts set
refuse "a line without a key" "unknown alert setting" "rm -rf /" $F alerts set
refuse "a webhook that is not https" "must be an https:// address" "ALERT_WEBHOOK=http://hooks.example.com/x" $F alerts set
refuse "a webhook with a quote" "must be an https:// address" 'ALERT_WEBHOOK=https://hooks.example.com/x"y' $F alerts set
refuse "a bad SMTP server" "must look like smtps://" "SMTP_URL=file:///etc/passwd" $F alerts set
refuse "an SMTP user with a colon" "cannot contain spaces, colons" "SMTP_USER=a:b" $F alerts set
refuse "two keys on one line" "unknown alert setting" "SMTP_URL SMTP_USER=x" $F alerts set
refuse "a bad address" "must be email addresses" "MAIL_TO=nobody" $F alerts set
refuse "an SMTP server without addresses" "needs a From and a To address" "SMTP_URL=smtps://smtp.example.com" $F alerts set
refuse "a disk threshold out of range" "from 50 to 99" "DISK_PERCENT=100" $F alerts set
refuse "a backup threshold that is not a number" "from 1 to 720" "BACKUP_HOURS=1;id" $F alerts set
refuse "a certificate threshold of zero" "from 1 to 90" "CERT_DAYS=0" $F alerts set
t "refusals wrote nothing" [ ! -e $C ]

echo "--- 3 set"
cat > /tmp/in <<'S'
ALERT_WEBHOOK=https://hooks.example.com/services/T0/secret-token
SMTP_URL=smtps://smtp.example.com:465
SMTP_USER=mailer
SMTP_PASSWORD=p"a\ss word
MAIL_FROM=solopg@example.com
MAIL_TO=me@example.com
DISK_PERCENT=90
S
out=$($F alerts set < /tmp/in)
t "the file is private" [ "$(stat -c '%a %U' $C)" = "600 root" ]
t "the webhook is shown as set" grep -q -x 'ALERT_WEBHOOK=set' <<<"$out"
t "the password is shown as set" grep -q -x 'SMTP_PASSWORD=set' <<<"$out"
n "a secret was printed" grep -q -e secret-token -e 'ss word' <<<"$out"
t "other values are shown" grep -q -x 'MAIL_TO=me@example.com' <<<"$out"
t "the new threshold is kept" grep -q -x 'DISK_PERCENT=90' <<<"$($F alerts)"
$F alerts set <<<"BACKUP_HOURS=48" >/dev/null
t "a later set keeps what it did not name" grep -q 'secret-token' $C
t "and changes what it named" grep -q -x 'BACKUP_HOURS=48' $C

echo "--- 4 test alert"
out=$($F alerts test)
t "test message" grep -q 'test alert sent' <<<"$out"
t "two messages went out" [ "$(sends)" = 2 ]
n "the webhook address is in an argument list" grep -q '^ARGS.*hooks.example.com' /tmp/curl.1
t "the webhook address came from the config" grep -q -x 'url = "https://hooks.example.com/services/T0/secret-token"' /tmp/curl.1
t "the webhook is https only" grep -q -x 'proto = "=https"' /tmp/curl.1
t "the webhook body is JSON with text" grep -q -x '{"text":"Test alert from Solopg on box1: alerts are working"}' /tmp/curl.1
t "the email needs TLS" grep -q -x 'ssl-reqd' /tmp/curl.2
t "the email is SMTP only" grep -q -x 'proto = "=smtp,smtps"' /tmp/curl.2
t "the email password is escaped in the config, not an argument" grep -q -F -x 'user = "mailer:p\"a\\ss word"' /tmp/curl.2
n "the email password is in an argument list" grep -q '^ARGS.*ss word' /tmp/curl.2
t "the email has its headers" grep -q 'To: <me@example.com>' /tmp/curl.2
touch /tmp/curl_fail
refuse "a test that cannot be delivered" "was not delivered everywhere" "" $F alerts test
rm /tmp/curl_fail; rm -f /tmp/curl_n

echo "--- 5 check: one message on a problem, a daily reminder, one on recovery"
$F alerts check
t "nothing is sent while all is well" [ "$(sends)" = 0 ]
echo 95 > /tmp/df_pct
touch /tmp/curl_fail
$F alerts check
rm /tmp/curl_fail; rm -f /tmp/curl_n
t "a problem that could not be sent is not marked as sent" [ ! -e /var/lib/solopg/alerts/disk ]
$F alerts check
t "the problem went to both places" [ "$(sends)" = 2 ]
t "the problem message" grep -q 'Problem on box1: the disk holding / is 95% full (alerts at 90%)' /tmp/curl.1
$F alerts check
t "it is not repeated five minutes later" [ "$(sends)" = 2 ]
echo $(( $(date +%s) - 90000 )) > /var/lib/solopg/alerts/disk
$F alerts check
t "it is repeated a day later" grep -q 'Still a problem on box1' /tmp/curl.3
echo 20 > /tmp/df_pct
$F alerts check
t "recovery is reported" grep -q 'Recovered on box1: the disk holding / is 20% full' /tmp/curl.5
t "recovery clears the state" [ ! -e /var/lib/solopg/alerts/disk ]
$F alerts check
t "recovery is reported once" [ "$(sends)" = 6 ]
rm -f /tmp/curl_n
echo 95 > /tmp/df_pct
touch /tmp/smtp_fail
$F alerts check >/dev/null; $F alerts check >/dev/null
t "with email down the webhook still gets one message, not one per run" [ "$(sends)" = 1 ]
refuse "a test alert with one of two places down" "was not delivered everywhere" "" $F alerts test
rm /tmp/smtp_fail
: > /var/lib/solopg/alerts/disk
$F alerts check
t "an empty state file does not stop the checks" grep -q 'Still a problem on box1' /tmp/curl.3
echo 20 > /tmp/df_pct
$F alerts check
rm -f /tmp/curl_n
echo x > /tmp/df_pct
t "an unreadable disk reading is a problem with a clear reason" grep -q -P '^check\tdisk\tfail\tcould not read how full' <<<"$($F alerts)"
echo 20 > /tmp/df_pct

echo "--- 6 backups and certificates"
backup $(( $(date +%s) - 50 * 3600 ))
t "an old backup fails, ignoring a newer failed one" grep -q -P '^check\tbackup\tfail\tthe last successful backup finished 50 hours ago \(alerts after 48\)' <<<"$($F alerts)"
echo '[]' > /tmp/pgb.json
t "no backup at all fails" grep -q -P '^check\tbackup\tfail\tno successful backup was found' <<<"$($F alerts)"
backup "$(date +%s)"
mkdir -p /etc/solopg-tls /etc/nginx/conf.d/cert
openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/k -out /etc/solopg-tls/server.crt -days 400 -subj /CN=db.example.com 2>/dev/null
t "a certificate with time left is ok" grep -q -P '^check\tcertificate\tok\t1 certificates watched' <<<"$($F alerts)"
openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/k -out /etc/nginx/conf.d/cert/dash.example.com.crt -days 5 -subj /CN=dash.example.com 2>/dev/null
t "the dashboard certificate about to expire fails" grep -q -P '^check\tcertificate\tfail\texpiring within 14 days or unreadable: /etc/nginx/conf.d/cert/dash.example.com.crt' <<<"$($F alerts)"
$F alerts check
t "a certificate problem is sent" grep -q 'Problem on box1: expiring within 14 days' /tmp/curl.1
sed -i 's/^DASHBOARD_HOST=.*/DASHBOARD_HOST=203.0.113.5/' /etc/solopg.conf
cp /etc/nginx/conf.d/cert/dash.example.com.crt /etc/nginx/conf.d/cert/203.0.113.5.crt
t "an address without HTTPS has no dashboard certificate to watch" grep -q -P '^check\tcertificate\tok\t1 certificates watched' <<<"$($F alerts)"
echo ALL PASSED
