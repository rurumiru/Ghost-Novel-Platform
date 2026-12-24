# Ghost 6, MySQL 8 и Ghost Novels

Эта инструкция рассчитана на **новый изолированный проект** с Docker Compose, Nginx и собственным доменом. Тема для обычного блога описана в [STOCK.md](../STOCK.md). Для неё серверное дополнение необязательно.

## Что запустится

- Штатный контейнер Ghost 6.85.0 с MySQL 8.4. Данные и медиа сохраняются в именованных томах. Ядро не изменяется.
- API Ghost Novels читает пять таблиц через отдельного пользователя MySQL с правами SELECT. Запись публикаций и файлов проходит через Ghost Admin API. Данные переводов, Shield, переписки, покупок и профилей хранятся в отдельном файле `api/data/novels.db`. Нужен ровно один процесс API. Связь со схемой Ghost требует проверки при обновлении версий.
- Mailpit перехватывает письма. Интерфейс доступен только на сервере через `127.0.0.1:18025` с авторизацией. Внешней доставки нет, письма хранятся в памяти не более суток и пропадают при пересоздании контейнера. Переменная `GN_INBOX_ONLY` указывает теме, что вход читателей по почте пока недоступен.

## Подготовка

Проверьте конфликты имени проекта `ghost-novels`, портов 12368, 12373 и 18025, именованных томов и путей. Привяжите домен, подготовьте TLS. Для уже работающего Ghost сохраните текущую базу, медиа, тему и конфигурацию. Не запускайте эти команды внутри его каталога. Для примера ниже используются права root, Bash, OpenSSL, Docker Engine и Docker Compose v2 на Linux. Запускайте из корня скачанного репозитория.

```sh
set -eu
dest=/opt/ghost-novels
test ! -e "$dest"
install -d -m 700 "$dest" "$dest/api"
cp server/compose.yaml server/init-db.sh "$dest/"
cp server/Dockerfile "$dest/api/"
cp -R extras "$dest/api/"
printf 'data\nextras/node_modules\n*.db*\n' > "$dest/api/.dockerignore"
cd "$dest"
DOMAIN=novels.example.org sh init-db.sh
docker compose up -d ghost
docker compose ps
```

Скрипт создаёт уникальные секреты в `.env`, SQL для роли чтения, пароль почтового ящика в `mailpit-password` и файл с хешем `mailpit-auth`. Не отправляйте их в Git. Пользователь контейнера API использует UID 1000. Для существующего каталога данных проверяйте владельца отдельно.

Дождитесь миграций Ghost. При готовом приложении запрос ниже возвращает статус настройки. Замените домен во всех примерах.

```sh
curl -fsS -H 'Host: novels.example.org' -H 'X-Forwarded-Proto: https' http://127.0.0.1:12368/ghost/api/admin/authentication/setup/
docker compose exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot' < db-init/01-reader.sql
docker compose exec -T db cat /var/lib/mysql/public_key.pem > api/data/db-public.pem
chmod 644 api/data/db-public.pem
docker compose up -d --build --no-deps api
docker compose logs --tail=10 api
curl -fsS http://127.0.0.1:12373/ghost/api/admin/er/health
```

SQL выполняется один раз после появления таблиц. При замене тома MySQL проверьте соответствие открытого ключа. Пока тема не установлена, ссылки на локальные компоненты Portal, Sodo Search и Comments из Compose могут возвращать 404.

## Один домен и HTTPS

До создания владельца ограничьте доступ к сайту на уровне прокси своим IP. Не оставляйте форму первичной настройки открытой для всего интернета. В существующем HTTPS-блоке Nginx переадресуйте запросы по следующему образцу. TLS и правила перенаправления с HTTP зависят от вашего сервера.

```nginx
client_max_body_size 48m;
proxy_set_header Host $host;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-For $remote_addr;
proxy_set_header X-Real-IP $remote_addr;
location ^~ /ghost/api/admin/er/ {
    client_max_body_size 2m;
    proxy_cache off;
    add_header Cache-Control "private, no-store" always;
    proxy_pass http://127.0.0.1:12373;
}
location / { proxy_pass http://127.0.0.1:12368; }
```

Проверьте `nginx -t`, затем перезагрузите конфигурацию. Адрес `https://novels.example.org` должен открываться из контейнера API, поскольку сеанс проверяется через адрес самого Ghost. Настройте владельца через `/ghost/` и активируйте **er-novels.zip** из каталога dist. Убедитесь, что в `/ghost/api/admin/er/health` приходит `{"ready":true}`. Откройте `/#studio` в соседней вкладке. Для гостя проверьте отсутствие приватных разделов. После этого разрешите публичный доступ.

Для почты с рабочего компьютера выполните `ssh -N -L 18025:127.0.0.1:18025 user@server` и оставьте терминал открытым. По адресу `http://127.0.0.1:18025` используйте логин `editor` и пароль из `mailpit-password`. Для рабочей доставки задайте в сервисе ghost проверенный SMTP с TLS и адресом отправителя, удалите GN_INBOX_ONLY, пересоздайте Ghost и API и проверьте доставку. Mailpit можно отключить вместе с зависимостью от него. [Конфигурация почты Ghost](https://docs.ghost.org/config).

## Существующий Ghost 6 на MySQL

Для отдельного API не создавайте второй сайт. Соберите образ api по Dockerfile с тем же выпуском Ghost и установленными зависимостями. Передайте ему переменные окружения из секции api, адрес базы `GN_MYSQL_HOST`, при необходимости `GN_MYSQL_PORT`, домен `GN_ORIGIN` без слеша и путь к ключу в `GN_DATA/db-public.pem`. В SQL замените имя базы и ограничьте подключение пользователя локальной сетью. Подключайте API к MySQL по закрытой сети. Не открывайте порт MySQL извне. Проксируйте только префикс дополнения на 12373. Этот вариант требует проверки совместимости схемы вашего Ghost. На управляемом Ghost(Pro) используйте самостоятельную тему.

## Обслуживание

Перед обновлением остановите запись и сделайте согласованные резервные копии MySQL, тома content и всего каталога api/data вместе с WAL. Отдельно сохраните секреты и проверьте восстановление на изолированной копии. Закрытые главы в Ghost содержат только заглушки. Полный текст остаётся в novels.db. При смене темы или отключении API это хранилище необходимо сохранить. Контролируйте health, свободное место и журналы. Реальные платежи, массовая рассылка и внешние оповещения в комплект не входят.
