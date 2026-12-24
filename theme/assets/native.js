window.NativeGhost = (() => {
  let catalog = [];
  const posts = () =>
    [...document.querySelectorAll("#native-posts>div")].map((el) => ({
      ...el.dataset,
      at: +el.dataset.at,
      kind: el.dataset.kind || "blog",
    }));
  const state = async (books) => {
    let staff = false;
    if (
      document.querySelector("#home") ||
      document.querySelector("#data > div:not([data-chapter])")
    ) {
      try {
        const response = await fetch("/ghost/api/admin/users/me/", {
          cache: "no-store",
          redirect: "error",
        });
        staff = response.ok && !!(await response.json()).users?.[0];
      } catch {}
    }
    catalog = books;
    return {
      native: true,
      me: null,
      admin: false,
      staff,
      teams: [],
      alerts: [],
      sync: [],
      ranks: [],
      rating: [],
      gates: {},
      blogs: true,
      messages: false,
      reviews: false,
      publicProfiles: false,
      news: posts(),
    };
  };
  async function api(op, d) {
    if (op === "blogs") return posts();
    if (op === "writer") return { name: d.name, about: "" };
    if (op === "ranking")
      return {
        rating: catalog
          .map((b) => ({ book: b.id, score: b.list.length, trend: b.last }))
          .sort((a, b) => b.score - a.score),
        ranks: [],
      };
    throw Error("Для этого раздела требуется серверный модуль Ghost Novels.");
  }
  function links() {
    if (document.body.dataset.member === "yes") {
      const el = document.querySelector("nav .account");
      el.href = "#/portal/account";
      el.textContent = "Аккаунт";
    }
  }
  return { state, api, links };
})();
