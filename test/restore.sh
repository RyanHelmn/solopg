set -e
[ -f /.dockerenv ] || { echo "refusing to run outside a container: this test overwrites system files"; exit 1; }
cd /tmp
printf '#!/bin/bash\nshift 2; exec "$@"\n' > /usr/bin/sudo; chmod +x /usr/bin/sudo
stub() { { echo '#!/bin/bash'; cat; } > "$1"; chmod +x "$1"; }
stub /usr/local/bin/pgbackrest <<'S'
case " $* " in
  *" check "*) echo check >> /tmp/order; [ ! -e /tmp/check_fail ] ;;
  *" info "*) cat /tmp/info ;;
esac
S
stub /usr/local/bin/systemctl <<'S'
[ "$1" = is-active ] && [ -e /tmp/job_running ]
S
mkdir -p /usr/pgsql/bin /root/pigsty /pg/data /pg/tmp
stub /usr/pgsql/bin/psql <<'S'
case "$*" in
  *txid_current*) echo txid >> /tmp/order ;;
  *pg_is_in_recovery*) if [ -e /tmp/pg_down ]; then exit 2; fi; if [ -e /tmp/busy ]; then b=$(cat /tmp/busy); echo $((b + 1)) > /tmp/busy; [ "$b" -ge 8 ] || exit 2; fi; n=$(cat /tmp/polls 2>/dev/null || echo 0); echo $((n + 1)) > /tmp/polls; if [ "$n" -lt 1 ]; then echo t; else echo f; fi ;;
esac
S
stub /usr/pgsql/bin/pg_ctl <<'S'
[ ! -e /tmp/pg_down ] || exit 3
S
stub /usr/pgsql/bin/pg_controldata <<'S'
if [ -e /tmp/promoted ]; then echo "Database cluster state:               $(cat /tmp/promoted)"; else echo "Database cluster state:               in archive recovery"; fi
S
stub /usr/local/bin/sleep <<'S'
:
S
cd /root/pigsty
stub pgsql-pitr.yml <<'S'
echo "$*" >> .calls; echo "playbook $4" >> /tmp/order
[ -e /pg/tmp/recovery.log ] && echo stale >> .calls
[ ! -e ".fail_$4" ]
S
stub pgsql.yml <<'S'
echo "rules $*" >> /tmp/order
[ ! -e .fail_rules ]
S
NOW=$(date +%s)
info() { printf '[{"name":"pg-meta","backup":[{"error":true,"timestamp":{"start":1,"stop":2}},\n{"error":false,"timestamp":{"start":%s,"stop":%s}},{"error":false,"timestamp":{"start":%s,"stop":%s}}]}]\n' $((NOW - 7300)) $((NOW - 7200)) $((NOW - 600)) $((NOW - 500)) > /tmp/info; }
fresh() { rm -f .calls /tmp/order /tmp/polls /tmp/pg_down /tmp/busy /tmp/promoted /tmp/check_fail /tmp/job_running .fail_* /var/lib/solopg/restore.log; rm -rf /pg/data-backup; touch /pg/tmp/recovery.log; info; }
fresh
printf 'PIGSTY_HOME=/root/pigsty\nCLUSTER=pg-meta\nPRIVATE_HOST=10.0.0.2\nPUBLIC_HOST=\nPG_PORT=5432\nPOOLER_PORT=6432\n' > /etc/solopg.conf
F=/src/bin/solopg
t() { local d=$1; shift; "$@" || { echo "FAIL: $d"; exit 1; }; }
n() { local d=$1; shift; if "$@" >/dev/null 2>&1; then echo "FAIL: $d"; exit 1; fi; }
refuse() { local d=$1 m=$2 o; shift 2; if o=$("$@" 2>&1 </dev/null); then echo "FAIL: $d: exited 0"; exit 1; fi; grep -q -- "$m" <<<"$o" || { echo "FAIL: $d: wrong message: $o"; exit 1; }; [ ! -e .calls ] || { echo "FAIL: $d: the playbook ran"; exit 1; }; }
at() { date -u -d "@$1" '+%Y-%m-%d %H:%M:%S'; }
OK=$(at $((NOW - 3600)))

echo "--- 1 refusals change nothing"
refuse "no time" "usage: solopg restore" $F restore --all
refuse "an unknown option" "usage: solopg restore" $F restore --all --time "$OK" --force
refuse "a time with a zone" "usage: solopg restore" $F restore --all --time "$OK+02" --yes
refuse "a time with a quote" "usage: solopg restore" $F restore --all --time "2026-01-01 10:00\"" --yes
refuse "a date that does not exist" "not a real date" $F restore --all --time "2026-13-45 10:00:00" --yes
refuse "a time before the oldest good backup" "earliest time you can restore to is just after $(at $((NOW - 7200)))" $F restore --all --time "$(at $((NOW - 9000)))" --yes
refuse "a time in the future" "is in the future" $F restore --all --time "$(at $((NOW + 3600)))" --yes
refuse "no confirmation without a terminal" "no terminal to confirm on" setsid $F restore --all --time "$OK"
touch /tmp/job_running
refuse "a restore during a backup" "a backup is running" $F restore --all --time "$OK" --yes
rm /tmp/job_running
echo '[{"name":"pg-meta","backup":[]}]' > /tmp/info
refuse "no backups" "no successful backup" $F restore --all --time "$OK" --yes
info
exec 8>.solopg.lock; flock 8
refuse "a restore while another command holds pigsty.yml" "another Solopg command is changing pigsty.yml" $F restore --all --time "$OK" --yes
exec 8>&-
stub /usr/local/bin/df <<'S'
printf 'Filesystem 1024-blocks Used Available Capacity Mounted on\n/dev/sda1 100 100 0 100%% /\n'
S
refuse "no room for the current data" "not enough room" $F restore --all --time "$OK" --yes

