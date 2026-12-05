#!/usr/bin/env bash
# Writes the nginx sites for one Lalibela Wonders environment: each public host to its service's port on 127.0.0.1,
# behind HTTPS (BranaPay's --domain/--suffix pattern). Run on the server and install the output:
#
#   Production: lalibelawonderstours.com (+ www), portal., shop., media., files.
#   bash scripts/deploy/nginx-sites.sh --domain lalibelawonderstours.com --ports 68 --www --cert-name lw-prod \
#        > /etc/nginx/conf.d/lalibela-wonders.conf
#   Test: test., portal-test., shop-test., media-test., files-test.
#   bash scripts/deploy/nginx-sites.sh --domain lalibelawonderstours.com --suffix -test --ports 68 --cert-name lw-test \
#        --basic-auth /etc/nginx/lalibela-test.htpasswd > /etc/nginx/conf.d/lalibela-wonders-test.conf
#   install -m 644 scripts/deploy/lalibela-proxy.conf /etc/nginx/lalibela-proxy.conf
#   nginx -t && systemctl reload nginx
#
# --domain     the registered domain. Without --suffix the tours site is the domain itself; with it, the suffix's word
#              (-test: test.<domain>). The others are portal, shop, media and files, each followed by the suffix.
# --suffix     added to each host's first label: -test gives portal-test.<domain> (default: none, production)
# --ports      the first two digits of the environment's host ports: 68 for 6803-6808
# --www        also redirect www.<domain> to <domain> (production)
# --only-from  serve only these networks (repeatable), such as a VPN's: everyone else gets 403
# --basic-auth an htpasswd file: the public sites (tours, shop, media) ask for a name and password, so test is never
#              seen or indexed by outsiders (htpasswd -c /etc/nginx/lalibela-test.htpasswd preview). The portal keeps
#              its own sign-in, and files. stays open: pictures are only reachable by their unguessable addresses.
# --certs      where each host's certificate lives, as <certs>/<host>/fullchain.pem (default /etc/letsencrypt/live)
# --cert-name  one certificate for every host, in <certs>/<cert-name>/
# --nginx      the nginx version the sites are for (default: the one installed, else 1.25.1)
#
# The API has no public host: the apps' servers reach it inside Docker, and the portal passes staff requests on.
# Scripts that need it (the content imports) use an SSH tunnel to 127.0.0.1:<ports>02 (docs/standards/docker-and-deployment.md).
set -euo pipefail

domain="" suffix="" prefix="" www=no certs="/etc/letsencrypt/live" cert_name="" nginx_version="" basic_auth="" only=()
while [ $# -gt 0 ]; do
  case "$1" in
    --domain) domain="$2"; shift 2 ;;
    --suffix) suffix="$2"; shift 2 ;;
    --ports) prefix="$2"; shift 2 ;;
    --www) www=yes; shift ;;
    --only-from) only+=("$2"); shift 2 ;;
    --basic-auth) basic_auth="$2"; shift 2 ;;
    --certs) certs="$2"; shift 2 ;;
    --cert-name) cert_name="$2"; shift 2 ;;
    --nginx) nginx_version="$2"; shift 2 ;;
    *) echo "Unknown option $1" >&2; exit 1 ;;
  esac
done
[ -n "$domain" ] && [[ "$prefix" =~ ^[0-9]{2}$ ]] && [[ "$suffix" =~ ^(-[a-z0-9]+)?$ ]] || {
  echo "Usage: nginx-sites.sh --domain <domain> [--suffix -test] --ports 68 [--www] [--basic-auth <file>] [--only-from <cidr>]..." >&2; exit 1; }

# nginx 1.25.1 takes "http2 on;" and warns about the older "listen ... http2", which earlier versions need.
if [ -z "$nginx_version" ]; then
  nginx_version="$( (nginx -v 2>&1 || true) | sed -nE 's|.*nginx/([0-9]+\.[0-9]+\.[0-9]+).*|\1|p')"
  nginx_version="${nginx_version:-1.25.1}"
fi
if [ "$(printf '%s\n1.25.1\n' "$nginx_version" | sort -V | head -n 1)" = "1.25.1" ]; then
  listen_ssl="listen 443 ssl;
    listen [::]:443 ssl;
    http2 on;"
else
  listen_ssl="listen 443 ssl http2;
    listen [::]:443 ssl http2;"
fi

# Brotli needs nginx's brotli module (Debian/Ubuntu: libnginx-mod-http-brotli-filter); without it, gzip only.
types="text/plain text/css text/xml text/javascript application/javascript application/json application/xml application/rss+xml application/manifest+json image/svg+xml"
compression="gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 5;
    gzip_min_length 1024;
    gzip_types ${types};"
