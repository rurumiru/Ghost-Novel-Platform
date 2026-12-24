window.BookEditor = (() => {
  const { icon } = Account;
  const txt = (v) => v.trim().toLocaleLowerCase("ru");
  async function ghost(path, method = "GET", data) {
    const upload = data instanceof FormData;
    const r = await fetch("/ghost/api/admin/" + path, {
      method,
      headers: upload ? {} : { "Content-Type": "application/json" },
      body: upload ? data : JSON.stringify(data),
    });
    const payload = await r.json().catch(() => ({}));
    if (!r.ok)
      throw Error(
        [401, 403].includes(r.status)
          ? "Войдите в редакцию Ghost с правом редактирования книги."
          : r.status === 409
            ? "Запись уже изменили. Скопируйте свои правки и обновите страницу."
            : payload.errors?.[0]?.message || "Ghost не сохранил изменения.",
      );
    return payload;
  }
  function start(b, statuses, node) {
    let dirty = false,
      saving = false;
    const files = {},
      previews = {},
      removed = new Set();
    const $ = (sel) => node.querySelector(sel);
    const guard = (e) => {
      if (dirty || saving) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    addEventListener("beforeunload", guard);
    const cleanup = () => {
      removeEventListener("beforeunload", guard);
      for (const url of Object.values(previews)) URL.revokeObjectURL(url);
    };
    const endpoint = "posts/" + encodeURIComponent(b.id) + "/";
    const field = (k, label, val, n, extra = "") =>
      `<label>${label}<input type="text" name="${k}" value="${esc(val)}" maxlength="${n}" ${extra}></label>`;
    const select = (k, label, val, items) =>
      `<label>${label}<select name="${k}">${opts([...new Set([val, ...items].filter(Boolean))], val)}</select></label>`;
    const imageField = (k, label, url) =>
      `<section class="ac-panel nv-photo"><h3>${label}</h3><div class="nv-frame ${k}"><img ${url ? `src="${esc(url)}"` : "hidden"} alt="${label}"><span>${icon("plus")}</span></div><div class="ac-buttons"><label class="ac-btn">${icon("up")} Загрузить<input type="file" accept="image/png,image/jpeg,image/webp" data-file="${k}" aria-label="${label}"></label><button class="ac-btn text" type="button" data-clear="${k}">Убрать</button></div><small>${k === "feature_image" ? "Вертикальная, 2:3" : "Панорамный, 3:1"} · до 8 МБ</small></section>`;
    async function render() {
      node.innerHTML =
        '<small role="status">Загружаем запись из Ghost…</small>';
      const p = (await ghost(endpoint + "?formats=html,lexical")).posts[0];
      if (!node.isConnected) return;
      if (
        !p.tags.some((x) => x.slug === "hash-book") ||
        p.tags[0].slug !== b.series
      )
        throw Error("Связь с серией изменилась. Обновите страницу.");
      const doc = new DOMParser().parseFromString(p.html || "", "text/html");
      const desc = [...doc.body.childNodes]
        .map((el) => el.textContent.trim())
        .filter(Boolean)
        .join("\n\n");
      const rich =
        !!doc.body.querySelector(":not(p)") ||
        !!doc.body.querySelector("p[style]");
      const nativeLink = "/ghost/#/editor/post/" + b.id;
      node.innerHTML = `<div class="ac-heading"><h1>Карточка новеллы</h1><a class="ac-btn text" href="${nativeLink}" target="_blank" rel="noopener">Редактор Ghost ↗</a></div>
   <div class="ch-actions">${ChapterEditor.add()}${ChapterEditor.action("#chapters","Управление главами","list")}</div>
   <form id="editNovelForm" class="nv-edit">
    <aside>${imageField("feature_image", "Обложка", p.feature_image)}${imageField("og_image", "Баннер", p.og_image)}</aside>
    <div><section class="ac-panel nv-form"><h2>О книге</h2>
    ${field("title", "Название", p.title, 150, "required")}${field("author", "Автор оригинала", b.author, 150, "required")}
    <div class="nv-pair">${select("status", "Статус", b.status, statuses)}${select("age", "Возраст", b.age, ["0+", "6+", "12+", "16+", "18+"])}</div>
    ${field("genres", "Жанры и теги через запятую", b.labels.join(", "), 1800)}
    <div class="nv-labels"></div>
    <label>Описание<textarea name="body" rows="9" maxlength="40000" ${rich ? "readonly" : "required"}>${esc(desc)}</textarea></label>
    ${rich ? `<small>Описание содержит форматирование. Для сохранения вёрстки измените текст в <a href="${nativeLink}" target="_blank" rel="noopener">редакторе Ghost ↗</a>.</small><label class="nv-check"><input type="checkbox" name="replace"> Заменить форматирование простым текстом</label>` : ""}
    <label>Краткая аннотация для каталога<textarea rows="3" maxlength="300" name="excerpt" placeholder="По умолчанию берётся начало описания">${esc(p.custom_excerpt)}</textarea></label>
    ${field("alt", "Описание обложки для экранных дикторов", p.feature_image_alt, 191)}
    <label class="nv-check"><input type="checkbox" name="featured" ${p.featured ? "checked" : ""}> Рекомендовать на главной</label></section>
    <div class="nv-save ac-panel"><div role="status"></div><div class="ac-buttons"><a class="ac-btn" href="#book">Отмена</a><button type="button" class="ac-btn" id="bookPreview">${icon("eye")} Просмотр</button><button type="submit" class="ac-btn primary">Сохранить</button></div></div></div>
   </form><dialog class="ac-modal nv-preview"></dialog>`;
      const f = $("#editNovelForm"),
        el = f.elements,
        notice = $(".nv-save [role=status]");
      const genres = () => [
        ...new Set(
          el.genres.value
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        ),
      ];
      const draw = () =>
        ($(".nv-labels").innerHTML = genres()
          .map((t) => `<span class="nv-tag">${esc(t)}</span>`)
          .join(""));
      const info = (message, bad = false) => {
        notice.textContent = message;
        notice.classList.toggle("ac-error", bad);
      };
      draw();
      f.oninput = () => {
        dirty = true;
        draw();
        info("Есть несохранённые изменения");
      };
      if (rich)
        el.replace.onchange = () => {
          el.body.readOnly = !el.replace.checked;
          if (!el.replace.checked) el.body.value = desc;
        };
      const preview = (key, file) => {
        const img = $("." + key + " img");
        if (previews[key]) URL.revokeObjectURL(previews[key]);
        delete previews[key];
        delete files[key];
        if (file) {
          files[key] = file;
          removed.delete(key);
          img.src = previews[key] = URL.createObjectURL(file);
        } else {
          removed.add(key);
          img.removeAttribute("src");
        }
        img.hidden = !file;
        dirty = true;
        info("Есть несохранённые изменения");
      };
      for (const input of f.querySelectorAll("[data-file]"))
        input.onchange = async () => {
          const file = input.files[0];
          if (!file) return;
          input.value = "";
          try {
            if (
              !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
              file.size > 8 * 1024 * 1024
            )
              throw Error("Выберите JPG, PNG или WebP до 8 МБ.");
            const bitmap = await createImageBitmap(file);
            bitmap.close();
            if (node.isConnected) preview(input.dataset.file, file);
          } catch (error) {
            info(error.message, true);
            ER.toast("Не удалось открыть изображение");
          }
        };
      for (const btn of f.querySelectorAll("[data-clear]"))
        btn.onclick = () => preview(btn.dataset.clear, null);
      $("#bookPreview").onclick = () => {
        const dialog = $("dialog"),
          src = (k) => (removed.has(k) ? "" : previews[k] || p[k] || "");
        dialog.innerHTML = `<form method="dialog"><button class="ac-btn">Закрыть</button></form>${src("og_image") ? `<img class="nv-previewBanner" alt="" src="${esc(src("og_image"))}">` : ""}<div class="ac-row">${src("feature_image") ? `<img class="nv-cover" alt="" src="${esc(src("feature_image"))}">` : ""}<div><h2>${esc(el.title.value)}</h2>${esc(el.author.value)}<br><small>${esc(el.status.value)} · ${esc(el.age.value)}</small></div></div><p class="preserve">${esc(el.body.value)}</p>`;
        dialog.showModal();
      };
      f.onsubmit = async (ev) => {
        ev.preventDefault();
        if (saving) return;
        const title = el.title.value.trim(),
          writer = el.author.value.trim(),
          tags = genres(),
          body = el.body.value.trim();
        if (!title || !writer || (!body && !rich))
          return info("Заполните название, автора и описание.", true);
        if (
          tags.some(
            (t) =>
              t.length > 150 ||
              t.startsWith("#") ||
              t.startsWith("Автор: ") ||
              statuses.includes(t) ||
              /^\d+\+$/.test(t) ||
              txt(t) === txt(p.tags[0].name),
          )
        )
          return info(
            "Проверьте теги. Не дублируйте серию, автора, возраст или статус.",
            true,
          );
        const changes = {
          updated_at: p.updated_at,
          title,
          custom_excerpt: el.excerpt.value.trim() || null,
          feature_image_alt: el.alt.value.trim() || null,
          featured: el.featured.checked,
        };
        if (
          writer !== b.author ||
          b.age !== el.age.value ||
          b.status !== el.status.value ||
          JSON.stringify(tags) !== JSON.stringify(b.labels)
        ) {
          const retained = p.tags
            .filter((t, i) => !i || t.visibility === "internal")
            .map(({ id }) => ({ id }));
          changes.tags = [
            ...retained,
            ...["Автор: " + writer, el.status.value, el.age.value, ...tags].map(
              (name) => ({ name }),
            ),
          ];
        }
        const changeBody = body !== desc && (!rich || el.replace.checked);
        if (changeBody) {
          if (!body) return info("Описание не может быть пустым.", true);
          changes.html = body
            .split(/\n+/)
            .filter((x) => x.trim())
            .map((x) => "<p>" + esc(x) + "</p>")
            .join("");
        }
        saving = true;
        info("Сохранение…");
        for (const input of f.elements) input.disabled = true;
        try {
          for (const k of removed) changes[k] = null;
          for (const [k, file] of Object.entries(files)) {
            const data = new FormData();
            data.append("file", file);
            changes[k] = (
              await ghost("images/upload/", "POST", data)
            ).images[0].url;
          }
          if (!node.isConnected) return;
          await ghost(endpoint + (changeBody ? "?source=html" : ""), "PUT", {
            posts: [changes],
          });
          dirty = saving = false;
          if (node.isConnected) {
            history.replaceState(null, "", location.pathname + "#book");
            location.reload();
          }
        } catch (e) {
          info(e.message, true);
        } finally {
          saving = false;
          for (const input of f.elements) input.disabled = false;
        }
      };
    }
    render().catch((e) => {
      node.innerHTML = `<div class="ac-panel"><h2>Редактирование недоступно</h2><p>${esc(e.message)}</p><a class="ac-btn primary" target="_blank" rel="noopener" href="/ghost/">Открыть редакцию ↗</a> <a class="ac-btn" href="#book">К книге</a></div>`;
    });
    return {
      cleanup,
      leave: () =>
        !saving &&
        (!dirty || confirm("Выйти из редактора без сохранения изменений?")),
    };
  }
  return { start, ghost };
})();