echo "--- 2 a restore"
out=$($F restore --all --time "$OK" --discard --yes)
t "no room is fine with --discard" grep -q "restored: every database is back" <<<"$out"
t "discard passes backup false" grep -q '"backup":false' .calls
n "a kept copy is mentioned with --discard" grep -q "data-backup" <<<"$out"
rm /usr/local/bin/df; fresh
out=$($F restore --all --time "${OK%:*}" --yes)
t "seconds filled in, UTC, promote, current data kept" grep -qxF -- "-l pg-meta -t down,pitr -e {\"pg_pitr\":{\"time\":\"${OK%:*}:00+00\",\"action\":\"promote\",\"backup\":true}}" .calls
t "second half after the promotion" [ "$(sed -n 2p .calls | cut -d' ' -f1-4)" = "-l pg-meta -t up" ]
t "a commit and an archive check before PostgreSQL stops, the two halves, then the access rules" [ "$(tr '\n' ' ' < /tmp/order)" = "txid check playbook down,pitr playbook up rules -l pg-meta -t pg_hba,pg_reload " ]
n "the old recovery log was left for Pigsty to match" grep -q stale .calls
t "waited while still replaying" [ "$(cat /tmp/polls)" -ge 2 ]
t "says where the old data is" grep -q "/pg/data-backup: delete it when" <<<"$out"
t "suggests a backup" grep -q "solopg backup now" <<<"$out"
t "log is root-only" [ "$(stat -c '%a' /var/lib/solopg)" = 700 ]

fresh; echo 0 > /tmp/busy
t "refused connections while PostgreSQL is still running are waited out" grep -q "^restored:" <<<"$($F restore --all --time "$OK" --yes)"
echo "--- 3 failures"
fresh; touch .fail_up
out=$($F restore --all --time "$OK" --yes || true)
t "a failed start after the replay says the data is restored" grep -q "is already back to $OK UTC" <<<"$out"
n "and offers to put the old data back over the new history" grep -q "To put it back" <<<"$out"
fresh; touch .fail_rules
out=$($F restore --all --time "$OK" --yes || true)
t "access rules that cannot be re-applied are reported" grep -q "access rules could not be re-applied" <<<"$out"
n "and the restore is called a success" grep -q "^restored:" <<<"$out"
fresh; touch /tmp/check_fail
t "a server that is down is still restored" grep -q "could not archive the latest changes" <<<"$($F restore --all --time "$OK" --yes)"
fresh; touch .fail_down,pitr; mkdir /pg/data-backup
out=$($F restore --all --time "$OK" --yes || true)
t "a failed copy says so" grep -q "the restore failed" <<<"$out"
t "an older copy is not offered as the data from before" grep -q "the data in /pg/data was not moved" <<<"$out"
n "the put-it-back steps are printed for an older copy" grep -q "To put it back" <<<"$out"
t "the second half is not run" [ "$(wc -l < .calls)" = 1 ]
n "a failed restore exits 0" $F restore --all --time "$OK" --yes
fresh
stub pgsql-pitr.yml <<'S'
echo "$*" >> .calls; [ "$4" != down,pitr ] || { touch /tmp/pg_down; [[ "$*" != *'"backup":true'* ]] || { mv /pg/data /pg/data-backup; mkdir /pg/data; }; }
S
out=$($F restore --all --time "$OK" --yes || true)
t "PostgreSQL stopping short of the target is caught" grep -q "PostgreSQL stopped before it reached" <<<"$out"
t "and says how to put the moved data back" grep -qF "mv /pg/data-backup /pg/data && (cd /root/pigsty && ./pgsql-pitr.yml -l pg-meta -t up -e '{\"pg_pitr\":{}}')" <<<"$out"
t "Patroni is not started on half-replayed data" [ "$(wc -l < .calls)" = 1 ]
fresh
stub pgsql-pitr.yml <<'S'
echo "$*" >> .calls; mv /pg/data /pg/data-backup; mkdir /pg/data; kill -TERM $PPID
S
out=$($F restore --all --time "$OK" --yes || true)
t "an interrupted restore says so" grep -q "the restore was interrupted" <<<"$out"
t "and offers the old data while the copy is not promoted" grep -q "To put it back" <<<"$out"
t "nothing more is run after the interrupt" [ "$(wc -l < .calls)" = 1 ]
fresh; echo "shut down in recovery" > /tmp/promoted
t "a copy stopped while still replaying is not taken as promoted" grep -q "To put it back" <<<"$($F restore --all --time "$OK" --yes || true)"
fresh; echo "shut down" > /tmp/promoted
n "the old data is offered for a promoted copy that has shut down" grep -q "To put it back" <<<"$($F restore --all --time "$OK" --yes || true)"
fresh; echo "in production" > /tmp/promoted
out=$($F restore --all --time "$OK" --yes || true)
n "the old data is offered once the copy has been promoted" grep -q "To put it back" <<<"$out"
t "it says the data is already restored" grep -q "is already back to $OK UTC" <<<"$out"
fresh
stub pgsql-pitr.yml <<'S'
exit 1
S
t "a failure with --discard says the old data may be gone" grep -q "may already be overwritten" <<<"$($F restore --all --time "$OK" --discard --yes || true)"
echo "ALL PASSED"
