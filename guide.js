/* NLP summary site: steppers with a fixed board, interactive tools, tooltips.
   Every tool computes its numbers here, from the inputs, so every step shows real working. */
"use strict";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const L = s => `<bdi dir="ltr">${esc(s)}</bdi>`;           /* an English/number run inside Hebrew text */
const C = s => `<code>${esc(s)}</code>`;
function fmt(v, d = 4) {                                       /* short readable number */
  if (v === 0) return "0";
  if (!isFinite(v)) return "∞";
  const a = Math.abs(v);
  if (a >= 0.001 && a < 1e5) return String(+v.toFixed(d));
  return v.toExponential(2).replace("e-", "·10⁻").replace(/⁻(\d+)/, (m, n) => "⁻" + n.split("").map(x => "⁰¹²³⁴⁵⁶⁷⁸⁹"[x]).join(""));
}
function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
function frac(n, d) { if (d === 0) return "—"; if (n === 0) return "0"; const g = gcd(n, d); return d / g === 1 ? String(n / g) : `${n / g}/${d / g}`; }

/* ================= generic stepper =================
   steps: [{board: html, text: html, flag?}]; extra: [[label, fn(cur)->index]] */
function stepper(host, steps, opt = {}) {
  host.classList.add("stp-live");
  host.innerHTML = (opt.q ? `<div class="q">${opt.q}</div>` : "") +
    `<div class="stp-grid"><div class="stp-text"></div><div class="stp-board"></div></div>` +
    `<div class="stp-bar"><button type="button" class="btn ghost" data-a="prev">→ הקודם</button>` +
    `<span class="prog"></span><button type="button" class="btn" data-a="next">השלב הבא ←</button>` +
    (opt.extra || []).map((e, i) => `<button type="button" class="btn ghost" data-x="${i}">${e[0]}</button>`).join("") +
    `<button type="button" class="btn ghost" data-a="all">לסוף</button><button type="button" class="btn ghost" data-a="first">להתחלה</button></div>`;
  const tx = $(".stp-text", host), bd = $(".stp-board", host), prog = $(".prog", host);
  let cur = 0;
  function go(i, fwd) {
    cur = Math.max(0, Math.min(steps.length - 1, i));
    const s = steps[cur];
    bd.innerHTML = s.board; tx.innerHTML = s.text;
    prog.textContent = `שלב ${cur + 1} מתוך ${steps.length}`;
    $("[data-a=prev]", host).disabled = cur === 0;
    $("[data-a=next]", host).disabled = $("[data-a=all]", host).disabled = cur === steps.length - 1;
    tx.classList.remove("new"); if (fwd) { void tx.offsetWidth; tx.classList.add("new"); }
  }
  function lock() {                      /* the board and the text keep the size of their largest step: nothing jumps */
    bd.style.minHeight = tx.style.minHeight = "";
    let hb = 0, ht = 0; const keep = cur;
    const sample = steps.length > 40 ? [0, 1, 2, Math.floor(steps.length / 2), steps.length - 2, steps.length - 1].filter(i => i >= 0) : steps.map((_, i) => i);
    sample.forEach(i => { bd.innerHTML = steps[i].board; tx.innerHTML = steps[i].text; hb = Math.max(hb, bd.offsetHeight); ht = Math.max(ht, tx.offsetHeight); });
    bd.style.minHeight = hb + "px"; tx.style.minHeight = ht + "px";
    go(keep, false);
  }
  host.onclick = e => {
    const b = e.target.closest("button"); if (!b || !host.contains(b)) return;
    if (b.dataset.a === "prev") go(cur - 1); else if (b.dataset.a === "next") go(cur + 1, true);
    else if (b.dataset.a === "all") go(steps.length - 1); else if (b.dataset.a === "first") go(0);
    else if (b.dataset.x !== undefined) go(opt.extra[+b.dataset.x][1](cur, steps), true);
  };
  go(opt.start || 0); lock();
  let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(lock, 200); });
  if (document.fonts) document.fonts.ready.then(lock);
  return { go };
}
/* static steppers written in the page: <div class="stp" data-static><div class="s"><div class="b">board</div><div class="t">text</div></div>…</div> */
function initStatic() {
  $$(".stp[data-static]").forEach(h => {
    const q = $(":scope > .q", h);
    const steps = $$(":scope > .s", h).map(s => ({ board: ($(".b", s) || { innerHTML: "" }).innerHTML, text: ($(".t", s) || s).innerHTML }));
    stepper(h, steps, { q: q ? q.innerHTML : "" });
  });
}

