#!/usr/bin/env bash
# Builds Morse Memo and publishes it with Caddy in Docker.
# Usage: deploy/deploy.sh [user@server site.example.com]
set -euo pipefail
cd "$(dirname "$0")/.."

# Private settings for this site: see .env.example.
if [ -f .env.deploy.local ]; then . ./.env.deploy.local; fi
server=${1:-${DEPLOY_SERVER:?set DEPLOY_SERVER in .env.deploy.local, or pass user@server}}
site=${2:-${DEPLOY_SITE:?set DEPLOY_SITE in .env.deploy.local, or pass the domain}}
[[ $site =~ ^[a-z0-9.-]+$ ]] || { echo "Invalid domain: $site" >&2; exit 1; }
# This mode is what makes Vite use the name in .env.deploy.local.
npm run build -- --mode deploy
ssh "$server" 'mkdir -p /srv/morse-memo/next'
tar -C dist -cz . | ssh "$server" 'rm -rf /srv/morse-memo/next/* && tar -xz --no-same-owner -C /srv/morse-memo/next'
ssh "$server" 'cat > /srv/morse-memo/Caddyfile' < deploy/Caddyfile

ssh "$server" "SITE=$site bash -s" <<'REMOTE'
set -euo pipefail
cd /srv/morse-memo
chmod -R a+rX next Caddyfile
rm -rf previous
if [ -d site ]; then mv site previous; fi
mv next site
current=$(docker container inspect morse-memo --format '{{range .Config.Env}}{{println .}}{{end}}' 2>/dev/null | sed -n 's/^SITE_ADDRESS=//p' || true)
if [ -n "$current" ] && [ "$current" != "$SITE" ]; then
  # A new domain needs a new container. Certificates live in a volume, so they're kept.
  docker rm -f morse-memo >/dev/null
  current=
fi
if [ -n "$current" ]; then
  docker exec morse-memo caddy reload --config /srv/Caddyfile
else
  docker run -d --name morse-memo --restart unless-stopped \
    -p 80:80 -p 443:443 -e "SITE_ADDRESS=$SITE" \
    -v /srv/morse-memo:/srv:ro -v morse-memo-certs:/data -v morse-memo-config:/config \
    --memory 192m --cpus 0.5 --cap-drop ALL --cap-add NET_BIND_SERVICE \
    --security-opt no-new-privileges --log-opt max-size=5m --log-opt max-file=3 \
    caddy:2-alpine caddy run --config /srv/Caddyfile
fi
REMOTE
echo "Published to https://$site"
