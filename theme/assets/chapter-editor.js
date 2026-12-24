window.ChapterEditor = (() => {
  const { icon } = Account,
    api = BookEditor.ghost;
  const action = (path, label, ic = "pen", cls = "") =>
    `<a class="ac-btn ${cls}" href="${esc(path)}">${icon(ic)}${esc(label)}</a>`;
  const add = () => action("#chapter/new", "Добавить главу", "plus", "primary");
  const author = (b) =>
    GN.session().dev === "author" &&
    ["/novel-14/", "/novel-18/"].includes(
      new URL(b.link, location.href).pathname,
    );
  function rights(b) {
    const s = GN.session(),
      role = s.teams?.find((x) => x.book?.id === b.id && x.accepted)?.role;
    const project = !!(
      s.admin ||
      author(b) ||
      ["translator", "editor", "lead"].includes(role)
    );
    return {
      staff: !!s.staff,
      project,
      write: !!s.staff || project,
      translate: !!role && role !== "beta_reader",
    };
  }
  const tags = (p) => p.tags.map((t) => t.name || t);
  const number = (p) =>
    Number(
      tags(p)
        .find((n) => /^Порядок \d+$/.test(n))
        ?.slice(8) ||
        p.title.match(/\d+/)?.[0] ||
        0,
    );
  const volume = (p) => p && tags(p).find((n) => /^Том /.test(n));
  const projectCall = (op, b, d = {}) => GN.api(op, { book: b.id, ...d });
  async function inventory(b) {
    const { staff, project } = rights(b);
    const { drafts, used } = project
      ? await projectCall("chapterList", b)
      : { drafts: [], used: [] };
    const items = new Map(
      b.list.map((p) => [p.id, { ...p, status: "published" }]),
    );
    if (staff) {
      const params = new URLSearchParams({
        filter: `primary_tag:${b.series}+tag:hash-chapter`,
        limit: 100,
        fields: "id,title,status",
        include: "tags",
      });
      let page = 1;
      while (page) {
        params.set("page", page);
        const data = await api("posts/?" + params);
        for (const p of data.posts)
          if (p.tags?.[0]?.slug === b.series) items.set(p.id, p);
        page = data.meta.pagination.next;
      }
    }
    const rows = [...items.values()].sort((a, b) => number(a) - number(b));
    return { rows, drafts, used };
  }
  async function list(b, node) {
    if (!node || !rights(b).write) return;
    try {
      const inv = await inventory(b);
      if (!node.isConnected) return;
      const entries = [
        ...inv.drafts.map((d) => ["d-" + d.id, d.title, "Команда · " + d.name]),
        ...inv.rows
          .filter((p) => p.status !== "published")
          .map((p) => [
            p.id,
            p.title,
            p.status === "scheduled" ? "По расписанию" : "Черновик Ghost",
          ]),
      ];
      node.innerHTML = entries.length
        ? `<details class="ch-drafts" open><summary>В работе · ${entries.length}</summary>${entries.map(([key, title, kind]) => `<a href="#chapter/${esc(key)}">${icon("pen")}<strong>${esc(title)}</strong><small>${esc(kind)}</small></a>`).join("")}</details>`
        : "";
    } catch (e) {
      node.textContent = "Не удалось загрузить черновики. " + e.message;
    }
  }
  function bar(b, chapter) {
    const { staff, write } = rights(b);
    if (!write) return "";
    return `<div class="ac ch-actions">${add()}${staff && chapter ? action("#chapter/" + chapter, "Редактировать главу") : ""}${action("#chapters", "Все главы", "list", "text")}</div><div class="ac ch-work-drafts"></div>`;
  }
  function start(b, key, node) {
    const { staff, project } = rights(b),
      draftId = key.match(/^d-(\d+)$/)?.[1];
    let paper,
      dirty = false,
      saving = false;
    const guard = (e) => {
      if (dirty || saving) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    addEventListener("beforeunload", guard);
    const $ = (sel) => node.querySelector(sel);
    const send = (op, d) => projectCall(op, b, d);
    async function render() {
      node.innerHTML = '<div class="ac-panel">Загружаем главу…</div>';
      const { rows, drafts, used } = await inventory(b);
      const draft =
        draftId && project ? await send("chapterDraft", { id: draftId }) : null;
      const existing = key !== "new" && !draft;
      if (existing && (!staff || !/^[a-f0-9]{24}$/.test(key)))
        throw Error("Глава не найдена.");
      const path = existing ? `posts/${key}/` : "posts/";
      const p = existing
        ? (await api(path + "?formats=html&include=tags")).posts[0]
        : null;
      if (
        p &&
        (p.tags[0]?.slug !== b.series ||
          !p.tags.some((x) => x.slug === "hash-chapter"))
      )
        throw Error("Эта глава не относится к выбранной книге.");
      const guardInfo =
        p && !GN.session().native
          ? await send("chapterShield", { chapter: p.id })
          : {};
      if (!node.isConnected) return;
      const shield = guardInfo.protected;
      const doc = new DOMParser().parseFromString(
        (shield ? guardInfo.body : p?.html) || "",
        "text/html",
      );
      const rich =
        !!doc.body.querySelector(
          ":not(p,br,b,strong,em,i,s,u,del,strike,blockquote,ul,ol,li,h2,h3,hr),[style],[class]",
        ) || doc.body.innerHTML.includes("<!--kg-");
      const original =
        draft?.body ??
        [...doc.body.childNodes]
          .map((n) => n.textContent.trim())
          .filter(Boolean)
          .join("\n\n");
      if (!window.ChapterPaper) await import(document.body.dataset.paper);
      if (!node.isConnected) return;
      const ord =
        draft?.ord ||
        (p && number(p)) ||
        Math.max(0, ...rows.map(number), ...drafts.map((d) => d.ord), ...used) +
          1;
      const vol = draft?.volume || volume(p) || volume(rows.at(-1)) || "Том 1";
      const title = draft?.title || p?.title || "";
      const published = p?.status === "published",
        scheduled = p?.status === "scheduled";
      const team = !staff || !!draft;
      const native = "/ghost/#/editor/post/" + p?.id;
      const heading =
        key === "new"
          ? "Новая глава"
          : draft
            ? "Черновик команды"
            : "Редактирование главы";
      const submit = team
        ? "Сохранить в команде"
        : published || scheduled
          ? "Сохранить изменения"
          : "Сохранить черновик";
      node.innerHTML = `<div class="ac-heading"><h1>${heading}</h1>${p && !shield ? action(native, "Редактор Ghost ↗", "pen", "text") : action("#chapters", "Все главы", "list", "text")}</div>
      <form class="ch-form" id="chapterEditor">
      <section class="ac-panel nv-form">
      <label>Название главы<input name="title" maxlength="150" placeholder="Глава ${ord}. Название" value="${esc(title)}" required></label>
      <div class="ch-line"><strong>Текст главы</strong><small id="chCount"></small>${rich ? "" : `<label class="ac-btn text">${icon("up")}Из файла<input type="file" accept=".txt,.md" hidden id="chFile"></label>`}</div>
      ${rich ? `<small>Текст содержит форматирование. ${shield ? "Проверьте текст перед заменой." : "Сохраните его в редакторе Ghost, чтобы оставить вёрстку."}</small><label class="nv-check"><input type="checkbox" name="replace"> Заменить сложные блоки текстом из редактора</label>` : ""}
      <div class="paper-sheet"><div class="paper-tools" role="toolbar" aria-label="Оформление текста"></div><div class="paper-content"></div></div>
      </section>
      <aside class="ac-panel nv-form"><small>${team ? "Командный черновик" : shield ? "Хранилище Shield" : published ? "Опубликовано" : scheduled ? "По расписанию" : "Черновик Ghost"}</small>
      <strong>${esc(b.title)}</strong>
      <label>Том<input name="volume" maxlength="100" required value="${esc(vol)}" list="volumes"></label>
      <datalist id="volumes">${opts([...new Set(rows.map(volume).filter(Boolean))])}</datalist>
      <label>Номер в книге<input name="ord" type="number" min="1" max="1000000" required value="${ord}"></label>
      ${
        !team &&
        !shield &&
        (!p || ["public", "members", "paid"].includes(p.visibility))
          ? `<label>Доступ<select name="visibility">${opts(
              [
                ["public", "Для всех"],
                ["members", "Для участников"],
                ["paid", "Платная подписка Ghost"],
              ],
              p?.visibility || "public",
            )}</select></label>`
          : ""
      }
      <small>${team ? "Команда видит этот черновик. Для выпуска администратор передаст его в Ghost." : shield ? "Текст сохранится только в Shield. Настройки доступа — в мастерской." : published ? "После сохранения изменения увидят читатели." : scheduled ? "Дата публикации сохранится." : GN.session().native ? "Сначала сохраните главу. После проверки её можно опубликовать." : "Для Shield, монет и Plus сначала сохраните черновик и настройте доступ в мастерской."}</small>
      ${p && GN.session().admin ? action("#team", "В мастерскую", "quill", "ch-open-work") : ""}
      </aside>
      <div class="nv-save ac-panel"><div role="status" id="chInfo"></div><div class="ac-buttons">
      <a class="ac-btn text" href="#chapters">Отмена</a>
      <button class="ac-btn" type="button" id="chPreview">${icon("eye")}Просмотр</button>
      <button class="ac-btn primary" type="submit" value="save">${submit}</button>
      ${draft && GN.session().admin ? '<button type="submit" value="adopt" class="ac-btn">В черновики Ghost</button>' : p && !published && !scheduled ? '<button type="submit" value="publish" class="ac-btn">Опубликовать</button>' : ""}
      </div></div></form><dialog class="ac-modal ch-preview"><form method="dialog"><button class="close" aria-label="Закрыть">×</button></form><h2></h2><div></div></dialog>`;
      const f = $("#chapterEditor"),
        el = f.elements,
        body = (paper = window.ChapterPaper(
          node,
          draft?.html ||
            (draft
              ? original
                  .split(/\n+/)
                  .map((x) => "<p>" + esc(x) + "</p>")
                  .join("")
              : doc.body.innerHTML),
          () => {
            dirty = true;
            count();
            info("Есть изменения");
          },
        ));
      const initialHtml = body.html;
      body.readOnly = rich;
      const info = (msg) => ($("#chInfo").textContent = msg);
      const count = () =>
        ($("#chCount").textContent =
          (body.value.match(/\S+/g)?.length || 0).toLocaleString("ru") +
          " сл. · " +
          body.value.length.toLocaleString("ru") +
          " зн.");
      count();
      if ($(".ch-open-work"))
        $(".ch-open-work").onclick = () => ER.selectChapter(b.id, p.id);
      if (el.replace)
        el.replace.onchange = () => {
          body.readOnly = !el.replace.checked;
          if (body.readOnly) body.value = original;
          count();
        };
      f.oninput = () => {
        dirty = true;
        count();
        info("Есть изменения");
      };
      f.onkeydown = (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          f.requestSubmit();
        }
      };
      if ($("#chFile"))
        $("#chFile").onchange = async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          if (!/\.(txt|md)$/i.test(file.name) || file.size > 2000000)
            return info("Выберите TXT или MD до 2 МБ.");
          const value = await file.text();
          if (value.length > 450000) return info("Максимум 450 000 символов.");
          if (body.value && !confirm("Заменить текст главы содержимым файла?"))
            return;
          body.value = value;
          dirty = true;
          count();
          info("Файл загружен");
        };
      $("#chPreview").onclick = () => {
        $(".ch-preview h2").textContent =
          el.title.value || "Глава " + el.ord.value;
        $(".ch-preview > div").innerHTML = body.html;
        $(".ch-preview").showModal();
      };
      function done(id, notice) {
        saving = dirty = false;
        sessionStorage.setItem("gn.chapter.notice", notice);
        history.replaceState(null, "", location.pathname + "#chapter/" + id);
        location.reload();
      }
      const msg = sessionStorage.getItem("gn.chapter.notice");
      if (msg) {
        sessionStorage.removeItem("gn.chapter.notice");
        info(msg);
      }
      f.onsubmit = async (e) => {
        e.preventDefault();
        if (saving) return;
        const mode = e.submitter?.value || "save",
          publish = mode === "publish",
          adopt = mode === "adopt";
        const data = {
          title: el.title.value.trim(),
          ord: Number(el.ord.value),
          volume: el.volume.value.trim(),
          body: body.value.trim(),
          html: body.html,
        };
        if (data.body.length > 450000 || data.html.length > 600000)
          return info("Текст слишком длинный. Разделите главу на части.");
        if (!data.title || !data.volume || (!data.body && !rich))
          return info("Заполните название, том и текст.");
        if (!data.volume.startsWith("Том ")) data.volume = "Том " + data.volume;
        if (data.volume.length > 100)
          return info("Название тома слишком длинное.");
        if (publish && !confirm("Опубликовать главу с выбранным доступом?"))
          return;
        if (adopt && dirty)
          return info("Сначала сохраните изменения в команде.");
        saving = true;
        body.readOnly = true;
        info("Сохранение…");
        const controls = [...f.elements].filter((x) => !x.disabled);
        controls.forEach((x) => (x.disabled = true));
        try {
          if (team && !adopt) {
            const saved = await send("chapterSave", {
              ...data,
              id: draft?.id,
              rev: draft?.rev,
            });
            return done("d-" + saved.id, "Черновик сохранён в команде");
          }
          const fresh = await inventory(b);
          if (
            fresh.rows.some((x) => x.id !== p?.id && number(x) === data.ord) ||
            fresh.drafts.some((x) => x.id !== draft?.id && x.ord === data.ord)
          )
            throw Error("Этот номер уже занят.");
          const changeText =
            (!rich || el.replace.checked) && data.html !== initialHtml;
          const metaChanged =
            p &&
            (p.title !== data.title ||
              number(p) !== data.ord ||
              volume(p) !== data.volume);
          const changes = p
            ? { updated_at: p.updated_at }
            : { status: "draft" };
          if (!p || metaChanged) {
            changes.title = data.title;
            changes.tags = [
              p ? { id: p.tags[0].id } : { name: b.tagsOriginal },
              { name: "#chapter" },
              { name: data.volume },
              { name: "Порядок " + data.ord },
              ...(p?.tags || [])
                .slice(1)
                .filter(
                  (t) =>
                    t.slug !== "hash-chapter" &&
                    !/^(Том |Порядок )/.test(t.name),
                )
                .map((t) => ({ id: t.id })),
            ];
            if (adopt)
              changes.tags.push({ name: `#gn-draft-${draft.id}-${draft.rev}` });
          }
          if (el.visibility) changes.visibility = el.visibility.value;
          if (publish) changes.status = "published";
          if (adopt) {
            const latest = await send("chapterDraft", { id: draft.id });
            if (latest.rev !== draft.rev)
              throw Error("Черновик изменился. Обновите страницу.");
          }
          if (shield && changeText) {
            if (metaChanged || publish)
              throw Error(
                "Сохраните текст Shield отдельно от названия, номера и выпуска.",
              );
            await send("chapterShield", {
              chapter: p.id,
              rev: guardInfo.rev,
              body: data.body,
              html: data.html,
            });
            return done(p.id, "Текст сохранён в Shield");
          }
          if (!shield && (!p || changeText)) {
            if (!data.body) throw Error("Введите текст главы.");
            changes.html = data.html;
          }
          const saved = (
            await api(
              path + (changes.html ? "?source=html" : ""),
              p ? "PUT" : "POST",
              { posts: [changes] },
            )
          ).posts[0];
          if (adopt)
            await send("chapterAdopt", {
              id: draft.id,
              rev: draft.rev,
              chapter: saved.id,
            });
          if (saved.status === "published") {
            dirty = saving = false;
            history.replaceState(null, "", location.pathname + "#chapters");
            location.reload();
            return;
          }
          done(
            saved.id,
            scheduled ? "Изменения сохранены" : "Черновик сохранён в Ghost",
          );
        } catch (e) {
          info(e.message);
          saving = false;
          body.readOnly = rich && !el.replace.checked;
          controls.forEach((x) => (x.disabled = false));
        }
      };
    }
    render().catch((e) => {
      node.innerHTML = `<section class="ac-panel"><h2>Не удалось открыть главу</h2><p>${esc(e.message)}</p>${action("#chapters", "К оглавлению", "back")}</section>`;
    });
    return {
      cleanup: () => {
        paper?.destroy();
        removeEventListener("beforeunload", guard);
      },
      leave: () =>
        !saving &&
        (!dirty || confirm("Выйти из редактора без сохранения изменений?")),
    };
  }
  return { start, bar, list, add, rights, action };
})();