/* ================= minimum edit distance ================= */
function medSteps(X, Y, ci, cd, cs) {
  const M = X.length, N = Y.length, D = [], B = [];
  for (let i = 0; i <= M; i++) { D.push(Array(N + 1).fill(null)); B.push(Array(N + 1).fill(null)); }
  for (let i = 0; i <= M; i++) { D[i][0] = i * cd; B[i][0] = i ? "d" : null; }
  for (let j = 0; j <= N; j++) { D[0][j] = j * ci; if (j) B[0][j] = "i"; }
  const steps = [];
  const table = (mark = {}) => {                          /* like the slides: the source word bottom-up, # at the bottom */
    let h = '<table class="dp">';
    for (let i = M; i >= 0; i--) {
      h += `<tr><th>${i ? esc(X[i - 1]) : "#"}</th>`;
      for (let j = 0; j <= N; j++) {
        const k = i + "," + j, v = D[i][j];
        h += `<td class="${mark[k] || ""}${v === null ? " em" : ""}">${v === null ? "·" : v}</td>`;
      }
      h += "</tr>";
    }
    h += `<tr><th></th><th>#</th>${Y.split("").map(c => `<th>${esc(c)}</th>`).join("")}</tr></table>`;
    return h;
  };
  const snapshot = () => D.map(r => r.slice());
  const view = (snap, mark) => { const keep = D.map(r => r.slice()); for (let i = 0; i <= M; i++) D[i] = snap[i].slice(); const h = table(mark); for (let i = 0; i <= M; i++) D[i] = keep[i]; return h; };
  /* step 1: only the first row and column */
  const init = D.map((r, i) => r.map((v, j) => (i === 0 || j === 0) ? v : null));
  steps.push({
    board: view(init, {}), flag: "row",
    text: `<span class="sh">אתחול</span><p>מחירים: הכנסה ${ci}, מחיקה ${cd}, החלפה ${cs}.</p><p>השורה של <b>#</b> (למטה) היא המרחק מהמחרוזת הריקה לכל תחילית של ${L(Y)}. אפשר להגיע רק בהכנסות:</p><div class="calc">D(0,j) = j · ${ci}</div><p>העמודה השמאלית היא המרחק מכל תחילית של ${L(X)} למחרוזת הריקה. אפשר להגיע רק במחיקות:</p><div class="calc">D(i,0) = i · ${cd}</div>`
  });
  const cur = init.map(r => r.slice());
  for (let i = 1; i <= M; i++) for (let j = 1; j <= N; j++) {
    const same = X[i - 1] === Y[j - 1];
    const del = D[i - 1][j] + cd, ins = D[i][j - 1] + ci, dg = D[i - 1][j - 1] + (same ? 0 : cs);
    const m = Math.min(del, ins, dg);
    D[i][j] = m; B[i][j] = dg === m ? (same ? "=" : "s") : del === m ? "d" : "i";
    cur[i][j] = m;
    const mk = {}; mk[(i - 1) + "," + j] = "src"; mk[i + "," + (j - 1)] = "src"; mk[(i - 1) + "," + (j - 1)] = "src"; mk[i + "," + j] = "cur";
    const w = v => v === m ? ` <span class="win">← מינימום</span>` : "";
    steps.push({
      board: view(cur, mk), flag: j === 1 ? "row" : "",
      text: `<span class="sh">תא ${L(`D(${i},${j})`)}: מ-${L(X.slice(0, i))} ל-${L(Y.slice(0, j))}</span>` +
        `<p>משווים את האות ${L(X[i - 1])} (שורה) לאות ${L(Y[j - 1])} (עמודה): ${same ? "<b>זהות</b>, ולכן האלכסון עולה 0." : `<b>שונות</b>, ולכן האלכסון עולה ${cs} (החלפה).`}</p>` +
        `<div class="calc">מלמטה  D(${i - 1},${j}) + ${cd} = ${D[i - 1][j]} + ${cd} = ${del}   (מחיקה)${w(del)}\nמשמאל  D(${i},${j - 1}) + ${ci} = ${D[i][j - 1]} + ${ci} = ${ins}   (הכנסה)${w(ins)}\nאלכסון D(${i - 1},${j - 1}) + ${same ? 0 : cs} = ${D[i - 1][j - 1]} + ${same ? 0 : cs} = ${dg}   (${same ? "התאמה" : "החלפה"})${w(dg)}</div>` +
        `<p>${L(`D(${i},${j}) = min(${del}, ${ins}, ${dg}) = ${m}`)}</p>`
    });
  }
  /* backtrace */
  let i = M, j = N; const path = {}, top = [], bot = [], ops = [];
  while (i > 0 || j > 0) {
    path[i + "," + j] = "path";
    const b = B[i][j];
    if (b === "=" || b === "s") { top.push(X[i - 1]); bot.push(Y[j - 1]); ops.push(b === "s" ? "s" : " "); i--; j--; }
    else if (b === "d") { top.push(X[i - 1]); bot.push("*"); ops.push("d"); i--; }
    else { top.push("*"); bot.push(Y[j - 1]); ops.push("i"); j--; }
  }
  path["0,0"] = "path"; path[M + "," + N] = "fin";
  top.reverse(); bot.reverse(); ops.reverse();
  const row = a => `<div class="row">${a.map(c => `<span>${esc(c)}</span>`).join("")}</div>`;
  const nd = ops.filter(o => o === "d").length, ni = ops.filter(o => o === "i").length, ns = ops.filter(o => o === "s").length;
  steps.push({
    board: view(D, path) + `<div class="align">${row(top)}${row(top.map(() => "|"))}${row(bot)}<div class="row ops">${ops.map(c => `<span>${c}</span>`).join("")}</div></div>`,
    text: `<span class="sh">סיום ומעקב לאחור</span><p>התשובה נמצאת בתא הימני העליון: <span class="kpi">MED = ${D[M][N]}</span>.</p>` +
      `<p>כדי לראות <b>אילו</b> פעולות בוצעו, הולכים מהתא האחרון אחורה, ובכל תא חוזרים לשכן שממנו הגיע המינימום (מסומן בירוק). צעד באלכסון הוא התאמה או החלפה, צעד שמאלה הוא הכנסה, וצעד למטה הוא מחיקה.</p>` +
      `<p>במסלול הזה: ${ns} החלפות (${L("s")}), ${nd} מחיקות (${L("d")}), ${ni} הכנסות (${L("i")}). בדיקה: ${L(`${ns}·${cs} + ${nd}·${cd} + ${ni}·${ci} = ${ns * cs + nd * cd + ni * ci}`)}.</p>` +
      `<p class="small">אם כמה שכנים נותנים את אותו המינימום, יש כמה יישורים נכונים עם אותו מחיר. כאן הוצג אחד מהם (עדיפות לאלכסון).</p>`
  });
  return { steps, value: D[M][N] };
}
function initMED() {
  $$(".medtool").forEach(box => {
    const a = box.dataset.a || "flat", b = box.dataset.b || "cat";
    const fixed = box.hasAttribute("data-fixed");
    box.innerHTML = (fixed ? "" : `<h4>מחשבון מרחק עריכה, שלב אחרי שלב</h4><div class="row">
      <label class="f">מקור <input class="w" data-k="a" value="${esc(a)}"></label>
      <label class="f">יעד <input class="w" data-k="b" value="${esc(b)}"></label></div>
      <div class="row"><label class="f">הכנסה <input class="n" data-k="ci" value="${box.dataset.ci || 1}"></label>
      <label class="f">מחיקה <input class="n" data-k="cd" value="${box.dataset.cd || 1}"></label>
      <label class="f">החלפה <input class="n" data-k="cs" value="${box.dataset.cs || 2}"></label>
      <button type="button" class="btn" data-k="go">חשב</button></div>`) + `<div class="medout"></div>`;
    const out = $(".medout", box);
    const run = () => {
      const v = k => { const e = $(`[data-k=${k}]`, box); return e ? e.value : box.dataset[k]; };
      const X = (v("a") || "").trim().toLowerCase().slice(0, 16), Y = (v("b") || "").trim().toLowerCase().slice(0, 16);
      const ci = +v("ci") || 1, cd = +v("cd") || 1, cs = v("cs") === undefined ? 2 : +v("cs");
      if (!X || !Y) { out.innerHTML = '<p class="small">הקלידו שתי מילים.</p>'; return; }
      const r = medSteps(X, Y, ci, cd, cs);
      const rowJump = (c, st) => { for (let k = c + 1; k < st.length; k++) if (st[k].flag === "row") return k; return st.length - 1; };
      stepper(out, r.steps, { q: `<b>${L(`MED(${X}, ${Y})`)}</b> הכנסה ${ci}, מחיקה ${cd}, החלפה ${cs}. כל תא מחושב משלושה שכנים, והתאים שמהם הוא מחושב מסומנים בכחול.`, extra: [["לשורה הבאה", rowJump]] });
    };
    box.addEventListener("click", e => { if (e.target.dataset.k === "go") run(); });
    box.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.tagName === "INPUT") run(); });
    run();
  });
}

