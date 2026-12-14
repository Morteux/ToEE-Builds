/* Renders parties and character sheets. Routes: #/<partyId> and #/<partyId>/<charId>?lvl=N */
(function () {
  "use strict";
  const R = window.Rules;
  const app = document.getElementById("app");
  const nav = document.getElementById("party-nav");

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const CLASS_GLYPH = { fighter: "⚔", cleric: "✚", wizard: "✦", rogue: "➶", druid: "❦" };

  function parseRoute() {
    const [path, query] = location.hash.replace(/^#\/?/, "").split("?");
    const [partyId, charId] = path.split("/");
    const params = new URLSearchParams(query || "");
    return { partyId, charId, lvl: parseInt(params.get("lvl"), 10), part: params.get("part") };
  }

  const ALIGNMENTS = [
    "Lawful Good", "Neutral Good", "Chaotic Good",
    "Lawful Neutral", "True Neutral", "Chaotic Neutral",
    "Lawful Evil", "Neutral Evil", "Chaotic Evil",
  ];

  function renderNav() { nav.innerHTML = ""; }

  /* Party picker styled after the game's "Party Alignment" screen (art from the game's pc_creation UI). */
  function alignmentWindow(current) {
    const byAlign = {};
    window.PARTIES.forEach((p) => { byAlign[p.partyAlignment] = byAlign[p.partyAlignment] || p; });
    const buttons = ALIGNMENTS.map((al, i) => {
      const p = byAlign[al];
      const left = ((53 + (i % 3) * 131) / 483) * 100, top = ((73 + Math.floor(i / 3) * 51) / 402) * 100;
      const style = `style="left:${left.toFixed(3)}%;top:${top.toFixed(3)}%"`;
      if (!p) return `<span class="al-btn disabled" ${style} data-al="${esc(al)}">${esc(al)}</span>`;
      return `<a class="al-btn ${p.id === current.id ? "active" : ""}" ${style} href="#/${p.id}" data-party="${esc(p.id)}">${esc(al)}</a>`;
    }).join("");
    return `<section class="align-window" aria-label="Choose a party by alignment">
        <h2 class="al-title">Party Alignment</h2>
        ${buttons}
        <div class="al-desc" aria-live="polite">${alignDesc(current)}</div>
        <a class="al-foot l" href="#party-members">Party</a>
        <a class="al-foot r" href="#guide">Guide</a>
      </section>`;
  }

  function alignDesc(p, al) {
    if (!p) return `<b>${esc(al)}</b><p class="muted">No party planned for this alignment yet.</p>`;
    return `<b>${esc(p.name)}</b> <small>${esc(p.partyAlignment)}</small>
      <div class="al-faces">${p.characters.map((c) => c.portrait ? `<img src="${esc(c.portrait.replace(".webp", "-small.webp"))}" alt="${esc(c.name)}" title="${esc(c.name)}">` : "").join("")}</div>
      <p>${esc(p.tagline || p.summary)}</p>`;
  }

  function portrait(c, party, active) {
    const cls = R.CLASSES[c.class];
    return `<a class="portrait ${active ? "active" : ""}" href="#/${party.id}/${c.id}" title="${esc(c.name)}">
      ${c.portrait
        ? `<span class="frame-img"><img src="${esc(c.portrait)}" alt="" loading="lazy"></span>`
        : `<span class="glyph">${CLASS_GLYPH[c.class] || "●"}</span>`}
      <span class="pname">${esc(c.name)}${c.leader ? " ♛" : ""}</span>
      <span class="pclass">${esc(R.RACES[c.race].name)} ${esc(cls.name)}</span>
    </a>`;
  }

  const storageKey = (party, q) => "toee-quest-v2-" + party.id + "-" + q.id;
  function loadDone(party, q) {
    const fallback = q.steps.map((st, i) => (q.status === "done" || st.done ? i : -1)).filter((i) => i >= 0);
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey(party, q)));
      return Array.isArray(saved) ? saved : fallback;
    } catch { return fallback; }
  }

  function questHtml(party, g) {
    const done = loadDone(party, g);
    const isDone = g.status === "done";
    return `<section class="parchment quest ${isDone ? "is-done" : ""}">
        <h2>${esc(g.title)}${isDone ? ` <span class="badge">Done</span>` : ""}</h2>
        ${g.statusNote ? `<p class="status-note">${esc(g.statusNote)}</p>` : ""}
        <p>${esc(g.intro)}</p>
        <ol class="steps">${g.steps.map((s, i) => `
          <li class="${done.includes(i) ? "done" : ""}">
            <label><input type="checkbox" data-quest="${esc(g.id)}" data-step="${i}" ${done.includes(i) ? "checked" : ""}>
            <strong>${esc(s.title)}</strong></label>
            <p>${esc(s.detail)}</p>
          </li>`).join("")}
        </ol>
        ${g.warnings && g.warnings.length ? `<div class="warning"><h3>Beware</h3><ul>${g.warnings.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></div>` : ""}
      </section>`;
  }

  function snapshotHtml(party) {
    const snap = party.snapshot;
    if (!snap) return "";
    const nxt = snap.nextLevelXp || {};
    const rows = party.characters.filter((c) => c.current).map((c) => {
      const cur = c.current;
      const need = nxt[cur.level + 1];
      const pct = need ? Math.min(100, Math.round((cur.xp / need) * 100)) : 100;
      return `<tr><td><a href="#/${party.id}/${c.id}">${esc(c.name)}</a></td>
        <td>${esc(R.CLASSES[c.class].name)} ${cur.level}</td>
        <td><div class="xpbar" title="${cur.xp.toLocaleString("en")} / ${need ? need.toLocaleString("en") : "—"} XP"><span style="width:${pct}%"></span></div>
          <small>${cur.xp.toLocaleString("en")}${need ? " / " + need.toLocaleString("en") + " XP for level " + (cur.level + 1) : " XP"}</small></td>
        <td>${mainWeaponHtml(party, c)}</td></tr>`;
    }).join("");
    return `<section class="parchment snapshot">
        <h2>Where the party stands <small>${esc(snap.source)}</small></h2>
        <table class="ledger">
          <thead><tr><th>Name</th><th>Level</th><th>Experience</th><th>Main weapon</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="cols">
          <div><h3>Done so far</h3><ul>${(snap.progress || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
          <div><h3>Up next</h3><ul>${(snap.next || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
        </div>
      </section>`;
  }

  function recordsHtml(party) {
    const rec = party.records;
    if (!rec) return "";
    const byName = Object.fromEntries(party.characters.map((c) => [c.name, c]));
    const card = (r) => {
      const [top, ...rest] = r.rows;
      const who = byName[top[0]];
      return `<div class="record">
          <h4>${esc(r.label)}</h4>
          <div class="champ">
            ${who && who.portrait ? `<img src="${esc(who.portrait.replace(".webp", "-small.webp"))}" alt="">` : ""}
            <div><b>${esc(top[0])}</b> <span class="num">${top[1]}</span>${top[2] ? `<div class="vs">vs ${esc(top[2])}</div>` : ""}</div>
          </div>
          ${rest.length ? `<ol start="2">${rest.map((x) => `<li>${esc(x[0])} <span class="num">${x[1]}</span>${x[2] ? ` <small>vs ${esc(x[2])}</small>` : ""}</li>`).join("")}</ol>` : ""}
        </div>`;
    };
    const group = (title, list) => list && list.length ? `<h3>${title}</h3><div class="records">${list.map(card).join("")}</div>` : "";
    return `<section class="parchment">
        <h2>Party records <small>${esc(rec.source)}</small></h2>
        ${group("Combat", rec.combat)}${group("Damage", rec.damage)}${group("Misc", rec.misc)}
      </section>`;
  }

  const ITEMS = window.ITEMS || {};
  const SLOT_LABEL = {
    helm: "Helm", necklace: "Necklace", cloak: "Cloak", robes: "Robes", armor: "Armor", gloves: "Gloves",
    bracers: "Bracers", ring1: "Ring", ring2: "Ring", boots: "Boots", weapon: "Weapon", offhand: "Off-hand",
    shield: "Shield", ammo: "Ammo", tools: "Tools", instrument: "Instrument",
  };
  const LEFT = ["helm", "necklace", "cloak", "robes", "armor"];
  const RIGHT = ["gloves", "bracers", "ring1", "ring2", "boots"];
  const BOTTOM = ["weapon", "offhand", "shield", "ammo", "tools"];

  function saveEq(party, c) { return party.saveEquipment && party.saveEquipment[c.id]; }

  function mainWeaponHtml(party, c) {
    const eq = saveEq(party, c);
    const w = eq && eq.slots.weapon && ITEMS[eq.slots.weapon[0]];
    if (!w) return "";
    return `<img class="item-icon sm" src="${esc(w.icon)}" alt="">${esc(w.name)}`;
  }

  function slotHtml(slot, entry) {
    const it = entry && ITEMS[entry[0]];
    if (!it) return `<div class="slot empty" title="${esc(SLOT_LABEL[slot])}"><span>${esc(SLOT_LABEL[slot])}</span></div>`;
    return `<button type="button" class="slot" data-item="${entry[0]}" title="${esc(it.name)}">
        <img src="${esc(it.icon)}" alt="${esc(it.name)}">${entry[1] > 1 ? `<span class="qty">${entry[1]}</span>` : ""}
      </button>`;
  }

  function equipmentHtml(party, c) {
    const eq = saveEq(party, c);
    if (!eq) return "";
    const col = (list) => list.map((sl) => slotHtml(sl, eq.slots[sl])).join("");
    const first = eq.slots.weapon || Object.values(eq.slots)[0];
    return `<div class="paperdoll">
        <div class="pd-col">${col(LEFT)}</div>
        <div class="pd-center">
          ${c.portrait ? `<span class="frame-img big"><img src="${esc(c.portrait)}" alt=""></span>` : ""}
          <div class="pd-row">${col(BOTTOM)}</div>
        </div>
        <div class="pd-col">${col(RIGHT)}</div>
        <div class="item-info" aria-live="polite">${itemInfoHtml(first && first[0])}</div>
      </div>
      <h4>In the pack</h4>
      <div class="pack">${eq.pack.map((e) => slotHtml("pack", e).replace('class="slot"', 'class="slot"')).join("")}</div>`;
  }

  function itemInfoHtml(id) {
    const it = id && ITEMS[id];
    if (!it) return `<p class="muted">Pick an item to see its details.</p>`;
    const [desc, ...stats] = it.info.split(/\n\s*\n/);
    return `<div class="ii-head"><img src="${esc(it.icon)}" alt=""><b>${esc(it.name)}</b></div>
      ${it.info ? `<p>${esc(desc).replace(/\n/g, "<br>")}</p>${stats.length ? `<p class="ii-stats">${esc(stats.join("\n")).replace(/\n/g, "<br>")}</p>` : ""}` : `<p class="muted">No in-game description.</p>`}`;
  }

  function currentHtml(c, party) {
    const cur = c.current;
    if (!cur) return "";
    return `<section class="parchment wide current-state">
        <h3>In the save now <small>level ${cur.level} · ${cur.xp.toLocaleString("en")} XP</small></h3>
        ${equipmentHtml(party, c)}
        <p><b>Skill ranks:</b> ${esc(cur.skills)}</p>
        ${cur.spellbook ? `<h4>Spellbook</h4><ul class="gear">${cur.spellbook.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${cur.note ? `<p class="note">${esc(cur.note)}</p>` : ""}
      </section>`;
  }

  function renderParty(party, partParam) {
    const quests = party.quests || [];
    const firstOpen = quests.find((q) => loadDone(party, q).length < q.steps.length) || quests[quests.length - 1];
    const page = quests.find((q) => q.id === partParam) || firstOpen;
    const pi = quests.indexOf(page);
    const pager = quests.length > 1 ? `<nav class="pager" aria-label="Guide parts">
        ${pi > 0 ? `<a class="pg-step" href="#/${party.id}?part=${esc(quests[pi - 1].id)}">← Previous</a>` : `<span class="pg-step off">← Previous</span>`}
        ${quests.map((q, i) => `<a class="pg ${q === page ? "active" : ""} ${q.status === "done" ? "done" : ""}" href="#/${party.id}?part=${esc(q.id)}" title="${esc(q.title)}">Part ${i + 1}${q.status === "done" ? " ✓" : ""}</a>`).join("")}
        ${pi < quests.length - 1 ? `<a class="pg-step" href="#/${party.id}?part=${esc(quests[pi + 1].id)}">Next →</a>` : `<span class="pg-step off">Next →</span>`}
      </nav>` : "";
    app.innerHTML = `
      ${alignmentWindow(party)}
      <section class="portraits" id="party-members">${party.characters.map((c) => portrait(c, party, false)).join("")}</section>
      <section class="parchment">
        <h2>${esc(party.name)}</h2>
        <p class="meta">Save: ${esc(party.save)} · Party alignment: ${esc(party.partyAlignment)} · Plan to level ${party.levelCap}</p>
        <p>${esc(party.summary)}</p>
        ${party.notes ? `<ul class="tips">${party.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
        <table class="ledger">
          <thead><tr><th>Name</th><th>Race / Class</th><th>Alignment</th><th>Role</th></tr></thead>
          <tbody>${party.characters.map((c) => `
            <tr><td><a href="#/${party.id}/${c.id}">${esc(c.name)}</a></td>
            <td>${esc(R.RACES[c.race].name)}${c.raceNote ? "*" : ""} ${esc(R.CLASSES[c.class].name)}</td>
            <td>${esc(c.alignment)}</td><td>${esc(c.role)}</td></tr>`).join("")}
          </tbody>
        </table>
        ${quests.length > 1 ? `<p class="toc">Guide: ${quests.map((q, i) => `<a href="#/${party.id}?part=${esc(q.id)}" data-jump="${esc(q.id)}">${i + 1}. ${esc(q.title)}</a>`).join(" · ")}</p>` : ""}
      </section>
      ${snapshotHtml(party)}
      ${recordsHtml(party)}
      <div id="guide">${pager}${page ? `<div id="quest-${esc(page.id)}">${questHtml(party, page)}</div>` : ""}${pager}</div>`;

    if (partParam) requestAnimationFrame(() => document.getElementById("guide").scrollIntoView());
    const desc = app.querySelector(".al-desc");
    app.querySelectorAll(".al-btn").forEach((b) => {
      const p = window.PARTIES.find((x) => x.id === b.dataset.party);
      b.addEventListener("mouseenter", () => (desc.innerHTML = alignDesc(p, b.dataset.al)));
      b.addEventListener("focus", () => (desc.innerHTML = alignDesc(p, b.dataset.al)));
      b.addEventListener("mouseleave", () => (desc.innerHTML = alignDesc(party)));
    });
    app.querySelectorAll(".al-foot").forEach((a) =>
      a.addEventListener("click", (e) => {
        e.preventDefault();
        const t = document.querySelector(a.getAttribute("href"));
        if (t) t.scrollIntoView({ behavior: "smooth" });
      })
    );
    app.querySelectorAll("input[data-step]").forEach((box) =>
      box.addEventListener("change", () => {
        const q = quests.find((x) => x.id === box.dataset.quest);
        const i = Number(box.dataset.step);
        const cur = new Set(loadDone(party, q));
        box.checked ? cur.add(i) : cur.delete(i);
        localStorage.setItem(storageKey(party, q), JSON.stringify([...cur]));
        box.closest("li").classList.toggle("done", box.checked);
      })
    );
  }

  function renderCharacter(party, c, lvlParam) {
    const max = c.levels.length;
    const lvl = Math.min(Math.max(lvlParam || (c.current && c.current.level) || max, 1), max);
    const s = R.snapshot(c, lvl);
    const cls = R.CLASSES[c.class];
    const race = R.RACES[c.race];

    const abilityRows = R.ABILITIES.map((a) => {
      const base = c.base[a];
      const raceAdj = race.adj[a] || 0;
      const v = s.scores[a];
      return `<div class="stat ${v !== base ? "changed" : ""}">
        <span class="abbr">${a.toUpperCase()}</span>
        <span class="val">${v}</span>
        <span class="mod">${R.fmt(R.mod(v))}</span>
        <span class="base" title="Base ${base}${raceAdj ? ", racial " + R.fmt(raceAdj) : ""}">base ${base}${raceAdj ? " " + R.fmt(raceAdj) : ""}</span>
      </div>`;
    }).join("");

    const progression = c.levels.map((e, i) => {
      const n = i + 1;
      const bits = [];
      if (e.ability) bits.push(`<span class="tag ability">+1 ${R.ABILITY_NAMES[e.ability]}</span>`);
      (e.feats || []).forEach((f) => bits.push(`<span class="tag feat">${esc(f)}</span>`));
      (e.features || []).forEach((f) => bits.push(`<span class="tag feature">${esc(f)}</span>`));
      const saveLvl = c.current && c.current.level === n;
      return `<tr class="${n <= lvl ? "reached" : "future"} ${n === lvl ? "current" : ""} ${saveLvl ? "in-save" : ""}">
        <td class="lv"><a href="#/${party.id}/${c.id}?lvl=${n}">${n}</a>${saveLvl ? `<span class="here" title="Level in the latest save">save</span>` : ""}</td>
        <td>${bits.join(" ") || "<span class='muted'>—</span>"}${e.note ? `<div class="note">${esc(e.note)}</div>` : ""}</td>
      </tr>`;
    }).join("");

    const spells = c.spells ? `<section class="parchment">
        <h3>Spell priorities by character level</h3>
        <table class="ledger spells"><tbody>${c.spells.map((sp) => `
          <tr class="${sp.level <= lvl ? "reached" : "future"}"><td class="lv">${sp.level}</td><td>${esc(sp.list)}</td></tr>`).join("")}
        </tbody></table></section>` : "";

    app.innerHTML = `
      <section class="portraits">${party.characters.map((x) => portrait(x, party, x.id === c.id)).join("")}</section>
      <p class="crumb"><a href="#/${party.id}">← ${esc(party.name)}</a></p>
      <div class="sheet">
        <section class="parchment head">
          ${c.portrait ? `<span class="frame-img big"><img src="${esc(c.portrait)}" alt="Portrait of ${esc(c.name)}"></span>` : ""}
          <h2>${esc(c.name)} <small>${esc(race.name)} ${esc(cls.name)} ${lvl}</small></h2>
          <p class="meta">${esc(c.alignment)} · ${esc(c.deity)}${c.domains ? " · " + esc(c.domains) : ""}</p>
          <p class="role">${esc(c.role)}</p>
          ${c.raceNote ? `<p class="note">* ${esc(c.raceNote)}</p>` : ""}
          <div class="level-pick">
            <label for="lvl">Level <output>${lvl}</output></label>
            <input id="lvl" type="range" min="1" max="${max}" value="${lvl}">
          </div>
        </section>

        <section class="parchment stats">
          <div class="abilities">${abilityRows}</div>
          <div class="derived">
            <div><span>HP (avg)</span><b>${s.hp}</b></div>
            <div><span>BAB</span><b>${s.attacks.map(R.fmt).join("/")}</b></div>
            <div><span>Fort</span><b>${R.fmt(s.saves.fort)}</b></div>
            <div><span>Ref</span><b>${R.fmt(s.saves.ref)}</b></div>
            <div><span>Will</span><b>${R.fmt(s.saves.will)}</b></div>
            <div><span>Init</span><b>${R.fmt(R.mod(s.scores.dex) + (s.feats.some((f) => f.name === "Improved Initiative") ? 4 : 0))}</b></div>
          </div>
          <p class="note">${esc(race.notes)}</p>
        </section>

        <section class="parchment">
          <h3>Equipment plan</h3>
          ${c.weaponArt || c.goalWeaponArt ? `<div class="weapon-art">
            ${c.weaponArt ? `<figure><img class="item-icon" src="${esc(c.weaponArt.src)}" alt=""><figcaption>${esc(c.weaponArt.name)}<br><small>now</small></figcaption></figure>` : ""}
            ${c.goalWeaponArt ? `<span class="arrow">→</span><figure><img class="item-icon" src="${esc(c.goalWeaponArt.src)}" alt=""><figcaption>${esc(c.goalWeaponArt.name)}<br><small>goal</small></figcaption></figure>` : ""}
          </div>` : ""}
          <p><b>Weapon:</b> ${esc(c.weapon)}</p>
          <p><b>Armor:</b> ${esc(c.armor)}</p>
          <p><b>Skills:</b> ${esc(c.skills)}</p>
          ${c.tips ? `<ul class="tips">${c.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        </section>

        ${currentHtml(c, party)}

        <section class="parchment wide">
          <h3>Level progression</h3>
          <table class="ledger prog"><tbody>${progression}</tbody></table>
        </section>
        ${spells}
      </div>`;

    app.querySelectorAll(".slot[data-item]").forEach((b) =>
      b.addEventListener("click", () => {
        app.querySelectorAll(".slot.sel").forEach((x) => x.classList.remove("sel"));
        b.classList.add("sel");
        app.querySelector(".item-info").innerHTML = itemInfoHtml(b.dataset.item);
      })
    );
    const slider = document.getElementById("lvl");
    slider.addEventListener("input", () => (slider.previousElementSibling.querySelector("output").textContent = slider.value));
    slider.addEventListener("change", () => (location.hash = `#/${party.id}/${c.id}?lvl=${slider.value}`));
  }

  let lastKey = null;
  function render() {
    const parties = window.PARTIES;
    if (!parties.length) { app.innerHTML = `<div class="parchment">No parties registered.</div>`; return; }
    const { partyId, charId, lvl, part } = parseRoute();
    const party = parties.find((p) => p.id === partyId) || parties[0];
    renderNav(party.id);
    const c = party.characters.find((x) => x.id === charId);
    c ? renderCharacter(party, c, lvl) : renderParty(party, part);
    const key = party.id + "/" + (c ? c.id : "") + (part ? "?" + part : "");
    if (key !== lastKey) window.scrollTo(0, 0);
    lastKey = key;
  }

  window.addEventListener("hashchange", render);
  render();
})();
