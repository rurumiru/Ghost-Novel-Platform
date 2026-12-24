# Ghost Novel Platform

[Live demo](https://ghost.xi.community/) · [Download the standard Ghost 6 theme](https://github.com/rurumiru/Ghost-Novel-Platform/raw/refs/heads/main/dist/ghost-novels.zip) · [Русский](README.md)

A theme and optional server extension for [Ghost](https://ghost.org/). Keep a blog, publish serialized fiction, edit chapters and run translation projects on the same website. The interface and sample stories are in Russian.

![Home](docs/screens/home.png)

## Install the theme

1. In Ghost Admin, go to Settings → Design & branding → Change theme → Upload theme. Upload **ghost-novels.zip** from [dist](dist/). Activate it.
2. Keep the default post URLs and serve the frontend and admin at the same origin. While signed in as staff, open `/#studio` and choose **Новая книга** to create a book draft. Publish it through Ghost Admin.
3. Open the book and click **Добавить главу** to add a chapter. Choose a volume and sequence number, then preview and save. Use the pencil in the contents list for edits.

The standalone ZIP supports the blog, catalogue, author pages, rich text editor, reader and browser-local library. The [demo importer](demo/README.md) is optional. Internal tags `#book` and `#chapter` distinguish novels and chapters from blog posts. A shared primary tag links a series together.

![Chapter editor](docs/screens/chapter.png)

## Optional server

The second ZIP **er-novels.zip** requires the additional API. The [Docker Compose guide](server/DOCKER.md) covers Ghost 6, MySQL 8 and the standalone API. The service uses a read-only account on five Ghost tables, the official Admin API for publishing and its own SQLite database for extension data. Back up all three stores, including media, before upgrades. Run one API instance.

Team translation, synchronized libraries, messages, the internal wallet, Plus, book reviews and Shield rely on this service. The included Mailpit inbox captures mail locally. Configure transactional email before inviting readers. Payment processing is outside the package.

![Translation workspace](docs/screens/workshop.png)

[Full gallery and build instructions](README.md) · [Third-party notices](licenses/)
