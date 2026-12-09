#!/bin/bash
set -euo pipefail
REPO=RyanHelmn/solopg
DEST=/opt/solopg
CONF=/etc/solopg.conf
[ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }
SRC=$(dirname "$(readlink -f "${BASH_SOURCE[0]:-/nonexistent}")")
if [ ! -f "$SRC/bin/solopg" ]; then
  SRC=$(mktemp -d)
  trap 'rm -rf "${SRC:?}"' EXIT
  TAG=$(curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" 2>/dev/null | sed -n 's/.*"tag_name": *"\([A-Za-z0-9._-]*\)".*/\1/p' | head -1 || true)
  REF=${TAG:+tags/$TAG}
  curl -fsSL "https://github.com/$REPO/archive/refs/${REF:-heads/main}.tar.gz" | tar -xz --strip-components=1 -C "$SRC"
  echo "${TAG:-main}" > "$SRC/VERSION"
  if [ -n "$TAG" ]; then bash "$SRC/install.sh"; exit; fi
fi

if bash "$SRC/bin/detect" >/dev/null 2>&1; then
  echo "Pigsty found"
elif [ -f "$HOME/pigsty/pigsty.yml" ] && [ ! -e /pg/data/PG_VERSION ]; then
  echo "A Pigsty install was started in $HOME/pigsty and did not finish: run 'cd $HOME/pigsty && ./bootstrap && ./configure && ./deploy.yml' from the step that failed, then re-run install.sh. Nothing changed."
  exit 1
elif id postgres >/dev/null 2>&1 || [ -e /usr/pgsql ] || [ -n "$(pg_lsclusters 2>/dev/null || true)" ] || pgrep -x postgres >/dev/null 2>&1; then
  echo "PostgreSQL is on this server but Pigsty was not found (or is not running). Solopg only works on a Pigsty server. Nothing changed."
  exit 1
else
  echo "Neither PostgreSQL nor Pigsty is on this server."
  echo "This will install the latest Pigsty (curl -fsSL https://repo.pigsty.io/get | bash, then bootstrap, configure and deploy in ~/pigsty)."
  ( : </dev/tty ) 2>/dev/null || { echo "no terminal to confirm on: nothing changed"; exit 1; }
  read -rp "Install Pigsty now? [y/N]: " a </dev/tty
  [ "$a" = y ] || { echo "not confirmed: nothing changed"; exit 1; }
  IP=$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for (i = 1; i < NF; i++) if ($i == "src") { print $(i+1); exit }}' || true)
  curl -fsSL https://repo.pigsty.io/get | bash || { echo "could not download Pigsty: nothing else changed"; exit 1; }
  cd "$HOME/pigsty" || { echo "$HOME/pigsty is missing after the Pigsty download"; exit 1; }
  ./bootstrap </dev/null || { echo "Pigsty bootstrap failed: see the output above, then re-run install.sh"; exit 1; }
  ./configure -n -g ${IP:+-i "$IP"} </dev/null || { echo "Pigsty configure failed: see the output above, then re-run install.sh"; exit 1; }
  ./deploy.yml </dev/null || { echo "Pigsty deploy failed: see the output above, then re-run install.sh"; exit 1; }
  cd /
  bash "$SRC/bin/detect" >/dev/null 2>&1 || { echo "Pigsty was installed but Solopg cannot find it: run 'bash $SRC/bin/detect' to see why"; exit 1; }
fi

mkdir -p "$DEST"
rm -rf "$DEST/bin.new"
cp -R "$SRC/bin" "$DEST/bin.new"
chmod +x "$DEST"/bin.new/*
rm -rf "${DEST:?}/bin"
mv "$DEST/bin.new" "$DEST/bin"
ln -sf "$DEST/bin/solopg" /usr/local/bin/solopg
cp "$SRC/VERSION" "$DEST/VERSION" 2>/dev/null || echo dev > "$DEST/VERSION"

grep -qs '^WEB_PORT=' $CONF || /usr/local/bin/solopg init
for k in DASHBOARD_HOST DASHBOARD_EMAIL; do grep -q "^$k=" $CONF || echo "$k=" >> $CONF; done
/usr/local/bin/solopg setup-pooler || { echo "solopg setup-pooler failed: see above, fix it and re-run install.sh"; exit 1; }
if [ -n "$(sed -n 's/^PUBLIC_HOST=//p' $CONF)" ] && [ ! -f /etc/solopg-tls/server.crt ] && ( : </dev/tty ) 2>/dev/null; then
  /usr/local/bin/solopg setup-public || { echo "solopg setup-public failed: see above, fix it and re-run install.sh"; exit 1; }
fi
bash "$DEST/bin/app-setup" "$SRC"
if [ -n "$(sed -n 's/^DASHBOARD_HOST=//p' $CONF)" ]; then
  /usr/local/bin/solopg setup-dashboard || { echo "solopg setup-dashboard failed: see above, fix it and re-run install.sh"; exit 1; }
fi
echo
HOST=$(sed -n 's/^DASHBOARD_HOST=//p' $CONF)
WEB=$(sed -n 's/^WEB_PORT=//p' $CONF)
if [[ "$HOST" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]]; then
  echo "Open the dashboard at http://$HOST"
elif [ -n "$HOST" ]; then
  echo "Open the dashboard at https://$HOST"
else
  echo "Open the dashboard at http://localhost:$WEB"
  echo "From your own machine: ssh -L $WEB:127.0.0.1:$WEB root@<this-server>"
fi
if ! (. "$DEST/bin/lib"; account_exists); then /usr/local/bin/solopg setup-code; fi
