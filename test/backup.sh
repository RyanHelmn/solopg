set -e
[ -f /.dockerenv ] || { echo "refusing to run outside a container: this test overwrites system files"; exit 1; }
cd /tmp
printf '#!/bin/bash\nshift 2; exec "$@"\n' > /usr/bin/sudo; chmod +x /usr/bin/sudo
stub() { { echo '#!/bin/bash'; cat; } > "$1"; chmod +x "$1"; }
stub /usr/local/bin/pgbackrest <<'S'
case " $* " in
  *" repo-ls "*)
    echo "$*" > /tmp/ls.args; env | grep '^PGBACKREST_' | sort > /tmp/ls.env
    if [ "$PGBACKREST_REPO1_S3_KEY_SECRET" = wrong ]; then echo "2026-01-01 P00  ERROR: [039]: HTTP request failed with 403 (Forbidden)"; exit 39; fi
    [ ! -e /tmp/ls_files ] || echo backup ;;
  *" check "*) echo "$*" >> /tmp/check.args; if [ -e /tmp/check_fail_once ]; then rm /tmp/check_fail_once; echo "check failed"; exit 1; fi ;;
  *" info "*) echo '[{"name":"pg-meta",'; echo '"backup":[]}]' ;;
esac
S
stub /usr/bin/systemd-run <<'S'
[ ! -e /tmp/sdrun_fail ] || exit 1
echo "$*" >> /tmp/sdrun
S
stub /usr/local/bin/systemctl <<'S'
[ "$1" = is-active ] && [ -e /tmp/job_running ]
S
stub /usr/local/bin/crontab <<'S'
printf '# Pigsty Managed Crontab for postgres\nSHELL=/bin/bash\n00 01 * * * /pg/bin/pg-backup full\n'
S
mkdir -p /pg/bin /root/pigsty
stub /pg/bin/pg-backup <<'S'
echo "[BEGIN] pgbackrest $1"
[ ! -e /tmp/backup_fail ]
S
ln -s /src/bin/solopg /usr/local/bin/solopg
cd /root/pigsty
stub pgsql.yml <<'S'
echo "$*" >> .calls
if [ -f .fail_once ]; then rm .fail_once; echo boom; exit 1; fi
S
fresh() { cp /src/test/fixtures/pigsty.yml pigsty.yml; rm -f pigsty.yml.solopg.bak .calls /etc/solopg-backup.conf /tmp/sdrun /tmp/ls_files /tmp/check.args /var/lib/solopg/backup.log; }
fresh
printf 'PIGSTY_HOME=/root/pigsty\nCLUSTER=pg-meta\nPRIVATE_HOST=10.0.0.2\nPUBLIC_HOST=\nPG_PORT=5432\nPOOLER_PORT=6432\n' > /etc/solopg.conf
F=/src/bin/solopg
C=/etc/solopg-backup.conf
t() { local d=$1; shift; "$@" || { echo "FAIL: $d"; exit 1; }; }
n() { local d=$1; shift; if "$@" >/dev/null 2>&1; then echo "FAIL: $d"; exit 1; fi; }
refuse() { local d=$1 m=$2 i=$3 o; shift 3; if o=$("$@" 2>&1 <<<"$i"); then echo "FAIL: $d: exited 0"; exit 1; fi; grep -q -- "$m" <<<"$o" || { echo "FAIL: $d: wrong message: $o"; exit 1; }; }
GOOD=$'S3_ENDPOINT=acct.r2.example.com\nS3_REGION=auto\nS3_BUCKET=my-backups\nS3_KEY=AKIA123\nS3_KEY_SECRET=se/cr+et=\nRETENTION_DAYS=14'
SUN="          - '00 01 \* \* 0 /pg/bin/pg-backup full'"
INCR="          - '00 01 \* \* 1-6 /pg/bin/pg-backup incr'"

echo "--- 1 show on a stock server"
out=$($F backup)
t "method is local" grep -qx 'METHOD=local' <<<"$out"
t "default retention and folder" [ "$(grep -c -x -e 'RETENTION_DAYS=14' -e 'S3_PATH=pgbackrest' -e 'S3_KEY_SECRET=' <<<"$out")" = 3 ]
t "schedule line" grep -q -P "^schedule\t00 01 \* \* \* /pg/bin/pg-backup full$" <<<"$out"
t "one schedule line, comment left out" [ "$(grep -c '^schedule' <<<"$out")" = 1 ]
t "no job yet" grep -qx 'job=none' <<<"$out"
t "info on one line" grep -qx 'info=\[{"name":"pg-meta","backup":\[\]}\]' <<<"$out"
refuse "an unknown action" "usage: solopg backup" "" $F backup later
refuse "passphrase before S3" "there is no passphrase" "" $F backup passphrase
t "log before any job" grep -q "no backup has been started" <<<"$($F backup log)"

