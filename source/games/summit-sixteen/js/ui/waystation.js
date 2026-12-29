/* Summit Sixteen — waystation and summary screens.
 *
 * Pure DOM: the run layer decides what is offered; this shows it and
 * reports the choice back. A waystation is a sign face with the
 * kilometre post beside it: the shelf is a list of rows (take one thing),
 * the roads are the arms of a fingerpost (where next). At a full car the
 * shelf asks for one back before it hands one over.
 */

const $ = (id) => document.getElementById(id);

const NAMES_A = ["Sawmill", "Lakeshore", "Birch", "Ferry", "Marsh", "Kettle", "Owl", "North", "Elk", "Charcoal", "Winter", "Quarry"];
const NAMES_B = ["Service", "Garage", "Halt", "Stop", "Depot", "Yard"];

export function waystationName(index, seedHash) {
  const a = NAMES_A[(seedHash + index * 7) % NAMES_A.length];
  const b = NAMES_B[(seedHash * 3 + index * 5) % NAMES_B.length];
  return a + " " + b;
}

const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/* the post column: a stack of stats, the first one big, the crest at the foot */
function statsHtml(list) {
  return list.filter(Boolean).map(([k, v], i) =>
    `<div class="stat${i === 0 ? " lg" : ""}"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("") +
    `<svg class="summitmark"><use href="#summitmark"/></svg>`;
}

export function makeWaystationUI() {
  const el = {
    screen: $("waystation"), over: $("wsOver"), name: $("wsName"), note: $("wsNote"), col: $("wsCol"),
    routes: $("routeCards"), end: $("btnEndHere"), seed: $("wsSeed"), noCard: $("btnNoCard"),
    stageCards: $("wsStageCards"), stageRoutes: $("wsStageRoutes"), cards: $("wsCards"), build: $("wsBuild"),
    numbers: $("wsNumbers"), car: $("wsCar"), album: $("sumAlbum"),
    shelfHint: $("wsShelfHint"), routeHint: $("wsRouteHint"),
    hand: $("wsHand"), handHint: $("wsHandHint"), handChips: $("wsHandChips"), trade: $("btnTrade"), reroll: $("btnReroll"),
    sum: $("summary"), sumOver: $("sumOver"), sumTitle: $("sumTitle"), sumGrid: $("sumGrid"), sumSeen: $("sumSeen"),
    sumUnder: $("sumUnder"), sumCol: $("sumCol"),
    again: $("btnAgain"), same: $("btnSameSeed"), share: $("btnShare"), card: $("btnCard"), map: $("sumMap"),
  };

  /* The route, drawn as the line it was. North is wherever the journey
   * went — the line is normalised to fit, because the shape is the story
   * and the compass is not. Board ink; the start an open circle, the end
   * a dot of paint. */
  function drawMap(path) {
    const cv = el.map;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!path || path.length < 3) { cv.style.display = "none"; return; }
    cv.style.display = "block";
    let x0 = 1e18, x1 = -1e18, z0 = 1e18, z1 = -1e18;
    for (const [x, z] of path) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const pad = 14;
    const sc = Math.min((cv.width - pad * 2) / Math.max(1, x1 - x0), (cv.height - pad * 2) / Math.max(1, z1 - z0));
    const ox = (cv.width - (x1 - x0) * sc) / 2, oz = (cv.height - (z1 - z0) * sc) / 2;
    const px = (p) => [ox + (p[0] - x0) * sc, oz + (p[1] - z0) * sc];
    ctx.beginPath();
    ctx.strokeStyle = "#16191b";
    ctx.lineWidth = 3;
    ctx.lineJoin = "miter";
    const [sx, sy] = px(path[0]);
    ctx.moveTo(sx, sy);
    for (let i = 1; i < path.length; i++) { const [x, y] = px(path[i]); ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.fillStyle = "#f1ede4";
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const [ex, ey] = px(path[path.length - 1]);
    ctx.fillStyle = "#f2b21b";
    ctx.beginPath(); ctx.arc(ex, ey, 7, 0, Math.PI * 2); ctx.fill();
  }

  /* The share card: the journey as one sign — the line it drew, the
   * numbers that matter, the seed to drive it yourself. Composed on a
   * canvas and saved as a PNG; nothing leaves the machine unless the
   * player posts it somewhere. */
  function composeCard(card, path) {
    const W = 1200, H = 630;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    const COND = '600 %dpx "Barlow Condensed", "Arial Narrow", sans-serif';
    const SANS = '%s %dpx "Barlow", "Segoe UI", sans-serif';
    const font = (tpl, size, w) => tpl.replace("%s", w || "600").replace("%d", size);
    const POST = "#f1ede4", BOARD = "#16191b", PAINT = "#f2b21b", VERGE = "#7f8a86";
    ctx.fillStyle = POST;
    ctx.fillRect(0, 0, W, H);
    // the board edge and the paint band along the foot
    ctx.fillStyle = BOARD;
    ctx.fillRect(0, 0, W, 8); ctx.fillRect(0, H - 8, W, 8); ctx.fillRect(0, 0, 8, H); ctx.fillRect(W - 8, 0, 8, H);
    ctx.fillStyle = PAINT;
    ctx.fillRect(8, H - 20, W - 16, 12);
    // the route — board ink, the end a dot of paint, centre-right
    if (path && path.length > 2) {
      let x0 = 1e18, x1 = -1e18, z0 = 1e18, z1 = -1e18;
      for (const [x, z] of path) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      const bx = 600, by = 80, bw = 520, bh = 440;
      const sc = Math.min(bw / Math.max(1, x1 - x0), bh / Math.max(1, z1 - z0));
      const ox = bx + (bw - (x1 - x0) * sc) / 2, oz = by + (bh - (z1 - z0) * sc) / 2;
      const px = (p) => [ox + (p[0] - x0) * sc, oz + (p[1] - z0) * sc];
      ctx.beginPath();
      ctx.strokeStyle = BOARD;
      ctx.lineWidth = 5;
      ctx.lineJoin = "miter";
      const [sx, sy] = px(path[0]);
      ctx.moveTo(sx, sy);
      for (let i = 1; i < path.length; i++) { const [x, y] = px(path[i]); ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.fillStyle = POST; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const [ex, ey] = px(path[path.length - 1]);
      ctx.fillStyle = PAINT;
      ctx.beginPath(); ctx.arc(ex, ey, 11, 0, Math.PI * 2); ctx.fill();
    }
    // the words: a label, the marque, the distance, the record
    ctx.fillStyle = VERGE;
    ctx.font = font(SANS, 18);
    ctx.fillText("A N   E N D L E S S   R A L L Y   R O G U E L I K E", 64, 92);
    ctx.fillStyle = BOARD;
    ctx.font = font(COND, 128);
    ctx.fillText("SUMMIT SIXTEEN", 58, 200);
    ctx.font = font(COND, 88);
    ctx.fillText((card.dist / 1000).toFixed(1) + " km", 62, 300);
    ctx.fillStyle = BOARD;
    ctx.font = font(SANS, 24, "500");
    ctx.fillText(Math.round(card.score).toLocaleString() + " points · " + card.waystations + " waystations", 64, 344);
    ctx.fillStyle = VERGE;
    ctx.font = font(SANS, 22, "400");
    ctx.fillText(card.countries, 64, 378);
    if (card.moment) {
      ctx.fillStyle = BOARD;
      ctx.font = font(SANS, 24, "400");
      // wrap the one moment onto two lines if it runs long
      const words = card.moment.split(" ");
      let line = "", y = 440;
      for (const w of words) {
        const t = line ? line + " " + w : w;
        if (ctx.measureText(t).width > 470) { ctx.fillText(line, 64, y); y += 32; line = w; }
        else line = t;
      }
      if (line) ctx.fillText(line, 64, y);
    }
    ctx.fillStyle = VERGE;
    ctx.font = font(SANS, 16);
    ctx.fillText("S E E D", 64, 540);
    ctx.fillStyle = BOARD;
    ctx.font = font(COND, 40);
    ctx.fillText(card.seed, 64, 578);
    ctx.fillStyle = VERGE;
    ctx.font = font(SANS, 16);
    ctx.textAlign = "right";
    ctx.fillText("Q U I N N S A V I T T . C O M / G A M E S / O V E R C R E S T", W - 64, 578);
    ctx.textAlign = "left";
    return cv;
  }

  function pips(n) {
    let h = "";
    for (let i = 1; i <= 4; i++) h += `<i class="${i <= n ? "on" : ""}"></i>`;
    return h;
  }

  /* Tulip diagrams: each route archetype drawn the way a roadbook draws a
   * junction — a dot where you are, an arrow where the road goes, and the
   * character of the road in the line between. Board ink on the face. */
  const TULIP = {
    flow:   { d: "M14,56 C14,42 30,46 30,32 C30,22 20,24 20,12", s: [14, 56], e: [20, 12] },
    tech:   { d: "M16,56 V46 H30 V36 H16 V26 H28 V12", s: [16, 56], e: [28, 12] },
    fast:   { d: "M22,56 V12", s: [22, 56], e: [22, 12] },
    crests: { d: "M22,56 V12", s: [22, 56], e: [22, 12], x: "M14,41 C17,34 27,34 30,41 M14,27 C17,20 27,20 30,27" },
    calm:   { d: "M16,56 C16,42 27,38 27,26 C27,17 22,16 22,12", s: [16, 56], e: [22, 12], x: "M7,24 a5.5,3.8 0 1 0 11,0 a5.5,3.8 0 1 0 -11,0" },
    mixed:  { d: "M15,56 V44 C15,36 29,38 29,28 V12", s: [15, 56], e: [29, 12] },
  };
  function tulipSvg(key) {
    const t = TULIP[key] || TULIP.mixed;
    return `<svg viewBox="0 0 44 64" aria-hidden="true">` +
      (t.x ? `<path d="${t.x}" fill="none" stroke="currentColor" stroke-width="2" opacity="0.5"/>` : "") +
      `<path d="${t.d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="square" stroke-linejoin="miter"/>` +
      `<circle cx="${t.s[0]}" cy="${t.s[1]}" r="2.7" fill="currentColor"/>` +
      `<path d="M${t.e[0] - 4.5},${t.e[1] + 7.5} L${t.e[0]},${t.e[1] - 1} L${t.e[0] + 4.5},${t.e[1] + 7.5} Z" fill="currentColor"/>` +
      `</svg>`;
  }

  function kindLabel(c) {
    if (c.kind === "part") return "Part";
    if (c.kind === "service") return "Service";
    // the Sweep's own wing wears its contract on the label
    return (c.modeOnly === "sweep" ? "Sweep souvenir · " : "Souvenir · ") + c.rarity;
  }

  function renderBuild(list) {
    el.build.innerHTML = list.length
      ? list.map((d) => `<span class="chip ${d.kind === "part" ? "part" : ""}" title="${esc(d.rule)}">${esc(d.name)}</span>`).join("")
      : `<span class="none">Stock Kestrel. Nothing bolted on yet.</span>`;
  }
  /* the spec sheet: once anything has moved off stock, the stock lines
   * stand down and only the numbers the build has bent are shown */
  function renderNumbers(numbers) {
    let list = numbers || [];
    if (list.some(([, v]) => v !== "stock")) list = list.filter(([, v]) => v !== "stock");
    if (el.numbers) el.numbers.innerHTML = list
      .map(([k, v]) => `<span class="${v === "stock" ? "stock" : ""}"><i>${esc(k)}</i><b>${esc(v)}</b></span>`).join("");
  }
  function renderCol(o) {
    const slots = o.slots || { cap: 8, used: 0 };
    el.col.innerHTML = statsHtml([
      ["Distance", (o.dist / 1000).toFixed(1) + " km"],
      ["Time", o.time || "–"],
      ["Score", Math.round(o.score).toLocaleString()],
      ["Car", Math.round(o.cond) + " %"],
      ["Saves", String(o.saves != null ? o.saves : 0)],
      ["Slots", slots.used + " of " + slots.cap],
      ["Rerolls", (o.rerolls || 0) + " left"],
      o.sweep ? ["Sweep", o.sweep] : null,
    ]);
  }

  /* opts: {index, name, dist, score, cond, saves, time, sweep, note, numbers[],
   *        cards[], routes[], build[], seedStr, slots{cap,used}, rerolls, handBack[],
   *        onCard(i, def, giveId), onReroll()→{cards, rerolls}|null, refresh()→{build, numbers, slots, saves, cond, rerolls},
   *        onNoCard(), onRoute(i, route), onEnd()} */
  function show(opts) {
    el.over.textContent = "Waystation " + (opts.index + 1);
    el.name.textContent = opts.name;
    el.seed.textContent = opts.seedStr;
    let cards = opts.cards || [];
    let slots = opts.slots || { cap: 8, used: 0 };
    let rerolls = opts.rerolls || 0;
    const full = () => slots.used >= slots.cap;
    el.note.textContent = full() && cards.some((c) => c.kind === "souvenir")
      ? "The car is full. Take one thing and hand one back, or travel on as you are."
      : opts.note;
    renderBuild(opts.build || []);
    renderNumbers(opts.numbers || []);
    renderCol(Object.assign({}, opts, { slots, rerolls }));

    // the pending trade at a full car: a row chosen, a chip chosen
    let pickAt = -1, giveId = null;
    const refreshAfterPick = () => {
      if (!opts.refresh) return;
      const r = opts.refresh();
      if (!r) return;
      renderBuild(r.build || []);
      renderNumbers(r.numbers || []);
      if (r.slots) slots = r.slots;
      if (r.rerolls != null) rerolls = r.rerolls;
      renderCol(Object.assign({}, opts, r, { slots, rerolls }));
    };
    const toRoutes = (taken) => {
      el.stageCards.style.display = "none";
      el.stageRoutes.style.display = "block";
      if (el.car) el.car.style.display = "none";
      if (el.routeHint) el.routeHint.textContent = taken ? taken + " is in the car." : "";
    };
    const take = (i, c, give) => {
      opts.onCard(i, c, give || null);
      refreshAfterPick();
      toRoutes(c.kind === "service" ? "" : c.name);
    };
    const paintTrade = () => {
      const c = cards[pickAt];
      el.cards.querySelectorAll(".shelf-row").forEach((b, i) => b.classList.toggle("picked", i === pickAt));
      el.hand.style.display = pickAt >= 0 ? "block" : "none";
      if (pickAt >= 0) {
        el.handHint.textContent = `${c.name} goes in its place. The one you give up is gone for the journey.`;
        el.handChips.innerHTML = (opts.handBack || []).map((h) =>
          `<button class="chip${h.id === giveId ? " give" : ""}" data-id="${esc(h.id)}" title="${esc(h.rule)}">${esc(h.name)}</button>`).join("");
      }
      const ready = pickAt >= 0 && giveId;
      el.trade.style.display = ready ? "" : "none";
      if (ready) {
        const g = (opts.handBack || []).find((h) => h.id === giveId);
        el.trade.textContent = `Take ${c.name} · hand back ${g ? g.name : ""}`;
      }
    };
    el.handChips.onclick = (e) => {
      const b = e.target.closest("button.chip");
      if (!b) return;
      giveId = giveId === b.dataset.id ? null : b.dataset.id;
      paintTrade();
    };
    el.trade.onclick = () => { if (pickAt >= 0 && giveId) take(pickAt, cards[pickAt], giveId); };

    const renderShelf = () => {
      el.cards.innerHTML = "";
      pickAt = -1; giveId = null;
      cards.forEach((c, i) => {
        const b = document.createElement("button");
        b.className = "shelf-row" + (c.rarity === "exotic" || c.rarity === "fabled" ? " band" : "");
        b.innerHTML =
          `<div><div class="k">${esc(kindLabel(c))}${c.syn ? `<b>Touches the build</b>` : ""}</div><div class="nm">${esc(c.name)}</div></div>` +
          `<div class="rule">${esc(c.rule)}</div>` +
          `<div class="blurb">${esc(c.blurb || "")}</div>`;
        b.addEventListener("click", () => {
          // a souvenir at a full car: choose what goes before it comes
          if (c.kind === "souvenir" && full() && (opts.handBack || []).length) {
            pickAt = pickAt === i ? -1 : i;
            if (pickAt < 0) giveId = null;
            paintTrade();
            return;
          }
          take(i, c, null);
        });
        el.cards.appendChild(b);
      });
      paintTrade();
      if (el.shelfHint) el.shelfHint.textContent = full() && cards.some((c) => c.kind === "souvenir")
        ? `${slots.cap} slots, all full. Taking one means giving one up.`
        : "Souvenirs change the rules. Parts change the numbers.";
      el.reroll.style.display = opts.onReroll ? "" : "none";
      el.reroll.disabled = rerolls <= 0;
      el.reroll.textContent = rerolls > 0 ? `Reroll the shelf · ${rerolls} left` : "No rerolls left";
    };
    if (el.car) el.car.style.display = "";
    if (cards.length) {
      el.stageCards.style.display = "block";
      el.stageRoutes.style.display = "none";
      renderShelf();
    } else {
      el.stageCards.style.display = "none";
      toRoutes("");
    }
    el.reroll.onclick = () => {
      if (!opts.onReroll || rerolls <= 0) return;
      const r = opts.onReroll();
      if (!r) return;
      cards = r.cards || [];
      rerolls = r.rerolls || 0;
      renderCol(Object.assign({}, opts, { slots, rerolls }));
      renderShelf();
    };
    // taking nothing is a real choice (owner asked for it): straight to
    // the roads, the shelf left as found, nothing reported to the run
    if (el.noCard) el.noCard.onclick = () => {
      toRoutes("");
      // still nothing reported to the run; the marshals' book only notes the choice
      if (opts.onNoCard && cards.length) opts.onNoCard();
    };
    el.routes.innerHTML = "";
    opts.routes.forEach((r, i) => {
      const b = document.createElement("button");
      b.className = "arm";
      b.innerHTML = `<div class="arm-in">` +
        `<div class="tulip">${tulipSvg(r.key)}</div>` +
        `<div class="r-body">` +
        `<div class="tag">${esc(r.tag)}${r.changes ? " · into " + esc(r.biomeName) : ""}` +
        `${r.suits ? `<b>Suits the build</b>` : ""}</div>` +
        `<div class="name">${esc(r.name)}</div>` +
        `<div class="desc">${esc(r.desc)}</div>` +
        `</div>` +
        `<div class="r-num"><div class="km">${(r.len / 1000).toFixed(1)}<i>KM</i></div>` +
        `<div class="meta"><span>${esc(r.reward)}</span><span class="danger">${pips(r.danger)}</span></div></div>` +
        `</div>`;
      b.addEventListener("click", () => { hide(); opts.onRoute(i, r); });
      el.routes.appendChild(b);
    });
    el.end.onclick = () => { hide(); opts.onEnd(); };
    el.screen.classList.add("on");
    document.body.classList.add("stopped");   // the top-left boards stand down while a sheet is up
  }
  function hide() { el.screen.classList.remove("on"); document.body.classList.remove("stopped"); }

  /* opts.stats is the full record as [label, value] pairs; the five the
   * post column carries are lifted out of it by name. */
  const COL_KEYS = ["Distance", "Score", "Time", "Waystations", "Seed"];
  function showSummary(opts) {
    el.sumOver.textContent = opts.over || "The journey ends";
    el.sumOver.className = "over" + (opts.caution ? " caution" : "");
    el.sumTitle.textContent = opts.title;
    const stats = opts.stats || [];
    const byKey = Object.fromEntries(stats);
    el.sumCol.innerHTML = statsHtml(COL_KEYS.filter((k) => byKey[k] != null).map((k) => [k, byKey[k]]));
    el.sumGrid.innerHTML = stats.filter(([k]) => !COL_KEYS.includes(k) && k !== "Countries")
      .map(([k, v]) => `<div class="stat md"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("");
    if (el.sumUnder) el.sumUnder.textContent = byKey.Countries || "";
    /* The diary. Every landmark this journey drove, named and dated by
     * light and weather — the part of a summary worth reading rather than
     * scanning. Absent entirely when there is nothing to say, because an
     * empty "LANDMARKS: none" heading is a reproach and this is a record,
     * not a scorecard. */
    const seen = opts.seen || [];
    const moments = opts.moments || [];
    let left = "", right = "";
    /* The moments first: the three sentences the journey earned. */
    if (moments.length) {
      left += `<div class="sum-seen"><h4>Moments</h4><ul>${moments.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>`;
    }
    if (seen.length) {
      const shown = seen.slice(-6);
      right +=
        `<div class="sum-seen"><h4>Landmarks</h4><ul>${shown.map((t) => {
          const i = t.indexOf(" · ");
          return i < 0 ? `<li>${esc(t)}</li>` : `<li>${esc(t.slice(0, i))}<span>${esc(t.slice(i))}</span></li>`;
        }).join("")}</ul>` +
        (seen.length > shown.length ? `<div class="more">and ${seen.length - shown.length} more</div>` : "") + `</div>`;
    }
    /* the marshals' book: what this journey was marked for. Name and the
     * line under it, nothing else; a journey that earned nothing shows
     * no heading at all (a record, not a scorecard) */
    const earned = opts.earned || [];
    if (earned.length) {
      left += `<div class="sum-seen"><h4>Marked for</h4><ul class="ach-earned">${earned.map((a) =>
        `<li><b>${esc(a.name)}</b><span>${esc(a.desc)}</span></li>`).join("")}</ul></div>`;
    }
    el.sumSeen.innerHTML = (left || right) ? `<div>${left}</div><div>${right}</div>` : "";
    el.sumSeen.style.display = (left || right) ? "" : "none";
    /* the crew's album: the stills from every cinematic cut the driver
     * rode out — this run only, gone with the page (film, not archive) */
    if (el.album) {
      const album = opts.album || [];
      el.album.innerHTML = album.length
        ? `<h4>The crew's album</h4><div class="album">` + album.map((a, i) =>
          `<figure data-i="${i}" title="Open full size"><img src="${a.img}" alt="${esc(a.kind)} still"><figcaption>${esc(a.kind)} · ${a.km} km</figcaption></figure>`).join("") + `</div>`
        : "";
      el.album.style.display = album.length ? "" : "none";
      el.album.style.marginTop = "24px";
      /* clicking a still opens it full size in a new tab (owner ask). A
       * data: URL cannot be a top-level page any more, so it rides a blob
       * URL — and the open happens inside the click, or blockers eat it. */
      el.album.onclick = (e) => {
        const fig = e.target.closest ? e.target.closest("figure[data-i]") : null;
        if (!fig) return;
        const a = album[parseInt(fig.dataset.i, 10)];
        if (!a || !a.img) return;
        try {
          const mime = (/^data:(.*?);/.exec(a.img) || [])[1] || "image/jpeg";
          const bin = atob(a.img.slice(a.img.indexOf(",") + 1));
          const buf = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
          const url = URL.createObjectURL(new Blob([buf], { type: mime }));
          window.open(url, "_blank");
          setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (err) { /* a blocked popup or a mangled still: the thumbnail stays */ }
      };
    }
    drawMap(opts.path);
    if (el.share) {
      el.share.style.display = opts.shareUrl ? "" : "none";
      el.share.onclick = () => {
        try {
          navigator.clipboard.writeText(opts.shareUrl);
          el.share.textContent = "Link copied";
          setTimeout(() => { el.share.textContent = "Copy link"; }, 1600);
        } catch (e) { /* clipboard unavailable: the seed is on screen anyway */ }
      };
    }
    if (el.card) {
      el.card.style.display = opts.card ? "" : "none";
      el.card.onclick = () => {
        try {
          const cv = composeCard(opts.card, opts.path);
          cv.toBlob((blob) => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = "summit-sixteen-" + (opts.card.seed || "journey").replace(/[^\w-]+/g, "-") + ".png";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 4000);
          });
          el.card.textContent = "Card saved";
          setTimeout(() => { el.card.textContent = "Save card"; }, 1600);
        } catch (e) { /* canvas/download unavailable: the summary is still on screen */ }
      };
    }
    el.again.onclick = () => { el.sum.classList.remove("on"); document.body.classList.remove("stopped"); opts.onAgain(); };
    el.same.onclick = () => { el.sum.classList.remove("on"); document.body.classList.remove("stopped"); opts.onSame(); };
    el.sum.classList.add("on");
    document.body.classList.add("stopped");
  }

  return { show, hide, showSummary };
}