/* ================= byte-pair encoding ================= */
function bpeTrain(words, K) {
  /* words: [[count, [symbols]]] in display order; ties are broken by first appearance, as in the slides */
  const vocab = []; words.forEach(([, s]) => s.forEach(c => { if (!vocab.includes(c)) vocab.push(c); }));
  vocab.sort((x, y) => x === "_" ? -1 : y === "_" ? 1 : x < y ? -1 : 1);
  const steps = [], rules = [];
  const corpusHTML = (hl) => `<div class="bpe-corpus">${words.map(([n, s]) => `<div><span class="cnt">(${n})</span>${s.map(t => `<span class="tok${hl && hl.includes(t) ? " mg" : ""}">${esc(t)}</span>`).join("")}</div>`).join("")}</div>`;
  const vocabHTML = (nw) => `<div class="chips">${vocab.map(v => `<span class="chip${v === nw ? " new" : ""}">${esc(v)}</span>`).join("")}</div>`;
  steps.push({
    board: `<div><p class="small">הקורפוס (מספר ההופעות של כל מילה):</p>${corpusHTML()}<p class="small">אוצר המילים: ${vocab.length} טוקנים</p>${vocabHTML()}</div>`,
    text: `<span class="sh">אתחול</span><p>מפצלים כל מילה לתווים בודדים ומוסיפים ${C("_")} לפני כל מילה, כדי לסמן תחילת מילה. אוצר המילים ההתחלתי הוא כל התווים שהופיעו: ${vocab.length} טוקנים.</p><p>עכשיו מבצעים ${K} איטרציות מיזוג. בכל איטרציה סופרים כל זוג טוקנים <b>סמוכים</b>, כפול מספר ההופעות של המילה.</p>`
  });
  for (let k = 1; k <= K; k++) {
    const cnt = new Map(), order = [];
    words.forEach(([n, s]) => { for (let i = 0; i + 1 < s.length; i++) { const p = s[i] + "\u0001" + s[i + 1]; if (!cnt.has(p)) { cnt.set(p, 0); order.push(p); } cnt.set(p, cnt.get(p) + n); } });
    if (!order.length) break;
    let best = order[0]; order.forEach(p => { if (cnt.get(p) > cnt.get(best)) best = p; });
    const [a, b] = best.split("\u0001"), nt = a + b;
    const top = order.slice().sort((x, y) => cnt.get(y) - cnt.get(x) || order.indexOf(x) - order.indexOf(y)).slice(0, 6);
    words.forEach(w => { const s = w[1], o = []; for (let i = 0; i < s.length; i++) { if (i + 1 < s.length && s[i] === a && s[i + 1] === b) { o.push(nt); i++; } else o.push(s[i]); } w[1] = o; });
    vocab.push(nt); rules.push([a, b, nt]);
    steps.push({
      board: `<div><table class="dp"><tr><th>זוג סמוך</th><th>ספירה</th></tr>${top.map(p => `<tr><td class="l${p === best ? " cur" : ""}">(${esc(p.replace("\u0001", ", "))})</td><td${p === best ? ' class="cur"' : ""}>${cnt.get(p)}</td></tr>`).join("")}</table>${corpusHTML([nt])}<p class="small">אוצר המילים: ${vocab.length} טוקנים</p>${vocabHTML(nt)}</div>`,
      text: `<span class="sh">מיזוג ${k}: ${L(`(${a}, ${b}) → ${nt}`)}</span><p>הזוג הנפוץ ביותר הוא ${L(`(${a}, ${b})`)} עם ${cnt.get(best)} הופעות${top.length > 1 && cnt.get(top[1]) === cnt.get(best) ? " (יש תיקו, ובוחרים את הזוג שמופיע ראשון בקורפוס)" : ""}.</p><p>ממזגים אותו לטוקן חדש ${L(nt)} בכל מקום בקורפוס, ומוסיפים את ${L(nt)} לאוצר המילים. גודל אוצר המילים עלה ב-1.</p>`
    });
  }
  return { steps, rules, vocab };
}
function bpeApply(word, rules) {
  const us = rules.some(r => r.join("").includes("_")); let s = us ? ["_", ...word.split("")] : word.split(""); const steps = [];
  const show = (hl) => `<div class="posrow">${s.map(t => `<span class="tok${t === hl ? " mg" : ""}">${esc(t)}</span>`).join("")}</div>`;
  steps.push({ board: `<div>${rulesTable(rules, -1)}${show()}</div>`, text: `<span class="sh">פיצול לתווים</span><p>מילה חדשה ${L(word)} מפוצלת לתווים, ואז מפעילים את חוקי המיזוג <b>לפי הסדר שבו נלמדו</b>, כל חוק על כל המילה.</p>` });
  rules.forEach(([a, b, nt], r) => {
    const o = []; let hit = false;
    for (let i = 0; i < s.length; i++) { if (i + 1 < s.length && s[i] === a && s[i + 1] === b) { o.push(nt); i++; hit = true; } else o.push(s[i]); }
    s = o;
    steps.push({ board: `<div>${rulesTable(rules, r)}${show(hit ? nt : null)}</div>`, text: `<span class="sh">חוק ${r + 1}: ${L(`${a} + ${b} → ${nt}`)}</span><p>${hit ? `הזוג ${L(a + " " + b)} מופיע במילה, ממזגים.` : `הזוג ${L(a + " " + b)} לא מופיע כרגע במילה, והחוק לא משנה כלום.`}</p>` });
  });
  steps[steps.length - 1].text += `<p>התוצאה: ${s.map(t => `<span class="tok mg">${esc(t)}</span>`).join(" ")} (${s.length} טוקנים).</p>`;
  return steps;
}
function rulesTable(rules, cur) { return `<table class="dp"><tr><th>#</th><th>חוק</th></tr>${rules.map((r, i) => `<tr><td${i === cur ? ' class="cur"' : i < cur ? ' class="done"' : ""}>${i + 1}</td><td class="l${i === cur ? " cur" : ""}">${esc(r[0])} + ${esc(r[1])} → ${esc(r[2])}</td></tr>`).join("")}</table>`; }
function initBPE() {
  $$(".bpetool").forEach(box => {
    box.innerHTML = `<h4>אימון BPE, מיזוג אחרי מיזוג</h4><div class="row"><label class="f">משפט האימון <input class="w" style="width:22em" data-k="s" value="${esc(box.dataset.s || "set new new renew reset renew")}"></label>
      <label class="f">K <input class="n" data-k="k" value="${box.dataset.k || 8}"></label><button type="button" class="btn" data-k="go">אמן</button></div>
      <div class="bpeout"></div><div class="row"><label class="f">מילה חדשה לפיצול <input class="w" data-k="w" value="${esc(box.dataset.w || "renewset")}"></label><button type="button" class="btn ghost" data-k="ap">פצל עם החוקים שנלמדו</button></div><div class="bpeap"></div>`;
    let rules = [];
    const train = () => {
      const s = $("[data-k=s]", box).value.toLowerCase().split(/\s+/).filter(Boolean), K = Math.min(30, Math.max(1, +$("[data-k=k]", box).value || 1));
      const c = new Map(); s.forEach(w => c.set(w, (c.get(w) || 0) + 1));
      const words = [...c.entries()].map((e, i) => [e[1], ["_", ...e[0].split("")], i]).sort((x, y) => y[0] - x[0] || x[2] - y[2]).map(w => [w[0], w[1]]);
      const r = bpeTrain(words, K); rules = r.rules;
      stepper($(".bpeout", box), r.steps, { q: `משפט האימון: ${L(s.join(" "))}. מספר מיזוגים ${L("K = " + K)}. שימו לב: גודל אוצר המילים הסופי הוא ${L("N + K")}.` });
      $(".bpeap", box).innerHTML = "";
    };
    const apply = () => { const w = $("[data-k=w]", box).value.trim().toLowerCase(); if (!w) return; stepper($(".bpeap", box), bpeApply(w, rules), { q: `פיצול של ${L(w)} עם ${rules.length} החוקים שנלמדו` }); };
    box.addEventListener("click", e => { if (e.target.dataset.k === "go") train(); if (e.target.dataset.k === "ap") apply(); });
    train();
  });
  /* the lecture's "higher / highest" example: fixed rules applied to two words */
  $$(".bpeapply").forEach(box => {
    const rules = JSON.parse(box.dataset.rules);
    stepper(box, bpeApply(box.dataset.w, rules), { q: `פיצול ${L(box.dataset.w)} עם החוקים מהשקף` });
  });
}