echo "--- 2 s3 refuses bad values and changes nothing"
refuse "an unknown key" "unknown backup setting" "PIGSTY_HOME=/tmp" $F backup s3
refuse "the passphrase as input" "unknown backup setting" "$GOOD"$'\nCIPHER_PASS=mine' $F backup s3
refuse "an endpoint with a scheme" "endpoint must be a host name" "${GOOD/acct.r2/https://acct.r2}" $F backup s3
refuse "an address instead of a name" "endpoint must be a host name" "${GOOD/acct.r2.example.com/127.0.0.1}" $F backup s3
refuse "a name without a dot" "endpoint must be a host name" "${GOOD/acct.r2.example.com/localhost}" $F backup s3
refuse "a region with a quote" "region must be" "${GOOD/auto/au\'to}" $F backup s3
refuse "a bad bucket" "bucket name must be" "${GOOD/my-backups/My_Backups}" $F backup s3
refuse "a folder that climbs" "folder must be" "$GOOD"$'\nS3_PATH=../x' $F backup s3
refuse "an access key with a quote" "access key must be" "${GOOD/AKIA123/AK\'IA}" $F backup s3
refuse "a secret with a quote" "secret key is missing or has characters" "${GOOD/se\/cr+et=/se\'cret}" $F backup s3
refuse "no secret" "secret key is missing" "${GOOD/S3_KEY_SECRET=se\/cr+et=/S3_KEY=AKIA123}" $F backup s3
refuse "retention 0" "from 1 to 365" "${GOOD/=14/=0}" $F backup s3
refuse "retention 400" "from 1 to 365" "${GOOD/=14/=400}" $F backup s3
refuse "keys the bucket rejects" "could not list the bucket" "${GOOD/se\/cr+et=/wrong}" $F backup s3
t "the reason is passed on" grep -q "^\[039\]: HTTP request failed with 403" <<<"$($F backup s3 <<<"${GOOD/se\/cr+et=/wrong}" || true)"
touch /tmp/ls_files
refuse "a folder that holds files" "already holds files" "$GOOD" $F backup s3
rm /tmp/ls_files
t "pigsty.yml untouched by refusals" cmp pigsty.yml /src/test/fixtures/pigsty.yml
t "no settings file after refusals" [ ! -e $C ]
t "no playbook run after refusals" [ ! -e .calls ]

