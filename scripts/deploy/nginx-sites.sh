#!/usr/bin/env bash
# Writes the nginx sites for one Lalibela Wonders environment: each public host to its service's port on
# 127.0.0.1, behind HTTPS (adapted from BranaPay's). Run on the server and install the output:
#
#   bash scripts/deploy/nginx-sites.sh --base lalibelawonderstours.com --ports 68 --www > /etc/nginx/conf.d/lalibela-wonders.conf
#   bash scripts/deploy/nginx-sites.sh --base staging.lalibelawonderstours.com --ports 68 \
#        > /etc/nginx/conf.d/lalibela-wonders-test.conf
#   install -m 644 scripts/deploy/lalibela-proxy.conf /etc/nginx/lalibela-proxy.conf
#   nginx -t && systemctl reload nginx
#
# --base       the tours site's host; the others are api., shop., media. and admin. under it
#              (production: lalibelawonderstours.com; test: staging.lalibelawonderstours.com)
# --ports      the first two digits of the environment's host ports: 68 for 6802-6806
# --www        also redirect www.<base> to <base> (production)
# --only-from  serve only these networks (repeatable), such as a VPN's for test: everyone else gets 403
# --basic-auth an htpasswd file: the public sites (tours, shop, media) ask for a name and password, so test is never
#              seen or indexed by outsiders (test: htpasswd -c /etc/nginx/lalibela-test.htpasswd preview). The API and
#              admin stay open: the admin has its own sign-in, and the browser apps call the API directly.
# --certs      where each host's certificate lives, as <certs>/<host>/fullchain.pem (default /etc/letsencrypt/live)
# --cert-name  one certificate for every host, in <certs>/<cert-name>/
# --nginx      the nginx version the sites are for (default: the one installed, else 1.25.1)
# Images (img.) are served by Cloudflare R2, not here (ADR 0014).
set -euo pipefail

base="" prefix="" www=no certs="/etc/letsencrypt/live" cert_name="" nginx_version="" basic_auth="" only=()
while [ $# -gt 0 ]; do
  case "$1" in
    --base) base="$2"; shift 2 ;;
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
[ -n "$base" ] && [[ "$prefix" =~ ^[0-9]{2}$ ]] || { echo "Usage: nginx-sites.sh --base <host> --ports 68 [--www] [--only-from <cidr>]..." >&2; exit 1; }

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

# host, port (last two digits), body limit, public app (yes/no), what it is
sites=(
  "${base} 03 1m yes Tours site"
  "api.${base} 02 22m no API: images are uploaded through it, up to 20 MB"
  "shop.${base} 04 1m yes Shop"
  "media.${base} 05 1m yes Media and stories"
  "admin.${base} 06 22m no Admin: uploads pass through it to the API"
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
  printf "    # The one HSTS header (lalibela-proxy.conf drops the apps' own): two years, every subdomain HTTPS-only.\n"
  printf '    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains" always;\n'
  printf '    server_tokens off;\n'
}

plain_http() {
  printf 'server {\n    listen 80;\n    listen [::]:80;\n    server_name %s;\n' "$1"
  printf '    # certbot renews over plain HTTP; everything else moves to HTTPS.\n'
  printf '    location /.well-known/acme-challenge/ { root /var/www/certbot; }\n'
  printf '    location / { return 301 https://%s$request_uri; }\n}\n\n' "$2"
}

printf '# Lalibela Wonders sites for %s, written by scripts/deploy/nginx-sites.sh. Regenerate rather than edit.\n' "$base"
printf '# Each host proxies to its service on 127.0.0.1:%sxx, where docker-compose.prod.yml publishes it.\n\n' "$prefix"

for site in "${sites[@]}"; do
  read -r host port body public about <<<"$site"
  printf '# %s\n' "$about"
  plain_http "$host" '$host'
  printf 'server {\n    %s\n    server_name %s;\n' "$listen_ssl" "$host"
  tls "$host"
  printf '    %s\n' "$compression"
  allow_block "    " ${only[@]+"${only[@]}"}
  printf '    client_max_body_size %s;\n\n' "$body"
  if [ "$public" = yes ] && [ -n "$basic_auth" ]; then
    printf '    # Test: a name and password for people; the worker reaches the sites directly, not through here.\n'
    printf '    auth_basic "Lalibela Wonders test";\n    auth_basic_user_file %s;\n\n' "$basic_auth"
  fi
  if [ "$public" = yes ]; then
    printf '    # The worker refreshes cached pages over the internal network; from outside the route does not exist\n'
    printf '    # (docs/standards/revalidation.md).\n'
    printf '    location = /api/revalidate { return 404; }\n\n'
  fi
  printf '    location / {\n        proxy_pass http://127.0.0.1:%s%s;\n        include /etc/nginx/lalibela-proxy.conf;\n    }\n}\n\n' "$prefix" "$port"
done

if [ "$www" = yes ]; then
  printf '# www.%s: redirects to %s\n' "$base" "$base"
  plain_http "www.${base}" "$base"
  printf 'server {\n    %s\n    server_name www.%s;\n' "$listen_ssl" "$base"
  tls "www.${base}"
  printf '    return 301 https://%s$request_uri;\n}\n' "$base"
fi
