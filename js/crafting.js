/* Craftable items page (#/crafting[?cat=<key>]). Data: window.CRAFTING, generated from the game files. */
(function () {
  "use strict";
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Item creation feats, their list id in rules/item_creation.mes and the caster level the feat needs (D&D 3.5). */
  const CATS = [
    { key: "potions", c: 1, name: "Potions", feat: "Brew Potion", featCl: 3 },
    { key: "scrolls", c: 2, name: "Scrolls", feat: "Scribe Scroll", featCl: 1 },
    { key: "wands", c: 3, name: "Wands", feat: "Craft Wand", featCl: 5 },
    { key: "wondrous", c: 5, name: "Wondrous Items", feat: "Craft Wondrous Item", featCl: 3 },
    { key: "arms", c: "maa", name: "Magic Arms & Armor", feat: "Craft Magic Arms and Armor", featCl: 5 },
    { key: "rings", c: 7, name: "Rings", feat: "Forge Ring", featCl: 12 },
    { key: "rods", c: 4, name: "Rods", feat: "Craft Rod", featCl: 9 },
    { key: "staves", c: 6, name: "Staves", feat: "Craft Staff", featCl: 12 },
  ];
  /* Base price per spell level × caster level (spell level 0 counts as ½). Used to read the caster level back from the price. */
  const UNIT = { 1: 50, 2: 25, 3: 750 };

  /* The Steam edition caps characters at level 10: highest spell level each class reaches by then. Domain lists count as cleric. */
  const LEVEL_CAP = 10;
  const MAX_SPELL = { Clr: 5, Wiz: 5, Sor: 5, Drd: 5, Brd: 4, Pal: 2, Rgr: 2 };
  function castableAtCap(ref) {
    const s = typeof ref === "number" ? window.CRAFTING.spells[ref] : null;
    if (!s || !s.l.length) return true;
    return s.l.some((e) => {
      const m = e.match(/^(.+?)\s+(\d+)$/);
      if (!m) return true;
      const max = MAX_SPELL[m[1]] ?? 5;
      return +m[2] <= max;
    });
  }
  /* Reasons an entry can't be crafted by a level 10 character (empty = craftable). */
  function capProblems(cl, featCl, needAll, needAny) {
    const out = [];
    if (featCl > LEVEL_CAP) out.push(`the feat needs caster level ${featCl}`);
    if (cl > LEVEL_CAP) out.push(`needs caster level ${cl}`);
    needAll.filter((r) => !castableAtCap(r)).forEach((r) => out.push(`${spellName(r)} is above the spell levels reachable by level ${LEVEL_CAP}`));
    if (needAny.length && !needAny.some(castableAtCap)) out.push(`none of ${needAny.map(spellName).join(" / ")} is castable by level ${LEVEL_CAP}`);
    return out;
  }
  const capBadge = (probs) => (probs.length ? ` <span class="tag cap" title="${esc("Not craftable at level " + LEVEL_CAP + ": " + probs.join("; "))}">Above level ${LEVEL_CAP}</span>` : "");
  const capNote = (probs) => (probs.length ? `<p class="warn-txt">✖ Not craftable with the level ${LEVEL_CAP} cap: ${esc(probs.join("; "))}.</p>` : "");

  const gp = (n) => Math.round(n).toLocaleString("en-US") + " gp";
  const spell = (ref) => (typeof ref === "number" ? window.CRAFTING.spells[ref] : null);
  const spellName = (ref) => (spell(ref) ? spell(ref).n : String(ref));
  const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);

  function casterLevel(it) {
    if (it.r.cl) return it.r.cl;
    if (UNIT[it.c] && it.sp && it.sp.length) {
      const sl = Math.max(it.sp[0][2], 0.5);
      return Math.max(1, Math.round(it.w / (UNIT[it.c] * sl)));
    }
    return null;
  }

  function prettyProp(p) {
    const [name, ...args] = p;
    const a = args
      .filter((x) => x !== "" && x !== "0")
      .map((x) => x.replace(/^(saving_throw_|skill_|stat_|D20DT_)/, "").replace(/_/g, " "));
    return name + (a.length ? ` (${a.join(", ")})` : "");
  }

  function spellBlock(ref) {
    const s = spell(ref);
    if (!s) return `<li><b>${esc(ref)}</b></li>`;
    return `<li><b>${esc(s.n)}</b>${s.s ? ` <small>· ${esc(s.s)}${s.l.length ? " · " + esc(s.l.join(", ")) : ""}</small>` : ""}
      ${s.d ? `<br><span class="muted">${esc(s.d)}</span>` : ""}
      ${s.ok ? "" : `<br><span class="warn-txt">⚠ No spell script for this spell in the Steam data: it may not work in game.</span>`}</li>`;
  }

  function reqHtml(it) {
    const r = it.r, out = [];
    (r.f || []).forEach((f) => out.push(`<span class="tag feat">${esc(f)}</span>`));
    (r.s || []).forEach((s) => out.push(`<span class="tag">${esc(spellName(s))}</span>`));
    if (r.o && r.o.length) out.push(`<span class="tag">${r.o.map((s) => esc(spellName(s))).join(" <i>or</i> ")}</span>`);
    if (r.a) out.push(`<span class="tag ability">${esc(cap(r.a))}</span>`);
    if (r.r) out.push(`<span class="tag ability">${esc(cap(r.r))}</span>`);
    return out.join(" ");
  }

  function itemRow(it) {
    const cl = casterLevel(it);
    const cat = CATS.find((c) => c.c === it.c);
    const consumable = it.c === 1 || it.c === 2 || it.c === 3;
    const probs = capProblems(cl || 0, cat.featCl, [...(it.r.s || []), ...(consumable ? (it.sp || []).map((s) => s[0]) : [])], it.r.o || []);
    const castSpells = (it.sp || []).map((s) => s[0]);
    const reqSpells = [...(it.r.s || []), ...(it.r.o || [])].filter((s) => !castSpells.includes(s));
    const broken = (it.sp || []).some((s) => spell(s[0]) && !spell(s[0]).ok);
    const search = [it.n, ...castSpells.map(spellName), ...reqSpells.map(spellName), ...(it.r.f || [])].join(" ").toLowerCase();
    return `<details class="craft-item sortable" data-n="${esc(it.n)}" data-w="${it.w}" data-cl="${cl || 0}" data-cap="${probs.length ? 0 : 1}" data-q="${esc(search)}">
      <summary>
        <img class="item-icon sm" src="img/items/craft/${esc(it.i)}.webp" alt="" loading="lazy">
        <span class="ci-name">${esc(it.n)}${broken ? ` <span class="warn-txt" title="Spell without script in the Steam data">⚠</span>` : ""}${capBadge(probs)}</span>
        <span class="ci-cl">${cl ? "CL " + cl : "—"}</span>
        <span class="ci-price">${gp(it.w)}</span>
        <span class="ci-cost">${gp(it.w / 2)} · ${Math.round(it.w / 25).toLocaleString("en-US")} XP</span>
      </summary>
      <div class="ci-body">
        ${capNote(probs)}
        <p class="ci-req"><b>Requirements:</b> ${reqHtml(it)}${cl ? ` <span class="tag">Caster level ${cl}</span>` : ""}</p>
        ${it.d ? `<p>${esc(it.d)}</p>` : ""}
        ${castSpells.length ? `<h4>${it.c === 1 || it.c === 2 ? "Spell" : "Spells it casts"}${it.ch ? ` <small>· ${it.ch > 1 ? it.ch + " charges" : it.ch === 1 ? "single use" : "uses per day"}</small>` : ""}</h4>
          <ul class="ci-spells">${castSpells.map(spellBlock).join("")}</ul>` : ""}
        ${reqSpells.length ? `<h4>Spells needed to craft it</h4><ul class="ci-spells">${reqSpells.map(spellBlock).join("")}</ul>` : ""}
        ${it.p && it.p.length ? `<h4>Game properties</h4><p class="ii-stats">${it.p.map((p) => esc(prettyProp(p))).join(" · ")}</p>` : ""}
        <p class="ii-stats">Proto ${it.id}${it.slot ? " · Slot: " + esc([...new Set(it.slot.split(/[\s\u000b]+/).filter(Boolean))].join(", ").replace(/_/g, " ")) : ""} · Price ${gp(it.w)} · Crafting: ${gp(it.w / 2)} and ${Math.round(it.w / 25).toLocaleString("en-US")} XP</p>
      </div>
    </details>`;
  }

  const MAA_FLAGS = {
    ranged: "Ranged weapons only", melee: "Melee weapons only", thrown: "Thrown weapons only",
    two_handed: "Two-handed weapons only", light_only: "Light armor only", no_tower_shield: "Not on tower shields",
    noncore: "Non-core (TemplePlus)",
  };

  function maaRow(m, byId) {
    const cost = m.gp ? `+${gp(m.gp)} flat` : m.plus ? `+${m.plus} bonus` : "—";
    const nm = (r) => spellName(r) + (spell(r) && !spell(r).ok ? " ⚠" : "");
    const spells = m.s ? m.s.map(nm).join(" and ") : m.o ? m.o.map(nm).join(" or ") : "";
    const search = [m.n, m.d, spells].join(" ").toLowerCase();
    const pre = m.pre != null && byId[m.pre] ? byId[m.pre].n : "";
    const probs = capProblems(m.cl || 0, 5, m.s || [], m.o || []);
    return `<tr class="maa-row sortable" data-n="${esc(m.n)}" data-w="${m.plus ? m.plus * 1e6 : m.gp || 0}" data-cl="${m.cl || 0}" data-cap="${probs.length ? 0 : 1}" data-q="${esc(search)}">
      <td><b>${esc(m.n)}</b>${capBadge(probs)}${m.amt && !/^\+\d$/.test(m.n) ? ` <small>(${m.amt})</small>` : ""}<br><small class="muted">${esc(m.d)}</small>
        ${(m.fl || []).map((f) => `<span class="tag">${esc(MAA_FLAGS[f] || f)}</span>`).join(" ")}</td>
      <td class="nowrap">${m.cl ? "CL " + m.cl : "—"}</td>
      <td>${spells ? esc(spells) : `<span class="muted">—</span>`}${m.a ? ` <span class="tag ability">${esc(cap(m.a))}</span>` : ""}${pre ? `<br><small>Needs ${esc(pre)} first</small>` : ""}</td>
      <td class="nowrap">${cost}</td>
    </tr>`;
  }

  function maaHtml() {
    const all = window.CRAFTING.maa;
    const byId = Object.fromEntries(all.map((m) => [m.id, m]));
    const groups = [["weapon", "Weapons"], ["armor", "Armor"], ["shield", "Shields"]];
    return `<div class="parchment">
        <p class="note">Enhancements are added to a masterwork weapon, armor or shield you own. The item needs a +1 enhancement bonus before any special ability.
        Price: weapons 2,000 gp × (total bonus)², armor and shields 1,000 gp × (total bonus)², plus flat costs. Crafting costs half the price in gold and 1/25 of it in XP.</p>
      </div>
      ${groups.map(([k, title]) => `<div class="parchment"><h3>${title}</h3>
        <table class="ledger maa"><thead><tr><th>${sortBtn("n", "Enhancement")}</th><th>${sortBtn("cl", "Caster level")}</th><th>Spells / alignment</th><th>${sortBtn("w", "Cost")}</th></tr></thead>
        <tbody class="sort-box">${all.filter((m) => m.k === k).map((m) => maaRow(m, byId)).join("")}</tbody></table></div>`).join("")}`;
  }

  function html(params) {
    const D = window.CRAFTING;
    const cat = CATS.find((c) => c.key === params.get("cat")) || CATS[0];
    const count = (c) => (c.c === "maa" ? D.maa.length : D.items.filter((i) => i.c === c.c).length);
    const tabs = CATS.map((c) => `<a class="${c === cat ? "active" : ""}" href="#/crafting?cat=${c.key}">${esc(c.name)} <small>${count(c)}</small></a>`).join("");
    let body;
    if (cat.c === "maa") body = maaHtml();
    else {
      const items = D.items.filter((i) => i.c === cat.c);
      body = `<div class="parchment">
        <div class="craft-head"><span></span><span>${sortBtn("n", "Item")}</span><span>${sortBtn("cl", "CL")}</span><span>${sortBtn("w", "Price")}</span><span>${sortBtn("w", "Crafting cost")}</span></div>
        <div class="sort-box">${items.map(itemRow).join("")}</div>
      </div>`;
    }
    return `<p class="home-link"><a href="#/">← All parties</a></p>
      <div class="parchment">
        <h2>Craftable items <small>${D.items.length + D.maa.length} entries · from the game files</small></h2>
        <p>Everything the item creation window can make in the Steam edition, read from <code>rules/item_creation.mes</code>, <code>protos.tab</code> and the TemplePlus enhancement table.
        Crafting needs the feat, the caster level and every listed spell (known or prepared); it costs half the price in gold and 1/25 of the price in XP.
        Entries marked “Above level 10” can't be made with the game's level 10 cap (caster level, feat or spell level too high). A caster level of “—” means only the feat's own minimum applies. ⚠ marks spells that have no script in the Steam data.</p>
        <p class="note">${esc(cat.feat)} needs caster level ${cat.featCl}.${cat.featCl > 10 ? " That's above the level 10 cap, so nothing in this list can be crafted." : ""}</p>
        <div class="craft-filters">
          <input type="search" id="craft-q" placeholder="Search by item or spell…" value="${esc(params.get("q") || "")}">
          <label>Max caster level <input type="number" id="craft-cl" min="1" max="20" placeholder="any" value="${esc(params.get("cl") || "")}"></label>
          <label><input type="checkbox" id="craft-cap"${params.get("cap") ? " checked" : ""}> Only craftable at level 10</label>
          <span id="craft-count" class="muted"></span>
        </div>
      </div>
      <nav class="pager craft-tabs">${tabs}</nav>
      ${body}`;
  }

  /* Column sorting: default by name (A→Z); clicking a header sorts by it, clicking again flips the order. Kept across tabs. */
  let sort = { key: "n", dir: 1 };
  const sortBtn = (key, label) => `<button type="button" class="sort-btn" data-sort="${key}">${label}<i></i></button>`;
  function applySort() {
    document.querySelectorAll(".sort-box").forEach((box) => {
      const rows = [...box.querySelectorAll(":scope > .sortable")];
      rows.sort((a, b) => {
        const d = sort.key === "n" ? a.dataset.n.localeCompare(b.dataset.n, "en", { numeric: true })
          : (+a.dataset[sort.key] - +b.dataset[sort.key]) || a.dataset.n.localeCompare(b.dataset.n, "en", { numeric: true });
        return d * sort.dir;
      });
      rows.forEach((r) => box.appendChild(r));
    });
    document.querySelectorAll(".sort-btn").forEach((b) => {
      const on = b.dataset.sort === sort.key;
      b.classList.toggle("on", on);
      b.querySelector("i").textContent = on ? (sort.dir > 0 ? " ▲" : " ▼") : "";
    });
  }

  function bind() {
    document.querySelectorAll(".sort-btn").forEach((b) => b.addEventListener("click", () => {
      sort = b.dataset.sort === sort.key ? { key: sort.key, dir: -sort.dir } : { key: b.dataset.sort, dir: 1 };
      applySort();
    }));
    applySort();
    const q = document.getElementById("craft-q"), cl = document.getElementById("craft-cl"), capBox = document.getElementById("craft-cap"), cnt = document.getElementById("craft-count");
    if (!q) return;
    const apply = () => {
      const text = q.value.trim().toLowerCase(), max = parseInt(cl.value, 10);
      let shown = 0, total = 0;
      document.querySelectorAll(".craft-item, .maa-row").forEach((el) => {
        total++;
        const ok = (!text || el.dataset.q.includes(text)) && (!max || +el.dataset.cl <= max) && (!capBox.checked || el.dataset.cap === "1");
        el.hidden = !ok;
        if (ok) shown++;
      });
      cnt.textContent = `${shown} of ${total} shown`;
    };
    q.addEventListener("input", apply);
    cl.addEventListener("input", apply);
    capBox.addEventListener("change", apply);
    apply();
  }

  window.CraftingPage = { html, bind };
})();