echo "--- 3 move to S3"
out=$($F backup s3 <<<"$GOOD")
t "keys reach pgbackrest by environment" [ "$(grep -c -x -e 'PGBACKREST_REPO1_S3_KEY_SECRET=se/cr+et=' -e 'PGBACKREST_REPO1_S3_KEY=AKIA123' -e 'PGBACKREST_REPO1_S3_BUCKET=my-backups' -e 'PGBACKREST_REPO1_PATH=/pgbackrest' -e 'PGBACKREST_REPO1_S3_ENDPOINT=acct.r2.example.com' /tmp/ls.env)" = 5 ]
n "keys in pgbackrest's arguments" grep -q -e AKIA123 -e 'se/cr' /tmp/ls.args
t "the stored config is not used for the listing" grep -q -- "--no-config" /tmp/ls.args
t "method set beside the cluster's lists" grep -qx "        pgbackrest_method: solopg" pigsty.yml
t "repository block at the same depth" grep -qx "        pgbackrest_repo:" pigsty.yml
t "repository named solopg" grep -qx "          solopg:" pigsty.yml
t "secret quoted in the block" grep -qx "            s3_key_secret: 'se/cr+et='" pigsty.yml
t "path has a leading slash" grep -qx "            path: '/pgbackrest'" pigsty.yml
t "retention by time" [ "$(grep -c -x -e '            retention_full_type: time' -e '            retention_full: 14' -e '            cipher_type: aes-256-cbc' pigsty.yml)" = 3 ]
t "full backup on Sunday" grep -qx "$SUN" pigsty.yml
t "incremental on the other days" grep -qx "$INCR" pigsty.yml
n "the daily full backup is still scheduled" grep -q "^ *- '00 01 \* \* \* /pg/bin/pg-backup full'" pigsty.yml
t "hba list still in place" grep -q "^        pg_hba_rules:" pigsty.yml
t "backup copy is the file from before" cmp pigsty.yml.solopg.bak /src/test/fixtures/pigsty.yml
t "playbook run once with the backup and crontab tags" [ "$(cat .calls)" = "-l pg-meta -t pg_backup,pg_crontab" ]
t "repository checked after the playbook" grep -q -- "--stanza=pg-meta check" /tmp/check.args
t "settings file is root-only" [ "$(stat -c '%U %a' $C)" = "root 600" ]
PASS=$(sed -n 's/^CIPHER_PASS=//p' $C)
t "passphrase generated" grep -qxE '[0-9a-f]{64}' <<<"$PASS"
t "passphrase in the block" grep -qx "            cipher_pass: '$PASS'" pigsty.yml
t "passphrase shown once" grep -qx "passphrase=$PASS" <<<"$out"
t "note about the local backups" grep -q "/pg/backup stay on this server" <<<"$out"
t "first full backup started" grep -q -- "--unit=solopg-backup .*/usr/local/bin/solopg backup --job" /tmp/sdrun
t "passphrase command" [ "$($F backup passphrase)" = "$PASS" ]
cp $C /root/conf.keep; sed -i "s/^CIPHER_PASS=.*/CIPHER_PASS=it's/" $C
refuse "a damaged settings file" "could not be read" "" $F backup
cp /root/conf.keep $C
out=$($F backup)
t "method is solopg" grep -qx 'METHOD=solopg' <<<"$out"
t "secret reported as set" grep -qx 'S3_KEY_SECRET=set' <<<"$out"
n "secret or passphrase in show" grep -q -e 'se/cr' -e "$PASS" <<<"$out"
t "no stray temp files" [ -z "$(find /etc -maxdepth 1 -name '.solopg-backup*')" ]

echo "--- 4 saving again keeps the passphrase, the secret and the folder's contents"
rm /tmp/sdrun; touch /tmp/ls_files
out=$($F backup s3 <<<$'S3_KEY=AKIA999\nRETENTION_DAYS=030')
n "passphrase shown again" grep -q '^passphrase=' <<<"$out"
t "passphrase kept" grep -qx "CIPHER_PASS=$PASS" $C
t "secret kept" grep -qx "            s3_key_secret: 'se/cr+et='" pigsty.yml
t "access key replaced" grep -qx "            s3_key: 'AKIA999'" pigsty.yml
t "retention replaced" grep -qx "            retention_full: 30" pigsty.yml
t "one repository block" [ "$(grep -c '^ *pgbackrest_repo:' pigsty.yml) $(grep -c '^ *s3_key:' pigsty.yml) $(grep -c '^ *pgbackrest_method:' pigsty.yml)" = "1 1 1" ]
t "schedule not doubled" [ "$(grep -c "pg-backup" pigsty.yml)" = 2 ]
n "a backup started for a settings change" test -e /tmp/sdrun
refuse "a new folder that holds files" "already holds files" "S3_PATH=other/place" $F backup s3
t "the refused folder is not saved" grep -qx "S3_PATH=pgbackrest" $C
rm /tmp/ls_files
out=$($F backup s3 <<<"S3_PATH=other/place")
t "new folder applied" grep -qx "            path: '/other/place'" pigsty.yml
sed -i "s/^\( *\)s3_region: .*/&\n\n\1# by hand/" pigsty.yml
$F backup s3 <<<"RETENTION_DAYS=7" >/dev/null
t "a hand-edited block is replaced whole" [ "$(grep -c '^ *pgbackrest_repo:' pigsty.yml) $(grep -c '^ *s3_key:' pigsty.yml) $(grep -c 'by hand' pigsty.yml)" = "1 1 0" ]
t "hba list survives the replacement" grep -q "^        pg_hba_rules:" pigsty.yml
t "backup started for the new folder" test -e /tmp/sdrun
n "local note on a move between folders" grep -q "/pg/backup" <<<"$out"
t "note about the old folder" grep -q "backups in the folder pgbackrest stay in the bucket" <<<"$out"
n "passphrase shown for the new folder" grep -q '^passphrase=' <<<"$out"

