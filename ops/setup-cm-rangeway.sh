#!/bin/bash
# One-time setup for cm.rangeway.co on the Rangeway VPS. Run as root:
#   curl -fsSL https://raw.githubusercontent.com/Rangeway/current-mile-group/cm-network/ops/setup-cm-rangeway.sh | sudo bash
# Safe to re-run. Touches only cm.rangeway.co files; other sites are unchanged.
set -euo pipefail

REPO_RAW=https://raw.githubusercontent.com/Rangeway/current-mile-group/cm-network

mkdir -p /var/www/cm-rangeway /var/lib/cm-rangeway

# Pull-deploy: poll the deploy-cm branch and sync it into the web root.
cat > /usr/local/bin/cm-rangeway-pull-deploy <<'SCRIPT'
#!/bin/bash
set -euo pipefail
REPO=https://github.com/Rangeway/current-mile-group.git
BRANCH=deploy-cm
SRC=/var/lib/cm-rangeway/src
DEST=/var/www/cm-rangeway
STAMP=/var/lib/cm-rangeway/deployed
if [ ! -d "$SRC/.git" ]; then git clone -q --depth 1 -b "$BRANCH" "$REPO" "$SRC"; fi
git -C "$SRC" fetch -q --depth 1 origin "$BRANCH"
NEW=$(git -C "$SRC" rev-parse FETCH_HEAD)
[ "$NEW" = "$(cat "$STAMP" 2>/dev/null || true)" ] && exit 0
git -C "$SRC" reset -q --hard FETCH_HEAD
rsync -a --delete --exclude .git "$SRC"/ "$DEST"/
echo "$NEW" > "$STAMP"
logger -t cm-rangeway-deploy "deployed $NEW"
SCRIPT
chmod 755 /usr/local/bin/cm-rangeway-pull-deploy

cat > /etc/systemd/system/cm-rangeway-deploy.service <<'UNIT'
[Unit]
Description=Pull-deploy cm.rangeway.co from deploy-cm
[Service]
Type=oneshot
ExecStart=/usr/local/bin/cm-rangeway-pull-deploy
UNIT
cat > /etc/systemd/system/cm-rangeway-deploy.timer <<'UNIT'
[Unit]
Description=Poll deploy-cm for cm.rangeway.co every 2 minutes
[Timer]
OnBootSec=1min
OnUnitActiveSec=2min
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now cm-rangeway-deploy.timer
/usr/local/bin/cm-rangeway-pull-deploy

# Nginx site, then a Let's Encrypt certificate with HTTP to HTTPS redirect.
if [ ! -f /etc/nginx/sites-available/cm-rangeway.conf ]; then
  curl -fsSL "$REPO_RAW/ops/nginx/cm-rangeway.conf" -o /etc/nginx/sites-available/cm-rangeway.conf
  ln -sf /etc/nginx/sites-available/cm-rangeway.conf /etc/nginx/sites-enabled/cm-rangeway.conf
fi
nginx -t
systemctl reload nginx
certbot --nginx -d cm.rangeway.co --non-interactive --redirect --keep-until-expiring
nginx -t && systemctl reload nginx

echo "cm.rangeway.co is set up. Deployed: $(cat /var/lib/cm-rangeway/deployed)"