if ls /etc/nginx/modules-enabled/*brotli* >/dev/null 2>&1 || (nginx -V 2>&1 | grep -q brotli); then
  compression="${compression}
    brotli on;
    brotli_comp_level 5;
    brotli_types ${types};"
fi

web_host="${domain}"
[ -n "$suffix" ] && web_host="${suffix#-}.${domain}"

# host, port (last two digits), body limit, kind (public, portal, files), what it is
sites=(
  "${web_host} 03 1m public Tours site"
  "shop${suffix}.${domain} 04 1m public Shop"
  "media${suffix}.${domain} 05 1m public Media and stories"
  "portal${suffix}.${domain} 06 22m portal Portal (staff): uploads pass through it to the API, up to 20 MB"
  "files${suffix}.${domain} 08 1m files Pictures: the API on its files port, which answers only /v/ (read only) here"
)

allow_block() {
  local indent="$1"; shift
  [ $# -eq 0 ] && return
  for cidr in "$@"; do echo "${indent}allow ${cidr};"; done
  echo "${indent}deny all;"
}

tls() {
  local dir="${cert_name:-$1}"
  printf '    ssl_certificate     %s/%s/fullchain.pem;\n' "$certs" "$dir"
  printf '    ssl_certificate_key %s/%s/privkey.pem;\n' "$certs" "$dir"
  printf '    ssl_protocols TLSv1.2 TLSv1.3;\n'
  printf '    ssl_session_cache shared:LalibelaSSL:10m;\n'
  printf "    # The one HSTS header (lalibela-proxy.conf drops the apps' own).\n"
  printf '    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains" always;\n'
  printf '    server_tokens off;\n'
}

plain_http() {
  printf 'server {\n    listen 80;\n    listen [::]:80;\n    server_name %s;\n' "$1"
  printf '    # certbot proves and renews over plain HTTP; everything else moves to HTTPS.\n'
  printf '    location /.well-known/acme-challenge/ { root /var/www/certbot; }\n'
  printf '    location / { return 301 https://%s$request_uri; }\n}\n\n' "$2"
}

printf '# Lalibela Wonders sites for %s%s, written by scripts/deploy/nginx-sites.sh. Regenerate rather than edit.\n' "$domain" "${suffix:+ ($suffix)}"
printf '# Each host proxies to its service on 127.0.0.1:%sxx, where docker-compose.prod.yml publishes it.\n\n' "$prefix"

for site in "${sites[@]}"; do
  read -r host port body kind about <<<"$site"
  printf '# %s\n' "$about"
  plain_http "$host" '$host'
  printf 'server {\n    %s\n    server_name %s;\n' "$listen_ssl" "$host"
  tls "$host"
  allow_block "    " ${only[@]+"${only[@]}"}

  if [ "$kind" = files ]; then
    # Pictures never change once stored (a new version gets a new address), so only reading is allowed.
    printf '    location / {\n        limit_except GET HEAD { deny all; }\n'
    printf '        proxy_pass http://127.0.0.1:%s%s;\n        include /etc/nginx/lalibela-proxy.conf;\n    }\n}\n\n' "$prefix" "$port"
    continue
  fi

  printf '    %s\n' "$compression"
  printf '    client_max_body_size %s;\n\n' "$body"
  if [ "$kind" = public ]; then
    if [ -n "$basic_auth" ]; then
      printf '    # Test: a name and password for people; the worker reaches the sites directly, not through here.\n'
      printf '    auth_basic "Lalibela Wonders test";\n    auth_basic_user_file %s;\n\n' "$basic_auth"
    fi
    printf '    # The worker refreshes cached pages over the internal network; from outside the route does not exist\n'
    printf '    # (docs/standards/revalidation.md).\n'
    printf '    location = /api/revalidate { return 404; }\n\n'
  fi
  printf '    location / {\n        proxy_pass http://127.0.0.1:%s%s;\n        include /etc/nginx/lalibela-proxy.conf;\n    }\n}\n\n' "$prefix" "$port"
done

if [ "$www" = yes ] && [ -z "$suffix" ]; then
  printf '# www.%s: redirects to %s\n' "$domain" "$domain"
  plain_http "www.${domain}" "$domain"
  printf 'server {\n    %s\n    server_name www.%s;\n' "$listen_ssl" "$domain"
  tls "www.${domain}"
  printf '    return 301 https://%s$request_uri;\n}\n' "$domain"
fi
