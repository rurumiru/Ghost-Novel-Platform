# Демо для Ghost Novels

В подборке 14 вымышленных книг, 47 коротких глав, шесть статей и иллюстрации. Для отдельного модуля есть примеры работы редакции. Обычная установка темы не меняет содержимое сайта.

## Публикация демо

Сначала проверьте импорт на копии. Ключ интеграции создаётся в **Settings → Integrations → Add custom integration**. Используйте Admin API Key, храните его только на доверенном компьютере. Выполняйте команды из корня репозитория в Bash.

```sh
npm ci --prefix demo
node demo/load.cjs --check
export GHOST_URL=https://novels.example.org
read -rsp 'Admin API Key: ' GHOST_ADMIN_KEY
export GHOST_ADMIN_KEY
node demo/load.cjs --publish
unset GHOST_ADMIN_KEY
```

Команда с флагом `--publish` загружает картинки и сразу публикует записи на указанном сайте. Письма подписчикам не создаются. Занятые адреса с тегом `#gn-demo` пропускаются. Если адрес занят другой записью, импорт останавливается. Скрипт не обновляет уже созданные статьи. После завершения отключите временную интеграцию. Чтобы найти публикации в Ghost Admin, отфильтруйте список по внутреннему тегу `#gn-demo`.

## Мастерская и сообщество

Этот шаг нужен только при работе с [серверным пакетом](../server/DOCKER.md). Скопируйте примеры в контейнер API после загрузки книг. В следующих командах `src` указывает на корень репозитория.

```sh
src="$PWD"
cd /opt/ghost-novels
docker compose cp "$src/demo/community.cjs" api:/tmp/community.cjs
docker compose cp "$src/demo/workshop.json" api:/tmp/workshop.json
docker compose exec -T api node /tmp/community.cjs
```

Скрипт находит записи только по адресам демо с тегом `#gn-demo`, добавляет два вымышленных профиля без учётных записей Ghost, три предложения для сообщества, словарь и 71 фрагмент на 23 главы. Главы с существующими фрагментами пропускаются. Скрипт не изменяет опубликованный текст. Перед запуском сделайте резервную копию novels.db.

Справка — [Ghost Admin API](https://docs.ghost.org/admin-api) и [клиент JavaScript](https://docs.ghost.org/admin-api/javascript).