echo "--- 5 a failed check or playbook puts pigsty.yml back"
fresh
touch /tmp/check_fail_once
refuse "a repository that fails its check" "failed to apply, pigsty.yml was restored" "$GOOD" $F backup s3
t "pigsty.yml restored after the check" cmp pigsty.yml /src/test/fixtures/pigsty.yml
t "old config applied again" [ "$(wc -l < .calls)" = 2 ]
t "nothing saved after the check" [ ! -e $C ]
n "a backup started after the check" test -e /tmp/sdrun
touch /tmp/check_fail_once
t "warning that the folder may hold files" grep -q "may now hold files from this attempt" <<<"$($F backup s3 <<<"$GOOD" || true)"
touch .fail_once
refuse "a failing playbook" "failed to apply, pigsty.yml was restored" "$GOOD" $F backup s3
t "pigsty.yml restored after the playbook" cmp pigsty.yml /src/test/fixtures/pigsty.yml
t "no stray temp files after a failure" [ -z "$(find /etc -maxdepth 1 -name '.solopg-backup*')" ]

exec 8>.solopg.lock; flock 8
refuse "a change while another command holds pigsty.yml" "another Solopg command is changing pigsty.yml" "$GOOD" $F backup s3
t "pigsty.yml untouched while locked" cmp pigsty.yml /src/test/fixtures/pigsty.yml
exec 8>&-
echo "--- 6 repositories and schedules Solopg did not write"
fresh; sed -i 's/^\( *\)pg_hba_rules:.*/\1pgbackrest_method: minio\n&/' pigsty.yml; cp pigsty.yml /root/before.yml
refuse "another repository" "repository 'minio', set up outside Solopg" "$GOOD" $F backup s3
t "untouched with another repository" cmp pigsty.yml /root/before.yml
fresh; sed -i 's/^\( *\)pg_hba_rules:.*/\1pgbackrest_repo:\n\1  mine: { path: \/x }\n&/' pigsty.yml; cp pigsty.yml /root/before.yml
refuse "a repository list of the user's own" "already defines pgbackrest_repo" "$GOOD" $F backup s3
t "untouched with the user's list" cmp pigsty.yml /root/before.yml
fresh; sed -i "s|- '00 01 \* \* \* /pg/bin/pg-backup full'|- '30 03 * * * /pg/bin/pg-backup full'|" pigsty.yml
out=$($F backup s3 <<<"$GOOD")
t "custom schedule reported" grep -q "not Pigsty's daily default: left as it is" <<<"$out"
t "custom schedule kept" [ "$(grep -c 'pg-backup' pigsty.yml) $(grep -c "'30 03 \* \* \* /pg/bin/pg-backup full'" pigsty.yml)" = "1 1" ]
fresh; sed -i '/pg_crontab:/d; /pg-backup full/d' pigsty.yml
$F backup s3 <<<"$GOOD" >/dev/null
t "schedule added where there was none" [ "$(grep -A2 '^        pg_crontab:' pigsty.yml | tail -2)" = "$(printf '%s\n%s' "${SUN//\\/}" "${INCR//\\/}")" ]

echo "--- 7 back up now, the job and its log"
rm -f /tmp/sdrun
t "now starts the job" grep -q "full backup started" <<<"$($F backup now)"
t "job unit" grep -q -- "--unit=solopg-backup" /tmp/sdrun
touch /tmp/job_running
refuse "a second backup" "already running" "" $F backup now
t "running state" grep -qx 'job=running' <<<"$($F backup)"
rm /tmp/job_running; touch /tmp/sdrun_fail
refuse "a job that cannot start" "could not start the backup" "" $F backup now
rm /tmp/sdrun_fail
$F backup --job
t "job done" grep -qx 'job=done' <<<"$($F backup)"
t "log shows the backup" grep -q "pgbackrest full" <<<"$($F backup log)"
n "result line in the log output" grep -q '^result=' <<<"$($F backup log)"
touch /tmp/backup_fail
n "a failing backup exits 0" $F backup --job
t "job failed" grep -qx 'job=failed' <<<"$($F backup)"

echo "--- 8 questions on a terminal"
fresh
printf 'acct.r2.example.com\nauto\nmy-backups\n\nAKIA123\ntypedsecret\n\n' | script -qec "$F backup s3" /dev/null >/dev/null
t "typed secret stored" grep -qx "S3_KEY_SECRET=typedsecret" $C
t "defaults taken on blank answers" [ "$(grep -c -x -e 'S3_PATH=pgbackrest' -e 'RETENTION_DAYS=14' $C)" = 2 ]
echo "ALL PASSED"
