#!/bin/sh
set -eu
umask 077
test ! -e .env
test ! -f db-init/01-reader.sql
: "${DOMAIN:?Set DOMAIN before running}"
mkdir -p db-init api/data
chmod 700 api/data
chown 1000:1000 api/data
DB_READ=$(openssl rand -hex 32)
printf "DOMAIN=%s\nDB_ROOT=%s\nDB_APP=%s\nDB_READ=%s\n" "$DOMAIN" "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" "$DB_READ" > .env
cat > db-init/01-reader.sql <<SQL
CREATE USER 'novels_read'@'%' IDENTIFIED BY '$DB_READ';
GRANT SELECT ON ghost.posts TO 'novels_read'@'%';
GRANT SELECT ON ghost.posts_tags TO 'novels_read'@'%';
GRANT SELECT ON ghost.tags TO 'novels_read'@'%';
GRANT SELECT ON ghost.members TO 'novels_read'@'%';
GRANT SELECT ON ghost.comments TO 'novels_read'@'%';
SQL
chmod 700 db-init


openssl rand -hex 24 > mailpit-password
printf "editor:%s\n" "$(openssl passwd -6 -stdin < mailpit-password)" > mailpit-auth
chmod 644 mailpit-auth
