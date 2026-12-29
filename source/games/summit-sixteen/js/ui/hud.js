/* Summit Sixteen — HUD. The road has no signs, so this is the signage: boards
 * read once and passed. The next call is the biggest thing on screen; the
 * speed, the meters and the charms are small boards at the edges; the
 * codriver's line is a caption on the bottom line. Nothing here animates
 * except a board leaving (120 ms, linear) and a charm inverting when it
 * fires (a cut, not a tween). */

export function makeHud() {
  const el = {
    speedVal: document.getElementById("speedVal"),
    gearVal: document.getElementById("gearVal"),
    hudMsg: document.getElementById("hudMsg"),
    subtitle: document.getElementById("subtitle"),
    noteStrip: document.getElementById("noteStrip"),
    debug: document.getElementById("debugHud"),
    flowPips: document.querySelectorAll("#flowPips i"),
    boostBar: document.getElementById("boostBar"),
    boostFill: document.querySelector("#boostBar > i"),
    condBar: document.getElementById("condBar"),
    condRow: document.getElementById("condRow"),
    condFill: document.querySelector("#condBar > i"),
    meters: document.getElementById("meters"),
    sweepRow: document.getElementById("sweepRow"),
    sweepBar: document.getElementById("sweepBar"),
    sweepFill: document.querySelector("#sweepBar > i"),
    charms: document.getElementById("charmRail"),
  };
  let lastTier = -1, lastBoost = -1, lastCond = -1, lastGrace = null;
  let sweepShown = false, lastSweep = -1;
  let msgTimer = 0, toastTimer = 0, msgLeave = 0;
  const toastEl = document.getElementById("toast");
  let lastSpeed = -1, lastGear = 0;
  let subTimer = 0;
  let chipCache = "";

  function update(car, dt) {
    const kmh = Math.round(Math.abs(car.vx) * 3.6);
    if (kmh !== lastSpeed) { el.speedVal.textContent = kmh; lastSpeed = kmh; }
    if (car.gear !== lastGear) { el.gearVal.textContent = String(car.gear); lastGear = car.gear; }
    if (msgTimer > 0) {
      msgTimer -= dt;
      // the one allowed transition: a board leaving fades for 120 ms so a
      // word is never cut off mid-read
      if (msgTimer <= 0) { el.hudMsg.classList.add("leaving"); msgLeave = 0.12; }
    } else if (msgLeave > 0) {
      msgLeave -= dt;
      if (msgLeave <= 0) el.hudMsg.classList.remove("on", "leaving");
    }
    if (subTimer > 0) {
      subTimer -= dt;
      if (subTimer <= 0) el.subtitle.classList.remove("on");
    }
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.remove("on");
    }
  }

  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add("on");
    toastTimer = 2.2;
  }

  /* Severity is never carried by hue any more: the numeral and the bent
   * arrow carry it. setColour stays for the settings sheet's sake (the
   * "safe" swap now lives in CSS, on the bars). */
  function setColour() { chipCache = ""; }

  /* THE BENT ARROW: the road ahead, drawn. A stem, then a turn whose angle
   * is the grade's — a hairpin turns all the way back, a flat barely
   * bends. Right-handers turn right; left-handers are the mirror. */
  const TURN = [180, 150, 120, 90, 64, 44, 28, 12];   // degrees, by gnum (hp … flat)
  const arrowCache = {};
  function arrowSvg(gnum, dir) {
    const key = gnum + ":" + dir;
    if (arrowCache[key]) return arrowCache[key];
    const th = (TURN[Math.max(0, Math.min(7, gnum))] * Math.PI) / 180;
    const x0 = 14, y0 = 78, y1 = 46, r = 16;
    const cx = x0 + r, cy = y1;
    const a = Math.PI + th;
    const ex = cx + r * Math.cos(a), ey = cy + r * Math.sin(a);
    const tx = -Math.sin(a), ty = Math.cos(a);          // heading at the arc's end
    const nx = -ty, ny = tx;
    const h = 12, w = 7;
    const tip = [ex + tx * h, ey + ty * h];
    const b1 = [ex + nx * w, ey + ny * w], b2 = [ex - nx * w, ey - ny * w];
    const f = (n) => n.toFixed(1);
    const inner =
      `<path d="M${x0},${y0} L${x0},${y1} A${r},${r} 0 0 1 ${f(ex)},${f(ey)}" stroke-width="4" stroke-linecap="square" stroke-linejoin="miter"/>` +
      `<polygon points="${f(tip[0])},${f(tip[1])} ${f(b1[0])},${f(b1[1])} ${f(b2[0])},${f(b2[1])}"/>`;
    const svg = `<svg class="arrow" viewBox="0 0 48 80" aria-hidden="true">` +
      (dir === 1 ? inner : `<g transform="translate(48 0) scale(-1 1)">${inner}</g>`) + `</svg>`;
    arrowCache[key] = svg;
    return svg;
  }

  /* the modifier line, in the codriver's own order: the caution first,
   * then what the corner does. A sign states a number and a name and
   * nothing else, so a corner with nothing to add has no line. */
  function modsOf(note, p) {
    const out = [];
    if (p.caution) out.push("caution");
    if (note.feat === "crest") out.push("over crest");
    if (note.feat === "jump") out.push("jump into");
    const m = note.mods || {};
    if (m.long) out.push("long");
    if (m.tightens) out.push("tightens " + m.tightens);
    if (m.opens) out.push("opens " + m.opens);
    if (m.offcamber) out.push("off camber");
    if (m.dontcut) out.push("don't cut");
    return out;
  }
  function gradeText(note) {
    if (note.grade === "hp") return "HP";
    if (note.grade === "flat") return "FLAT";
    return String(note.grade);
  }

  /* upcoming notes → the chip strip (skips DOM work when nothing changed).
   * The first is the next board: arrow, grade, distance, the modifier
   * line. The others are the far boards. Under 12 m the distance reads NOW
   * and a paint rule runs across the chip's foot. */
  function notes(list) {
    const key = list.map((u) => u.phrase.label + "|" + Math.round(u.dist / 10)).join(",");
    if (key === chipCache) return;
    chipCache = key;
    let html = "";
    list.forEach((u, i) => {
      const n = u.note, p = u.phrase;
      const now = u.dist < 12;
      const far = i > 0;
      const mods = modsOf(n, p);
      const cls = "call " + (far ? "far" : "next") + (p.caution ? " caution" : "") + (now ? " now" : "");
      const corner = n.kind === "corner";
      const head = corner
        ? arrowSvg(p.gnum, n.dir) + `<b class="grade">${gradeText(n)}</b>`
        : `<b class="word">${p.label}</b>`;
      const dist = now ? "NOW" : Math.round(u.dist) + " m";
      let meta;
      if (!far) {
        meta = `<span class="dist">${dist}</span>` + (mods.length ? `<span class="mods">${mods.join(" · ")}</span>` : "");
      } else {
        // a far board carries its distance and, at most, the one word that matters
        const one = p.caution ? "caution" : mods.length ? mods[mods.length - 1] : "";
        meta = `<span class="dist">${dist}</span>` + (one ? `<span class="mods">${one}</span>` : "");
      }
      html += `<div class="${cls}">${head}<div class="meta">${meta}</div></div>`;
    });
    el.noteStrip.innerHTML = html;
  }

  /* run meters: flow tier pips, boost bar, condition bar */
  function meters(R) {
    if (R.tier !== lastTier) {
      el.flowPips.forEach((p, i) => p.classList.toggle("on", i < R.tier));
      lastTier = R.tier;
    }
    /* grace, worn quietly: armed protection turns the lit pips to the sign
     * face. No label, no icon — the zone's cover is felt, never explained. */
    if (!!R.graceArmed !== lastGrace) {
      el.meters.classList.toggle("grace", !!R.graceArmed);
      lastGrace = !!R.graceArmed;
    }
    const b = Math.round(R.boost);
    if (b !== lastBoost) { el.boostFill.style.width = b + "%"; lastBoost = b; }
    el.boostBar.classList.toggle("firing", !!R.boostOn);
    const c = Math.round(R.condition);
    if (c !== lastCond) {
      el.condFill.style.width = c + "%";
      el.condBar.classList.toggle("low", c < 35);
      if (el.condRow) el.condRow.classList.toggle("low", c < 35);
      lastCond = c;
    }
    /* the Sweep's thin margin bar — the addendum's whole HUD allowance.
     * Full at three minutes in hand; red when they're close. */
    if (R.sweepOn && el.sweepRow) {
      if (!sweepShown) { el.sweepRow.style.display = "flex"; sweepShown = true; }
      const w = Math.round(Math.max(0, Math.min(1, (R.sweepMarginS || 0) / 180)) * 100);
      if (w !== lastSweep) {
        el.sweepFill.style.width = w + "%";
        const low = (R.sweepMarginS || 0) < 30;
        el.sweepBar.classList.toggle("low", low);
        el.sweepRow.classList.toggle("low", low);
        lastSweep = w;
      }
    } else if (sweepShown) { el.sweepRow.style.display = "none"; sweepShown = false; }
  }
  function showMeters(on) { el.meters.style.display = on ? "flex" : "none"; }

  /* the charm rail (HUD tier "everything"): every souvenir worn on the
   * dash as a small board. Its name, its fire count in paint, a paint
   * outline while it holds a charge or stands ready, and the inversion the
   * moment it fires. Rebuilt only when something changed; the flash is the
   * new board's own (stepped) animation. */
  let charmKey = "", charmFires = {};
  function charms(list) {
    if (!el.charms) return;
    const key = list.map((c) => c.id + ":" + (c.fires || 0) + ":" + (c.lit ? 1 : 0)).join("|");
    if (key === charmKey) return;
    charmKey = key;
    const next = {};
    let html = "";
    for (const c of list) {
      const was = charmFires[c.id];
      const fired = was != null && (c.fires || 0) > was;
      next[c.id] = c.fires || 0;
      const title = (c.rule || "").replace(/"/g, "&quot;");
      html += `<span class="charm${c.lit ? " lit" : ""}${fired ? " fired" : ""}" title="${title}">${c.name}${c.fires ? `<i>${c.fires}</i>` : ""}</span>`;
    }
    charmFires = next;
    el.charms.innerHTML = html;
  }

  /* a message board, top left. `kind` names the band: "incident" is red;
   * "border", "landmark", "road", "seed" and the rest are paint. */
  const KIND_LABEL = { incident: "Incident", border: "Border", landmark: "Landmark", road: "The road", seed: "Seed", save: "The marshals" };
  function message(text, seconds, kind) {
    if (!text) { el.hudMsg.classList.remove("on", "leaving"); msgTimer = 0; msgLeave = 0; return; }
    const k = kind || "road";
    el.hudMsg.className = "board msg on" + (k === "incident" ? " caution" : "");
    el.hudMsg.firstElementChild.textContent = KIND_LABEL[k] || k;
    el.hudMsg.lastElementChild.textContent = text;
    msgTimer = seconds || 3;
    msgLeave = 0;
  }

  function subtitle(text, seconds) {
    if (!text) { el.subtitle.classList.remove("on"); return; }
    el.subtitle.textContent = text;
    el.subtitle.classList.add("on");
    subTimer = seconds || 3.2;
  }

  function debug(text) {
    if (text == null) { el.debug.style.display = "none"; return; }
    el.debug.style.display = "block";
    el.debug.textContent = text;
  }

  return { update, message, subtitle, notes, meters, showMeters, charms, toast, debug, setColour };
}
