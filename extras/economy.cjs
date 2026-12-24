const {
  run,
  get,
  all,
  atomic,
  check,
  str,
  int,
  post,
  notify,
  role,
  ghostApi,
} = require("./store.cjs");
const config = () => require("./gn.cjs").settings(),
  day = 86400000;
function change(uid, delta, reason, ref) {
  check(
    run(
      "UPDATE people SET coins=coins+? WHERE uid=? AND coins+?>=0",
      delta,
      uid,
      delta,
    ).changes,
    "Недостаточно монет",
    409,
  );
  run(
    "INSERT INTO ledger(uid,delta,reason,ref,at,balance) SELECT uid,?,?,?,?,coins FROM people WHERE uid=?",
    delta,
    reason,
    ref,
    Date.now(),
    uid,
  );
}
function plus(user, now = Date.now()) {
  if (!user) return false;
  return (
    user.untilMs > now ||
    !!(user.renew && user.untilMs + config().graceDays * day > now)
  );
}
function period(uid, start, anchor, auto) {
  const cost = config().plusCost;
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 2, 0);
  end.setUTCDate(Math.min(anchor, end.getUTCDate()));
  const id = run(
    "INSERT INTO periods(uid,start,finish,auto,paidAt) VALUES(?,?,?,?,?)",
    uid,
    start,
    +end,
    auto,
    Date.now(),
  ).lastInsertRowid;
  change(uid, -cost, "Plus · месяц", "period:" + id);
  run(
    "UPDATE people SET untilMs=?,renew=?,anchor=?,reminded=0 WHERE uid=?",
    +end,
    auto,
    anchor,
    uid,
  );
  notify(uid, "Plus действует до " + end.toLocaleDateString("ru"));
}
function sweep(now = Date.now()) {
  atomic(() => {
    for (const p of all(
      "SELECT * FROM people WHERE untilMs>0 AND untilMs<=? AND (renew=1 OR reminded=0)",
      now + config().remindDays * day,
    )) {
      if (!p.reminded) {
        notify(
          p.uid,
          "Plus до " +
            new Date(p.untilMs).toLocaleDateString("ru") +
            (p.renew
              ? " · для продления нужно " + config().plusCost + " монет"
              : ""),
        );
        run("UPDATE people SET reminded=1 WHERE uid=?", p.uid);
      }
      if (p.untilMs > now || !p.renew) continue;
      if (p.untilMs + config().graceDays * day <= now) {
        run("UPDATE people SET renew=0 WHERE uid=?", p.uid);
        notify(p.uid, "Plus закончился. Автопродление остановлено.");
      } else if (
        get(
          "SELECT price FROM consent WHERE uid=? ORDER BY rowid DESC LIMIT 1",
          p.uid,
        )?.price !== config().plusCost
      ) {
        run("UPDATE people SET renew=0 WHERE uid=?", p.uid);
        notify(
          p.uid,
          "Цена Plus изменилась. Подтвердите новую стоимость в кабинете.",
        );
      } else if (p.coins >= config().plusCost)
        period(p.uid, p.untilMs, p.anchor, 1);
    }
  });
}
const describe = (uid) => get("SELECT * FROM people WHERE uid=?", uid);
function access(u, c, g) {
  if (!g || g.mode === "free" || (g.freeAt && g.freeAt <= Date.now()))
    return "free";
  if (role(u, c.series)) return "team";
  if (
    u.uid &&
    get(
      "SELECT 1 FROM sales WHERE uid=? AND chapter=? AND refunded=0",
      u.uid,
      c.id,
    )
  )
    return "owned";
  if ((g.mode !== "premium" || config().plusPremium) && plus(describe(u.uid)))
    return "plus";
  return "locked";
}
const placeholder = "<p>Глава доступна в читалке.</p>";
async function publish(u, p, html) {
  const endpoint = "/ghost/api/admin/posts/" + p.id + "/";
  const current = (await ghostApi(u.cookie, endpoint + "?formats=html"))
    .posts[0];
  check(
    post(p.id, "chapter", true).updated_at === p.updated_at,
    "Запись изменилась",
    409,
  );
  const r = await ghostApi(u.cookie, endpoint + "?source=html", {
    posts: [
      { id: p.id, updated_at: current.updated_at, html, custom_excerpt: null },
    ],
  });
  return r.posts[0];
}
const busy = new Set();
async function gate(u, d) {
  check(u.admin);
  const p = post(d.chapter, "chapter", true),
    mode = d.mode;
  check(
    p.visibility === "public",
    "Для доступа ER выберите Public в настройках записи Ghost",
    400,
  );
  check(
    ["plus", "early", "premium", "free"].includes(mode),
    "Выберите режим",
    400,
  );
  const price = ["early", "premium"].includes(mode) ? int(d.price, 1, 100) : 0;
  const freeAt =
    mode === "early" || (mode === "plus" && d.freeAt)
      ? int(d.freeAt, Date.now() + 1, 8640000000000000)
      : 0;
  const old = get("SELECT * FROM gates WHERE chapter=?", p.id);
  check(
    !busy.has(p.id) && Number(d.rev || 0) === (old?.rev || 0),
    "Условия изменились. Обновите страницу.",
    409,
  );
  if (!old && mode === "free" && !d.shield) return;
  busy.add(p.id);
  try {
    if (!old) {
      run(
        "CREATE TABLE IF NOT EXISTS originals(chapter TEXT,updated TEXT,body TEXT,PRIMARY KEY(chapter,updated))",
      );
      const body =
        p.html === placeholder
          ? get(
              "SELECT body FROM originals WHERE chapter=? ORDER BY rowid DESC LIMIT 1",
              p.id,
            )?.body
          : p.html;
      check(body, "Нет текста", 400);
      if (p.html !== placeholder) {
        run(
          "INSERT OR REPLACE INTO originals VALUES(?,?,?)",
          p.id,
          p.updated_at,
          p.html,
        );
        await publish(u, p, placeholder);
      }
      check(
        post(p.id, "chapter", true).html === placeholder,
        "Проверьте содержимое записи Ghost",
        409,
      );
      run(
        "INSERT INTO gates(chapter,mode,price,freeAt,body) VALUES(?,?,?,?,?)",
        p.id,
        mode,
        price,
        freeAt,
        body,
      );
    } else if (mode === "free" && !d.shield) {
      await publish(u, p, old.body);
      run("DELETE FROM gates WHERE chapter=?", p.id);
    } else
      run(
        "UPDATE gates SET mode=?,price=?,freeAt=?,rev=rev+1 WHERE chapter=?",
        mode,
        price,
        freeAt,
        p.id,
      );
  } finally {
    busy.delete(p.id);
  }
}
function quote(p, now = Date.now()) {
  const cost = -get("select delta from ledger where ref=?", "period:" + p.id)
    .delta;
  const opened = get("SELECT 1 FROM plus_reads WHERE period=?", p.id);
  if (!opened && now - p.paidAt <= 14 * day) return cost;
  return Math.min(
    cost,
    Math.max(
      0,
      Math.floor(
        (cost * Math.floor((p.finish - now) / day)) /
          Math.round((p.finish - p.start) / day),
      ),
    ),
  );
}
function actions(u, op, d) {
  const cost = config().plusCost;
  const id = u.uid;
  switch (op) {
    case "wallet":
      return {
        periods: all(
          "SELECT *, (SELECT -delta FROM ledger WHERE ref='period:'||periods.id) paid FROM periods WHERE uid=? ORDER BY id DESC LIMIT 24",
          id,
        ),
        ledger: all(
          "SELECT * FROM ledger WHERE uid=? ORDER BY id DESC LIMIT 100",
          id,
        ),
        orders: all(
          "SELECT * FROM orders WHERE uid=? ORDER BY id DESC LIMIT 25",
          id,
        ),
        sales: all("SELECT * FROM sales WHERE uid=? ORDER BY id DESC", id),
        ...(u.admin
          ? {
              subscribers: all(
                "SELECT t.*,p.name FROM periods t JOIN people p USING(uid) WHERE t.refunded=0 AND t.finish=p.untilMs AND p.untilMs>? ORDER BY t.id DESC",
                Date.now() - config().graceDays * day,
              ).map((p) => ({
                ...p,
                amount: quote(p),
                paid: -get(
                  "select delta from ledger where ref=?",
                  "period:" + p.id,
                ).delta,
              })),
              pending: all(
                "SELECT o.*,p.name FROM orders o JOIN people p USING(uid) WHERE state='pending'",
              ),
              refunds: all(
                "SELECT s.*,p.name FROM sales s JOIN people p USING(uid) WHERE refunded=0 ORDER BY id DESC LIMIT 100",
              ),
            }
          : {}),
      };
    case "order": {
      const amount = int(d.amount, 1, 100000);
      if (!get("SELECT 1 FROM orders WHERE uid=? AND state='pending'", id))
        run(
          "INSERT OR IGNORE INTO orders(uid,amount,at,ref) VALUES(?,?,?,?)",
          id,
          amount,
          Date.now(),
          id + ":" + str(d.ref, 80),
        );
      return;
    }
    case "resolve": {
      check(u.admin);
      const o = get(
        "SELECT * FROM orders WHERE id=? AND state='pending'",
        int(d.id),
      );
      check(o, "Заявка уже обработана", 409);
      run(
        "UPDATE orders SET state=? WHERE id=?",
        d.approve === true ? "approved" : "rejected",
        o.id,
      );
      if (d.approve === true)
        change(o.uid, o.amount, "Пополнение №" + o.id, "credit:" + o.id);
      notify(
        o.uid,
        "Заявка №" +
          o.id +
          (d.approve === true ? " подтверждена" : " отклонена"),
      );
      return;
    }
    case "buy": {
      const c = post(d.chapter),
        g = get("SELECT * FROM gates WHERE chapter=?", c.id);
      if (access(u, c, g) === "owned") return;
      check(
        !busy.has(c.id) &&
          access(u, c, g) === "locked" &&
          g.price > 0 &&
          g.mode !== "plus" &&
          g.price === d.price &&
          g.rev === d.rev,
        "Покупка недоступна или цена изменилась",
        409,
      );
      const sale = run(
        "INSERT INTO sales(uid,chapter,price,at) VALUES(?,?,?,?)",
        id,
        c.id,
        g.price,
        Date.now(),
      ).lastInsertRowid;
      change(id, -g.price, c.title, "sale:" + sale);
      return;
    }
    case "refund": {
      check(u.admin);
      const s = get("SELECT * FROM sales WHERE id=? AND refunded=0", int(d.id));
      check(s, "Покупка уже возвращена", 409);
      change(s.uid, s.price, "Возврат за главу", "refund:" + s.id);
      run("UPDATE sales SET refunded=1 WHERE id=?", s.id);
      notify(s.uid, "Возвращено монет за главу: " + s.price);
      return;
    }
    case "plusRefund": {
      check(u.admin);
      const p = get(
        "SELECT * FROM periods WHERE id=? AND refunded=0",
        int(d.id),
      );
      check(
        p && p.finish === describe(p.uid).untilMs,
        "Это не последний оплаченный период",
        409,
      );
      const amount =
        d.error === true
          ? -get("select delta from ledger where ref=?", "period:" + p.id).delta
          : quote(p);
      check(
        amount > 0 && amount === d.amount,
        "Сумма изменилась. Обновите страницу.",
        409,
      );
      change(
        p.uid,
        amount,
        d.error === true ? "Исправление списания Plus" : "Возврат Plus",
        "plusRefund:" + p.id,
      );
      run("UPDATE periods SET refunded=? WHERE id=?", amount, p.id);
      run("UPDATE people SET untilMs=0,renew=0 WHERE uid=?", p.uid);
      notify(p.uid, "Подписка Plus прекращена. Возвращено монет: " + amount);
      return;
    }
    case "subscribe": {
      const now = Date.now(),
        auto = Number(d.auto === true);
      check(
        !plus(describe(id)) && d.price === cost,
        "Plus уже активен или цена изменилась",
        409,
      );
      period(id, now, new Date(now).getUTCDate(), auto);
      run("INSERT INTO consent VALUES(?,?,?,?)", id, auto, cost, now);
      return;
    }
    case "renew": {
      const auto = Number(d.auto === true);
      check(
        plus(describe(id)) && d.price === cost,
        "Подписка закончилась",
        409,
      );
      run("UPDATE people SET renew=? WHERE uid=?", auto, id);
      run("INSERT INTO consent VALUES(?,?,?,?)", id, auto, cost, Date.now());
      return;
    }
    default:
      check(false, "Неизвестная операция", 404);
  }
}
module.exports = {
  access,
  gate,
  actions,
  plus,
  sweep,
  describe,
  publish,
  busy,
};
