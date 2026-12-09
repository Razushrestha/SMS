#!/usr/bin/env bash
set -euo pipefail
APP=/var/www/nepatronix-sms
IP=104.207.86.79
REPO=https://github.com/Razushrestha/SMS.git

if [[ $EUID -ne 0 ]]; then
  echo "Run as root"
  exit 1
fi

command -v node >/dev/null
command -v npm >/dev/null
command -v git >/dev/null
command -v psql >/dev/null

id nepatronix >/dev/null 2>&1 || useradd -r -m -d "$APP" -s /bin/bash nepatronix

DB_PASS=$(openssl rand -hex 16)
ADMIN_PASS=$(openssl rand -hex 12)

if sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='nepatronix'" | grep -q 1; then
  sudo -u postgres psql -c "ALTER USER nepatronix WITH PASSWORD '${DB_PASS}';"
else
  sudo -u postgres psql -c "CREATE USER nepatronix WITH PASSWORD '${DB_PASS}';"
fi
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='nepatronix'" | grep -q 1; then
  sudo -u postgres psql -c "CREATE DATABASE nepatronix OWNER nepatronix;"
fi

if [[ -d $APP/.git ]]; then
  git -C "$APP" fetch origin
  git -C "$APP" reset --hard origin/main
else
  mkdir -p "$APP"
  if [[ -n "$(ls -A "$APP" 2>/dev/null || true)" ]]; then
    find "$APP" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
  fi
  git clone "$REPO" "$APP"
fi

umask 077
cat > "$APP/.env" <<EOF
NODE_ENV=production
COOKIE_SECURE=0
TRUST_PROXY=0
API_HOST=0.0.0.0
API_PORT=3031
WEB_ORIGIN=http://${IP}:3030,http://sms.meroauction.com:3030,http://server1.meroauction.com:3030
NEXT_PUBLIC_API_URL=same
API_PROXY_URL=http://127.0.0.1:3031
NEXT_PUBLIC_SUPPORT_EMAIL=support@meroauction.com
PLATFORM_ADMIN_EMAIL=platform@meroauction.com
PLATFORM_ADMIN_PASSWORD=${ADMIN_PASS}
POSTGRES_USER=nepatronix
POSTGRES_DB=nepatronix
POSTGRES_PASSWORD=${DB_PASS}
DATABASE_URL=postgresql://nepatronix:${DB_PASS}@127.0.0.1:5432/nepatronix
DATABASE_URL_UNPOOLED=postgresql://nepatronix:${DB_PASS}@127.0.0.1:5432/nepatronix
EOF
chmod 600 "$APP/.env"
chown -R nepatronix:nepatronix "$APP"

cd "$APP"
sudo -u nepatronix npm ci
sudo -u nepatronix npm run db:migrate
sudo -u nepatronix npm run build

cp "$APP/deploy/nepatronix-api.service" /etc/systemd/system/
cp "$APP/deploy/nepatronix-web.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable nepatronix-api nepatronix-web
systemctl restart nepatronix-api nepatronix-web

if command -v firewall-cmd >/dev/null && systemctl is-active --quiet firewalld; then
  firewall-cmd --permanent --add-port=3030/tcp
  firewall-cmd --permanent --add-port=3031/tcp
  firewall-cmd --reload
fi

sleep 3
systemctl --no-pager --full status nepatronix-api nepatronix-web || true
curl -sS "http://127.0.0.1:3031/api/health" || true
echo
curl -sS "http://127.0.0.1:3031/api/ready" || true
echo

umask 077
cat > /root/nepatronix-sms-credentials.txt <<EOF
Web:      http://${IP}:3030
API:      http://${IP}:3031
Health:   http://${IP}:3031/api/health
Platform: http://${IP}:3030/platform
Email:    platform@meroauction.com
Password: ${ADMIN_PASS}
EOF
chmod 600 /root/nepatronix-sms-credentials.txt
echo "Wrote /root/nepatronix-sms-credentials.txt"
cat /root/nepatronix-sms-credentials.txt
