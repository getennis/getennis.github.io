// The scoreboard on the home page: data/tables.json, written by the bot once an hour.
(function () {
  const LEVEL_NAMES = ["רמה 1", "רמה 2", "רמה 3", "רמה 4", "רמה 5"];
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Deep link: ?city=jerusalem|tel-aviv|haifa (Hebrew city names work too) preselects the
  // city filter; #board (or a city param) scrolls to the board and highlights it.
  // Only the city slug is read from the URL - no personal data, nothing persisted.
  const CITY_SLUGS = { jerusalem: "ירושלים", "tel-aviv": "תל אביב", tel_aviv: "תל אביב", telaviv: "תל אביב", haifa: "חיפה" };
  const CITY_TO_SLUG = { "ירושלים": "jerusalem", "תל אביב": "tel-aviv", "חיפה": "haifa" };
  function cityFromQuery() {
    let raw = "";
    try { raw = (new URLSearchParams(location.search).get("city") || "").trim(); } catch (e) { /* no query */ }
    return raw ? (CITY_SLUGS[raw.toLowerCase()] || raw.replace(/-/g, " ")) : "all";
  }
  const deepLink = location.hash === "#board" || cityFromQuery() !== "all";
  let data = null, level = "רמה 3", city = cityFromQuery(), levelPicked = false;

  function syncCityUrl() {
    try {
      const u = new URL(location.href);
      if (city === "all") u.searchParams.delete("city");
      else u.searchParams.set("city", CITY_TO_SLUG[city] || city);
      history.replaceState(null, "", u);
    } catch (e) { /* file:// etc. */ }
  }
  function flashBoard() {
    if (!deepLink) return;
    const sec = document.getElementById("board-section") || $("board");
    if (!sec) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const y = sec.getBoundingClientRect().top + window.pageYOffset - 76;
    window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "instant" });
    sec.classList.add("board-flash");
    setTimeout(() => sec.classList.remove("board-flash"), 2400);
  }
  // Challenge links come from the bot. Current text: "אתגר את <name>\nch=<code>" - a clean name
  // line, the player's code at the end. Legacy exports ("אתגר את <name> (<code>)", "אתגר <code>")
  // are rewritten to that clean form here, so the prefilled WhatsApp message never shows a code
  // next to the name even before the bot's next hourly export. Then the attribution token goes
  // on its own last line: "<challenge text>\nref=site-board". challenges.py target_code() parses
  // all of these, including when WhatsApp flattens the newlines to spaces.
  // Telegram fallback links pass through unchanged - ?start= cannot carry a ref token.
  function challengeHref(raw) {
    if (!raw) return "";
    const m = /^https:\/\/wa\.me\/(\d{7,15})(?:\?text=([^&]*))?$/.exec(raw);
    if (m) {
      let txt = "";
      try { txt = decodeURIComponent((m[2] || "").replace(/\+/g, " ")); } catch (e) { txt = m[2] || ""; }
      txt = txt.replace(/[ \t\r\n]+ref=[a-z0-9-]+\s*$/i, "");  // re-added below, on its own line
      const legacy = /^אתגר את (.+?) \(([a-z0-9]{6,12})\)$/i.exec(txt);
      const bare = /^אתגר ([a-z0-9]{6,12})$/i.exec(txt);
      if (legacy) txt = "אתגר את " + legacy[1] + "\nch=" + legacy[2].toLowerCase();
      else if (bare) txt = "אתגר שחקן מהטבלה\nch=" + bare[1].toLowerCase();
      if (txt) txt += "\nref=site-board";
      return "https://wa.me/" + m[1] + "?text=" + encodeURIComponent(txt);
    }
    return /^https:\/\/t\.me\/[A-Za-z0-9_]+\?start=ch_[a-z0-9]{6,12}$/i.test(raw) ? raw : "";
  }

  function pills(el, items, current, cls, onPick) {
    el.innerHTML = items.map((it) =>
      `<button type="button" class="pill ${cls}" aria-pressed="${it.v === current}" data-v="${esc(it.v)}"` +
      (it.aria ? ` aria-label="${esc(it.aria)}"` : "") + `>${esc(it.label)}</button>`).join("");
    el.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => onPick(b.dataset.v)));
  }

  function soon() {
    const need = data.min || 8, have = data.ranked || 0;
    $("board-sub").textContent = data.players ? `כבר ${data.players} שחקנים רשומים` : "הרישום פתוח";
    $("board").innerHTML =
      `<div class="soon"><div class="big-num">${have}/${need}</div>` +
      `<h3>טבלת הדירוג נפתחת בקרוב</h3>` +
      `<p>הטבלה עולה כשיש ${need} שחקנים עם משחק מאושר. כל משחק שמדווחים לרוני מקרב אותה – ` +
      `אולי המשחק הבא שלך יפתח אותה 🎾</p>` +
      `<div class="meter" aria-hidden="true"><i style="inline-size:${Math.min(100, Math.round(100 * have / need))}%"></i></div>` +
      `<p><a class="btn ball" href="https://wa.me/972515564580?text=%D7%94%D7%99%D7%99%0Aref%3Dsite">להתחיל עם הבוט</a></p></div>`;
  }

  function render() {
    const rows = (data.tables[level] || []).filter((r) => city === "all" || r.city === city);
    const cities = Array.from(new Set(Object.values(data.tables).flat().map((r) => r.city).filter(Boolean)));
    if (city !== "all" && !cities.includes(city)) cities.push(city);
    pills($("levels"), LEVEL_NAMES.map((n) => ({ v: n, label: n.split(" ")[1], aria: n })), level, "",
      (v) => { level = v; levelPicked = true; render(); });
    pills($("cities"), [{ v: "all", label: "כל הערים" }].concat(cities.map((c) => ({ v: c, label: c }))), city, "city",
      (v) => { city = v; syncCityUrl(); render(); });
    $("board-sub").textContent = `${level} · ${city === "all" ? "כל הערים" : city} · עודכן ${data.updated || ""}`;
    if (!rows.length) {
      $("board").innerHTML = `<div class="board"><div class="empty">עוד אין שחקנים בטבלה הזו – אולי תהיו הראשונים 🎾</div></div>`;
      return;
    }
    const head = `<div class="r head"><div>מקום</div><div>שחקן/ית</div><div>עיר</div><div>מאזן</div><div>רצף ניצחונות</div><div>נקודות</div><div></div></div>`;
    const body = rows.map((r, i) => {
      const move = r.move > 0 ? `<span class="up" aria-label="עלה ${r.move}">▲${r.move}</span>` :
        r.move < 0 ? `<span class="down" aria-label="ירד ${-r.move}">▼${-r.move}</span>` : "";
      const av = r.anon ? esc(r.emoji) : esc(r.name.charAt(0));
      return `<div class="r in" style="animation-delay:${(i * 0.04).toFixed(2)}s">` +
        `<div class="rank"><b>${r.rank}</b>${move}</div>` +
        `<div class="who"><span class="av">${av}</span><span>${esc(r.name)}</span>${r.new ? '<span class="tag">חדש/ה</span>' : ""}</div>` +
        // .meta is invisible on a wide screen (its cells sit in the table's columns); on a phone it's the line
        // under the name
        `<div class="meta"><div class="city-c">${esc(r.city || "")}</div>` +
        `<div class="rec" data-label="מאזן">${r.wins}–${r.losses}</div>` +
        (r.streak >= 2 ? `<div class="streak">${r.streak} ברצף</div>` : `<div class="streak none">–</div>`) +
        `</div><div class="pts">${r.points}</div>` +
        // the challenge link comes from the bot (services/challenges.py) - see challengeHref()
        `<div class="ch">${challengeHref(r.challenge || "") ?
          `<a class="ch-btn" href="${esc(challengeHref(r.challenge))}" target="_blank" rel="noopener" aria-label="לאתגר את ${esc(r.name)} למשחק">⚔️ אתגר</a>` : ""}</div></div>`;
    }).join("");
    $("board").innerHTML = `<div class="board"><div class="grid">${head}${body}</div></div>`;
  }

  function ticker() {
    const items = data.recent || [];
    if (!data.ready || !items.length) return;
    const html = items.concat(items).map((t) => `<span>${esc(t)}</span>`).join("");
    $("ticker-items").innerHTML = html;
    $("ticker").hidden = false;
  }

  fetch("data/tables.json", { cache: "no-store" })
    .then((r) => r.json())
    .then((d) => {
      data = d;
      if (!d.ready) return soon();
      if (!levelPicked) {
        const inCity = LEVEL_NAMES.filter((n) => (d.tables[n] || []).some((r) => city === "all" || r.city === city));
        const withRows = inCity.length ? inCity : LEVEL_NAMES.filter((n) => (d.tables[n] || []).length);
        level = withRows.includes("רמה 3") ? "רמה 3" : (withRows[0] || "רמה 3");
      }
      $("filters").hidden = false;
      $("legend").hidden = false;
      render();
      ticker();
      flashBoard();
    })
    .catch(() => { $("board-sub").textContent = "הטבלה לא נטענה כרגע – נסו שוב בעוד רגע."; });
})();