/* ================= bigram language model ================= */
function toks(t) { return (t.toLowerCase().replace(/’/g, "'").match(/[a-z0-9']+|<\/?s>/g) || []); }
function initBigram() {
  $$(".bigtool").forEach(box => {
    box.innerHTML = `<h4>מחשבון bigram: הסתברות של משפט</h4><p class="small">כותבים קורפוס, ומשפט לבדיקה. סימני פיסוק נמחקים והכול באותיות קטנות, כמו בשאלת המבחן.</p>
      <textarea data-k="c">${esc(box.dataset.corpus || "")}</textarea>
      <div class="row"><label class="f">משפט <input class="w" style="width:22em" data-k="s" value="${esc(box.dataset.s || "")}"></label></div>
      <div class="row"><label class="f"><input type="checkbox" data-k="bos"> להוסיף ${L("<s> … </s>")} לכל משפט</label>
      <label class="f"><input type="checkbox" data-k="lap"> החלקת ${L("add-1")} (לפלס)</label>
      <button type="button" class="btn" data-k="go">חשב</button></div><div class="bigout"></div>`;
    const run = () => {
      const bos = $("[data-k=bos]", box).checked, lap = $("[data-k=lap]", box).checked;
      let raw = $("[data-k=c]", box).value;
      let T = bos ? raw.split(/[.!?]+/).map(s => toks(s)).filter(s => s.length).flatMap(s => ["<s>", ...s, "</s>"]) : toks(raw);
      let S = toks($("[data-k=s]", box).value); if (bos) S = ["<s>", ...S, "</s>"];
      const uni = new Map(), bi = new Map();
      T.forEach((w, i) => { uni.set(w, (uni.get(w) || 0) + 1); if (i + 1 < T.length && !(bos && w === "</s>")) { const k = w + " " + T[i + 1]; bi.set(k, (bi.get(k) || 0) + 1); } });
      const V = new Set(T.filter(w => w !== "<s>")).size;
      const steps = []; let p = 1, pn = 1, pd = 1, exact = true;
      const tbl = (cur) => `<table class="dp"><tr><th>גורם</th><th>מונה</th><th>מכנה</th><th>ערך</th></tr>${S.slice(1).map((w, i) => {
        const a = S[i], c2 = bi.get(a + " " + w) || 0, c1 = uni.get(a) || 0, n = c2 + (lap ? 1 : 0), d = c1 + (lap ? V : 0);
        const cl = i === cur ? ' class="cur"' : i > cur ? ' class="em"' : "";
        return `<tr><td class="l"${i === cur ? ' style="font-weight:800"' : ""}>P(${esc(w)} | ${esc(a)})</td><td${cl}>${n}</td><td${cl}>${d}</td><td${cl}>${frac(n, d)}</td></tr>`;
      }).join("")}</table>`;
      steps.push({ board: tbl(-1), text: `<span class="sh">הכנה</span><p>בקורפוס יש ${T.length} טוקנים${lap ? ` ו-${L("|V| = " + V)} מילים שונות` : ""}. במודל ${L("bigram")} מכפילים את ההסתברויות של כל מילה בהינתן המילה שלפניה:</p><div class="calc">P(${S.join(" ")}) ≈ ${S.slice(1).map((w, i) => `P(${w}|${S[i]})`).join(" · ")}</div><p class="small">${bos ? "" : "כמו בפתרון הרשמי, בלי גורם למילה הראשונה (בלי סימני התחלה)."}</p>` });
      S.slice(1).forEach((w, i) => {
        const a = S[i], c2 = bi.get(a + " " + w) || 0, c1 = uni.get(a) || 0, n = c2 + (lap ? 1 : 0), d = c1 + (lap ? V : 0);
        p *= d ? n / d : 0; pn *= n; pd *= d; if (!d) exact = false;
        steps.push({ board: tbl(i), text: `<span class="sh">${L(`P(${w} | ${a})`)}</span><p>סופרים כמה פעמים ${L(a + " " + w)} מופיעים ברצף: ${c2}. וכמה פעמים ${L(a)} מופיעה בכלל: ${c1}.</p><div class="calc">P(${w}|${a}) = ${lap ? `(C(${a} ${w}) + 1) / (C(${a}) + |V|) = (${c2}+1)/(${c1}+${V})` : `C(${a} ${w}) / C(${a}) = ${c2}/${c1}`} = ${frac(n, d)}</div>${n === 0 ? "<p><b>אפס!</b> הצירוף לא הופיע בקורפוס, ולכן כל המכפלה מתאפסת. זו בדיוק הבעיה שהחלקה פותרת.</p>" : ""}` });
      });
      steps.push({ board: tbl(99), text: `<span class="sh">התוצאה</span><div class="calc">${S.slice(1).map((w, i) => { const a = S[i], c2 = bi.get(a + " " + w) || 0, c1 = uni.get(a) || 0; return frac(c2 + (lap ? 1 : 0), c1 + (lap ? V : 0)); }).join(" · ")} = ${exact ? frac(pn, pd) : "0"}${exact && pn ? " ≈ " + fmt(pn / pd, 6) : ""}</div>` });
      stepper($(".bigout", box), steps, {});
    };
    box.addEventListener("click", e => { if (e.target.dataset.k === "go") run(); });
    run();
  });
}

/* ================= naive bayes ================= */
function initNB() {
  $$(".nbtool").forEach(box => {
    const def = box.dataset.train || "neg|just plain boring\nneg|no surprises and very few laughs\nneg|entirely predictable and lacks energy\npos|the most fun film of the summer\npos|very powerful";
    box.innerHTML = `<h4>מחשבון Naive Bayes עם החלקת add-1</h4><p class="small">כל שורה: מחלקה|טקסט.</p><textarea data-k="t" style="min-height:8em">${esc(def)}</textarea>
      <div class="row"><label class="f">משפט לסיווג <input class="w" style="width:20em" data-k="s" value="${esc(box.dataset.s || "predictable with no fun")}"></label>
      <label class="f"><input type="checkbox" data-k="unk" checked> להשמיט מילים שלא בלקסיקון (כמו ${L("with")})</label><button type="button" class="btn" data-k="go">סווג</button></div><div class="nbout"></div>`;
    const run = () => {
      const docs = $("[data-k=t]", box).value.split("\n").map(l => l.split("|")).filter(x => x.length === 2).map(([c, t]) => [c.trim(), toks(t)]);
      const classes = [...new Set(docs.map(d => d[0]))], V = new Set(docs.flatMap(d => d[1])), nV = V.size;
      let S = toks($("[data-k=s]", box).value); const dropped = $("[data-k=unk]", box).checked ? S.filter(w => !V.has(w)) : [];
      S = S.filter(w => !dropped.includes(w));
      const info = classes.map(c => { const ds = docs.filter(d => d[0] === c), words = ds.flatMap(d => d[1]), cnt = new Map(); words.forEach(w => cnt.set(w, (cnt.get(w) || 0) + 1)); return { c, nd: ds.length, nw: words.length, cnt }; });
      const steps = [];
      const priorT = `<table class="dp"><tr><th>מחלקה</th><th>מסמכים</th><th>P(c)</th><th>מילים במחלקה</th></tr>${info.map(x => `<tr><td>${esc(x.c)}</td><td>${x.nd}</td><td>${frac(x.nd, docs.length)}</td><td>${x.nw}</td></tr>`).join("")}</table><p class="small" style="text-align:center">|V| = ${nV}</p>`;
      steps.push({ board: priorT, text: `<span class="sh">אימון: ${L("prior")} וספירות</span><p>${L("P(c)")} הוא חלק המסמכים במחלקה מתוך ${docs.length} מסמכים. סופרים גם כמה מילים (טוקנים) יש בכל מחלקה, וכמה מילים שונות יש בכל האימון: ${L("|V| = " + nV)}.</p>${dropped.length ? `<p>המילים ${dropped.map(L).join(", ")} לא הופיעו באימון, ולכן משמיטים אותן מהמשפט.</p>` : ""}` });
      const lik = (x, w) => [(x.cnt.get(w) || 0) + 1, x.nw + nV];
      const likT = (upto) => `<table class="dp"><tr><th>מילה</th>${info.map(x => `<th>P(w|${esc(x.c)})</th>`).join("")}</tr>${S.map((w, i) => `<tr><td>${esc(w)}</td>${info.map(x => { const [n, d] = lik(x, w); return `<td class="${i === upto ? "cur" : i > upto ? "em" : ""}">${n}/${d}</td>`; }).join("")}</tr>`).join("")}</table>`;
      S.forEach((w, i) => steps.push({ board: priorT + likT(i), text: `<span class="sh">המילה ${L(w)}</span>${info.map(x => { const c0 = x.cnt.get(w) || 0; return `<div class="calc">P(${w}|${x.c}) = (count(${w},${x.c}) + 1)/(${x.nw} + ${nV}) = (${c0}+1)/${x.nw + nV} = ${frac(c0 + 1, x.nw + nV)}</div>`; }).join("")}<p class="small">בזכות ה-${L("+1")} אף הסתברות לא יוצאת 0, גם למילה שלא הופיעה במחלקה.</p>` }));
      const sc = info.map(x => { let p = x.nd / docs.length; S.forEach(w => { const [n, d] = lik(x, w); p *= n / d; }); return p; });
      const best = sc.indexOf(Math.max(...sc));
      steps.push({ board: priorT + likT(99), text: `<span class="sh">ניקוד וסיווג</span>${info.map((x, k) => `<div class="calc">P(${x.c})·Π P(w|${x.c}) = ${frac(x.nd, docs.length)} · ${S.map(w => { const [n, d] = lik(x, w); return n + "/" + d; }).join(" · ")} = <b${k === best ? ' class="win"' : ""}>${fmt(sc[k], 7)}</b></div>`).join("")}<p>הציון הגבוה הוא של ${L(info[best].c)}, ולכן זה הסיווג. המכנה ${L("P(d)")} זהה לכל המחלקות, ולכן לא צריך לחשב אותו.</p>` });
      stepper($(".nbout", box), steps, {});
    };
    box.addEventListener("click", e => { if (e.target.dataset.k === "go") run(); });
    run();
  });
}

/* ================= Viterbi ================= */
function viterbiSteps(cfg) {
  const T = cfg.tags, W = cfg.words, n = T.length, m = W.length, A = cfg.A, B = cfg.B, pi = cfg.pi;
  const Cm = T.map(() => Array(m).fill(null)), Dm = T.map(() => Array(m).fill(null));
  const steps = [];
  const mats = (mk = {}) => {
    const t = (M, name, f) => `<table class="dp"><caption>${name}</caption><tr><th></th>${W.map(w => `<th>${esc(w)}</th>`).join("")}</tr>${T.map((tg, i) => `<tr><th>${esc(tg)}</th>${W.map((_, j) => { const v = M[i][j]; return `<td class="${mk[name + i + "," + j] || ""}${v === null ? " em" : ""}">${v === null ? "·" : f(v)}</td>`; }).join("")}</tr>`).join("")}</table>`;
    return `<div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center">${t(Cm, "C", v => fmt(v, 5))}${t(Dm, "D", v => v === 0 ? "0" : v < 0 ? "—" : esc(T[v - 1]))}</div>`;
  };
  T.forEach((tg, i) => { Cm[i][0] = pi[i] * B[i][0]; Dm[i][0] = 0; });
  steps.push({
    board: mats(Object.fromEntries(T.map((_, i) => ["C" + i + ",0", "cur"]))),
    text: `<span class="sh">אתחול: העמודה של ${L(W[0])}</span><p>לכל תגית ${L("i")}: ההסתברות להתחיל בה כפול ההסתברות שהיא פולטת את המילה הראשונה.</p><div class="calc">${T.map((tg, i) => `C(${tg}, ${W[0]}) = π(${tg}) · B(${tg}, ${W[0]}) = ${pi[i]} · ${B[i][0]} = ${fmt(Cm[i][0], 5)}`).join("\n")}</div><p>ב-${L("D")} רושמים 0: אין תגית קודמת.</p>`
  });
  for (let j = 1; j < m; j++) for (let i = 0; i < n; i++) {
    const cand = T.map((_, k) => Cm[k][j - 1] * A[k][i] * B[i][j]);
    let bk = 0; cand.forEach((v, k) => { if (v > cand[bk]) bk = k; });
    Cm[i][j] = cand[bk]; Dm[i][j] = cand[bk] > 0 ? bk + 1 : -1;
    const mk = {}; T.forEach((_, k) => mk["C" + k + "," + (j - 1)] = k === bk ? "path" : "src"); mk["C" + i + "," + j] = "cur"; mk["D" + i + "," + j] = "cur";
    steps.push({
      board: mats(mk),
      text: `<span class="sh">${L(`C(${T[i]}, ${W[j]})`)}: המילה ${L(W[j])} עם התגית ${L(T[i])}</span><p>לכל תגית קודמת ${L("k")} מחשבים: הערך הקודם × מעבר מ-${L("k")} ל-${L(T[i])} × פליטת ${L(W[j])} מ-${L(T[i])} (${L(String(B[i][j]))}).</p><div class="calc">${T.map((tk, k) => `k=${tk.padEnd(5)} ${fmt(Cm[k][j - 1], 5)} · ${A[k][i]} · ${B[i][j]} = ${fmt(cand[k], 6)}${k === bk && cand[bk] > 0 ? '  <span class="win">← מקסימום</span>' : ""}`).join("\n")}</div><p>${cand[bk] > 0 ? `הכי טוב להגיע מ-${L(T[bk])}: רושמים ${L(fmt(cand[bk], 6))} ב-${L("C")} ואת ${L(T[bk])} ב-${L("D")}.` : `כל המועמדים 0 (התגית ${L(T[i])} לא פולטת את ${L(W[j])}), ולכן ${L("C = 0")}.`}</p>`
    });
  }
  /* backward pass */
  let last = 0; T.forEach((_, i) => { if (Cm[i][m - 1] > Cm[last][m - 1]) last = i; });
  const path = Array(m); path[m - 1] = last; for (let j = m - 1; j > 0; j--) path[j - 1] = Dm[path[j]][j] - 1;
  const mk = {}; path.forEach((i, j) => { mk["C" + i + "," + j] = "path"; mk["D" + i + "," + j] = "path"; }); mk["C" + last + "," + (m - 1)] = "fin";
  steps.push({
    board: mats(mk) + `<div class="posrow">${W.map((w, j) => `<div class="pw"><b>${esc(T[path[j]])}</b><span>${esc(w)}</span></div>`).join("")}</div>`,
    text: `<span class="sh">מעבר אחורה</span><p>בעמודה האחרונה בוחרים את התא עם ה-${L("C")} הגבוה ביותר: ${L(T[last])} (${L(fmt(Cm[last][m - 1], 6))}).</p><p>מכאן הולכים אחורה עם ${L("D")}: כל תא אומר מאיזו תגית הגענו אליו.</p><div class="calc">${path.map((i, j) => `${W[j]} → ${T[i]}`).join("\n")}</div><p>זו סדרת התגיות הסבירה ביותר. ${L(fmt(Cm[last][m - 1], 6))} היא ההסתברות של המסלול הזה (המשותפת למילים ולתגיות).</p>`
  });
  return steps;
}
function initViterbi() {
  $$(".vittool").forEach(box => {
    const cfg = JSON.parse(box.dataset.cfg);
    stepper(box, viterbiSteps(cfg), { q: `<b>תיוג ${L(cfg.words.join(" "))}</b> עם המטריצות ${L("π, A, B")} שבטבלאות למעלה. כל תא ב-${L("C")} מחושב מכל העמודה הקודמת. המקור הטוב ביותר מסומן בירוק.` });
  });
}

/* ================= CKY ================= */
function ckySteps(words, rules, lex) {
  const n = words.length, tab = {}, steps = [];
  const key = (i, j) => i + "," + j;
  const board = (mk = {}) => {
    let h = `<table class="dp"><tr><th></th>${words.map(w => `<th>${esc(w)}</th>`).join("")}</tr>`;
    for (let len = 1; len <= n; len++) {
      h += `<tr><th>${len}</th>`;
      for (let i = 0; i < n; i++) {
        if (i + len > n) { h += "<td></td>"; continue; }
        const k = key(i, i + len), v = tab[k];
        h += `<td class="${mk[k] || ""}${v === undefined ? " em" : ""}">${v === undefined ? "·" : v.length ? esc(v.join(", ")) : "—"}</td>`;
      }
      h += "</tr>";
    }
    return h + "</table>";
  };
  words.forEach((w, i) => tab[key(i, i + 1)] = (lex[w] || []).slice());
  steps.push({ board: board(Object.fromEntries(words.map((_, i) => [key(i, i + 1), "cur"]))), text: `<span class="sh">אורך 1: מילים בודדות</span><p>לכל מילה רושמים את המשתנים שגוזרים אותה ישירות (חוקי ${L("A → a")}).</p><div class="calc">${words.map(w => `${w}: ${(lex[w] || []).join(", ") || "—"}`).join("\n")}</div>` });
  for (let len = 2; len <= n; len++) for (let i = 0; i + len <= n; i++) {
    const j = i + len, cell = new Set(), lines = [], mk = {};
    for (let k = i + 1; k < j; k++) {
      const L1 = tab[key(i, k)], R1 = tab[key(k, j)], found = [];
      L1.forEach(b => R1.forEach(c => rules.forEach(([A, B, Cc]) => { if (B === b && Cc === c) { cell.add(A); found.push(`${A} → ${B} ${Cc}`); } })));
      lines.push(`[${words.slice(i, k).join(" ")}] [${words.slice(k, j).join(" ")}]   {${L1.join(",") || "∅"}} × {${R1.join(",") || "∅"}}   ${found.length ? "✓ " + found.join(", ") : "✗"}`);
      mk[key(i, k)] = mk[key(i, k)] || "src"; mk[key(k, j)] = mk[key(k, j)] || "src";
    }
    tab[key(i, j)] = [...cell]; mk[key(i, j)] = "cur";
    steps.push({ board: board(mk), text: `<span class="sh">אורך ${len}: ${L(words.slice(i, j).join(" "))}</span><p>בודקים כל חלוקה לשני חלקים רצופים, ומחפשים חוק ${L("A → B C")} כך ש-${L("B")} גוזר את החלק השמאלי ו-${L("C")} את הימני.</p><div class="calc">${lines.join("\n")}</div><p>בתא: ${cell.size ? L([...cell].join(", ")) : "ריק (—)"}.</p>` });
  }
  const ok = tab[key(0, n)].includes("S");
  const mk = {}; mk[key(0, n)] = ok ? "fin" : "cur";
  steps.push({ board: board(mk), text: `<span class="sh">${ok ? "המחרוזת מתקבלת" : "המחרוזת נדחית"}</span><p>בתא העליון (כל המחרוזת) ${ok ? `יש ${L("S")}, ולכן המחרוזת שייכת לשפה של הדקדוק.` : `אין ${L("S")}, ולכן המחרוזת לא שייכת לשפה של הדקדוק.`}</p>` });
  return steps;
}
function initCKY() {
  $$(".ckytool").forEach(box => {
    const rules = JSON.parse(box.dataset.rules), lex = JSON.parse(box.dataset.lex), free = box.hasAttribute("data-free");
    box.innerHTML = (free ? `<div class="row"><label class="f">מחרוזת <input class="w" data-k="s" value="${esc(box.dataset.s)}"></label><button type="button" class="btn" data-k="go">הרץ CKY</button></div>` : "") + `<div class="ckyout"></div>`;
    const run = () => {
      const s = free ? $("[data-k=s]", box).value.trim() : box.dataset.s;
      const words = s.includes(" ") ? s.split(/\s+/) : s.split("");
      stepper($(".ckyout", box), ckySteps(words.slice(0, 9), rules, lex), { q: `<b>${L(s)}</b>: הטבלה כמו בשקפים. שורה = אורך תת-המחרוזת, עמודה = המקום שבו היא מתחילה.` });
    };
    box.addEventListener("click", e => { if (e.target.dataset.k === "go") run(); });
    run();
  });
}

/* ================= small calculators ================= */
function initSoftmax() {
  $$(".smtool").forEach(box => {
    box.innerHTML = `<h4>softmax עם טמפרטורה</h4><div class="row"><label class="f">וקטור (לפני softmax) <input class="w" data-k="v" value="${esc(box.dataset.v || "0, 1, 2")}"></label>
      <label class="f">טמפרטורה ${L("T")} <input type="range" min="0.2" max="5" step="0.1" value="1" data-k="t"> <b data-k="tv">1</b></label></div><div class="smout"></div>`;
    const run = () => {
      const v = $("[data-k=v]", box).value.split(/[ ,]+/).filter(Boolean).map(Number).filter(x => !isNaN(x)), T = +$("[data-k=t]", box).value;
      $("[data-k=tv]", box).textContent = T;
      const e = v.map(x => Math.exp(x / T)), s = e.reduce((a, b) => a + b, 0), p = e.map(x => x / s);
      const H = -p.reduce((a, q) => a + (q > 0 ? q * Math.log(q) : 0), 0);
      const W = 300, bh = 22;
      $(".smout", box).innerHTML = `<div class="calc">${v.map((x, i) => `e^(${x}/${T}) = ${fmt(e[i], 4)}`).join("\n")}\nסכום = ${fmt(s, 4)}\n${p.map((q, i) => `p${i + 1} = ${fmt(e[i], 4)} / ${fmt(s, 4)} = ${fmt(q, 3)}`).join("\n")}</div>
      <svg viewBox="0 0 ${W + 120} ${v.length * (bh + 8) + 10}" style="max-width:520px;direction:ltr">${p.map((q, i) => `<text x="0" y="${i * (bh + 8) + 20}" class="mono">v${i + 1}=${v[i]}</text><rect x="70" y="${i * (bh + 8) + 5}" width="${(q * W).toFixed(1)}" height="${bh}" class="bar"/><text x="${75 + q * W}" y="${i * (bh + 8) + 21}">${fmt(q, 3)}</text>`).join("")}</svg>
      <p>אנטרופיה של ההתפלגות: ${L(fmt(H, 3) + " nats")}. ${T > 1 ? "טמפרטורה גבוהה מ-1 מחלקת בעוד מספר, ולכן הפערים קטנים וההתפלגות <b>שטוחה</b> יותר." : T < 1 ? "טמפרטורה נמוכה מ-1 מגדילה את הפערים, וההתפלגות <b>חדה</b> יותר: המילה הסבירה ביותר מקבלת עוד יותר הסתברות." : "בטמפרטורה 1 זה softmax רגיל."}</p>`;
    };
    box.addEventListener("input", run); run();
  });
}
function initConf() {
  $$(".conftool").forEach(box => {
    const M0 = JSON.parse(box.dataset.m || "[[50,10,10],[20,50,20],[5,5,50]]"), names = (box.dataset.names || "A,B,C").split(",");
    const n = names.length;
    box.innerHTML = `<h4>מטריצת confusion: מדדים לכל מחלקה</h4><p class="small">שורה = המחלקה האמיתית, עמודה = מה שהמסווג חזה. אפשר לשנות כל מספר.</p>
      <table class="dp"><tr><th></th>${names.map(x => `<th>חזוי ${esc(x)}</th>`).join("")}</tr>${names.map((r, i) => `<tr><th>אמיתי ${esc(r)}</th>${names.map((_, j) => `<td><input class="n" data-i="${i}" data-j="${j}" value="${M0[i][j]}"></td>`).join("")}</tr>`).join("")}</table><div class="cfout"></div>`;
    const run = () => {
      const M = names.map((_, i) => names.map((_, j) => +$(`[data-i="${i}"][data-j="${j}"]`, box).value || 0));
      const tot = M.flat().reduce((a, b) => a + b, 0), diag = M.reduce((a, r, i) => a + r[i], 0);
      let h = `<table class="dp"><tr><th>מחלקה</th><th>precision</th><th>recall</th><th>F1</th></tr>`;
      names.forEach((c, k) => {
        const col = M.reduce((a, r) => a + r[k], 0), row = M[k].reduce((a, b) => a + b, 0), p = M[k][k] / col, r = M[k][k] / row, f = 2 * p * r / (p + r);
        h += `<tr><td>${esc(c)}</td><td>${M[k][k]}/${col} = ${fmt(p, 3)}</td><td>${M[k][k]}/${row} = ${fmt(r, 3)}</td><td>${fmt(f, 3)}</td></tr>`;
      });
      h += `</table><div class="calc">accuracy = (${M.map((r, i) => r[i]).join(" + ")}) / ${tot} = ${diag}/${tot} = ${fmt(diag / tot, 4)}</div><p class="small">precision של מחלקה = התא באלכסון חלקי <b>סכום העמודה</b> (כל מה שנחזה כמחלקה הזו). recall = התא באלכסון חלקי <b>סכום השורה</b> (כל מה שבאמת שייך אליה).</p>`;
      $(".cfout", box).innerHTML = h;
    };
    box.addEventListener("input", run); run();
  });
}
function initCos() {
  $$(".costool").forEach(box => {
    box.innerHTML = `<h4>דמיון קוסינוס בין שני וקטורים</h4><div class="row"><label class="f">v <input class="w" data-k="a" value="${esc(box.dataset.a || "442, 8, 2")}"></label><label class="f">w <input class="w" data-k="b" value="${esc(box.dataset.b || "5, 3982, 3325")}"></label></div><div class="coout"></div>`;
    const run = () => {
      const a = $("[data-k=a]", box).value.split(/[ ,]+/).filter(Boolean).map(Number), b = $("[data-k=b]", box).value.split(/[ ,]+/).filter(Boolean).map(Number);
      if (a.length !== b.length || a.some(isNaN) || b.some(isNaN)) { $(".coout", box).innerHTML = '<p class="small">שני הווקטורים צריכים להיות באותו אורך.</p>'; return; }
      const dot = a.reduce((s, x, i) => s + x * b[i], 0), na = Math.hypot(...a), nb = Math.hypot(...b);
      $(".coout", box).innerHTML = `<div class="calc">v·w = ${a.map((x, i) => `${x}·${b[i]}`).join(" + ")} = ${fmt(dot, 4)}\n||v|| = √(${a.map(x => x + "²").join(" + ")}) = ${fmt(na, 4)}\n||w|| = √(${b.map(x => x + "²").join(" + ")}) = ${fmt(nb, 4)}\ncos(v,w) = ${fmt(dot, 4)} / (${fmt(na, 4)} · ${fmt(nb, 4)}) = <b>${fmt(dot / (na * nb), 4)}</b></div>`;
    };
    box.addEventListener("input", run); run();
  });
}

/* ================= figures: zoom when wider than the column ================= */
function initZoom() {
  $$("figure.fig").forEach(f => {
    const b = document.createElement("button"); b.type = "button"; b.className = "zoombtn"; b.textContent = "הגדל"; b.hidden = true;
    b.addEventListener("click", () => { const z = f.classList.toggle("zoomed"); b.textContent = z ? "התאם לרוחב" : "הגדל"; });
    f.prepend(b);
    const s = $("svg", f), w = s ? +(s.getAttribute("viewBox") || "0 0 0 0").split(" ")[2] : 0;
    const ref = () => { b.hidden = !(w > f.clientWidth * 1.35) && !f.classList.contains("zoomed"); };
    ref(); addEventListener("resize", ref);
  });
}

/* ================= term tooltips: hover on desktop, tap on touch ================= */
(function () {
  const tip = document.createElement("div"); tip.className = "gtip"; tip.setAttribute("role", "tooltip"); tip.hidden = true; tip.dir = "rtl"; document.body.append(tip);
  let cur = null, at = 0;
  const f = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/[A-Za-z][A-Za-z0-9 .,'’\-_()\/=+*|]*[A-Za-z0-9)]|[A-Za-z]/g, m => `<bdi dir="ltr">${m}</bdi>`);
  function show(el) {
    if (cur !== el) at = Date.now(); cur = el; tip.innerHTML = `<b>${esc(el.textContent)}</b> ${f(el.dataset.tip)}`; tip.hidden = false;
    const r = el.getBoundingClientRect(), w = Math.min(320, innerWidth - 24); tip.style.maxWidth = w + "px";
    const tw = tip.offsetWidth, th = tip.offsetHeight; let x = r.left + r.width / 2 - tw / 2; x = Math.max(12, Math.min(x, innerWidth - tw - 12));
    let y = r.top - th - 8; if (y < 8) y = r.bottom + 8; tip.style.left = x + "px"; tip.style.top = y + "px";
  }
  function hide() { cur = null; tip.hidden = true; }
  document.addEventListener("pointerover", e => { if (e.pointerType !== "mouse") return; const g = e.target.closest(".gt"); if (g && g !== cur) show(g); else if (!g && cur) hide(); });
  document.addEventListener("focusin", e => { const g = e.target.closest(".gt"); if (g) show(g); });
  document.addEventListener("focusout", e => { if (e.target.closest(".gt")) hide(); });
  document.addEventListener("click", e => { const g = e.target.closest(".gt"); if (g) { if (cur === g && Date.now() - at > 350) hide(); else show(g); } else hide(); });
  addEventListener("scroll", hide, { passive: true });
})();

function boot() {
  initStatic(); initMED(); initBPE(); initBigram(); initNB(); initViterbi(); initCKY(); initSoftmax(); initConf(); initCos(); initZoom();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
