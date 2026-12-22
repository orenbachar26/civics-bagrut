/* אתר למידה לבגרות באזרחות. הנתונים: data.js (נושאים ומושגים), questions.js (תרגול), pictures.js (איורי הסיפורים) – נוצרים ב-build.py */
"use strict";
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const main = $("#main"), dlg = $("#dlg"), ALL = "כל התשובות נכונות";
const KEY = "civics-bagrut-v1", blank = { done: {}, known: {}, best: {}, miss: {}, last: "", sort: "m" };
let S = blank;
try { S = Object.assign({}, blank, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const loaded = {};
const need = f => loaded[f] || (loaded[f] = new Promise((ok, no) => { const s = document.createElement("script"); s.src = f; s.onload = ok; s.onerror = () => { delete loaded[f]; no(new Error(f)); }; document.head.append(s); }));
const topic = id => D.topics.find(t => t.id === id), PARTS = ["", "מדינה יהודית ודמוקרטית", "מהי דמוקרטיה", "המשטר בישראל"];
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22Zm-2.5 6.2 7.2 4.8-7.2 4.8Z"/></svg>';
const NAV = [["", "נושאים"], ["glossary", "מושגים"], ["practice", "תרגול"], ["exam", "איך עונים"], ["library", "מצגות וסרטונים"], ["games", "משחקים"]];
const GAMES = [["mivtza/", "מבצע בגרות", "תשע משימות קצרות: זיהוי מושג באירוע, השוואות וכתיבת תשובה מלאה. מתאים גם לחמש דקות."],
  ["https://orenbachar26.github.io/civics-temple/", "מקדש הבגרות האבוד", "חדר בריחה בתלת־ממד עם 12 תחנות. בכל משחק מוגרלות שאלות אחרות."],
  ["https://orenbachar26.github.io/civics-jerusalem-quest/", "המגילה האבודה", "הרפתקה בירושלים: הכנסת, הממשלה, בית המשפט העליון וארכיון המדינה."],
  ["https://orenbachar26.github.io/civics-kaplan-night/", "לילה בקפלן", "הרפתקה על הזכויות שבאות לידי ביטוי בהפגנה."],
  ["https://orenbachar26.github.io/civics-mosaic/", "פסיפס", "הרפתקה על ישראל כמדינה יהודית ודמוקרטית."]];

/* ---------- רכיבים משותפים ---------- */
const defn = c => `<ol class="def">${c.p.map(([m, t, sub]) => `<li${sub ? ' class="sub"' : ""}><span class="m">${esc(m)}</span><span>${rich(t)}</span></li>`).join("")}</ol>${c.mn ? `<p class="mn"><b>איך זוכרים:</b> ${rich(c.mn)}</p>` : ""}`;
const concept = (c, open, withTopic) => `<details class="con" id="${c.id}" data-c="${c.id}"${open ? " open" : ""}><summary><span>${esc(c.n)}</span>${c.bg ? '<span class="tag gr">רקע</span>' : ""}${c.f > 1 ? `<span class="tag hot">נשאל ${c.f} פעמים</span>` : ""}${withTopic ? `<span class="tag">${esc(topic(c.t).n)}</span>` : ""}</summary>
  <div class="bd">${defn(c)}${c.s ? '<details class="story"><summary>סיפור קצר שעוזר לזכור</summary><div class="g"></div></details>' : ""}</div></details>`;
function wireConcepts(root) {
  $$(".story", root).forEach(d => d.addEventListener("toggle", async () => {
    const g = $(".g", d); if (!d.open || g.innerHTML) return;
    const c = D.concepts.find(x => x.id === d.closest("[data-c]").dataset.c);
    g.innerHTML = `<div class="pic" aria-hidden="true"></div><div><p>${rich(c.s)}</p><p class="rhyme">${c.r.map(rich).join("<br>")}</p><b>מצאו בסיפור</b><ul class="find">${c.l.map(([q, a]) => `<li>״${rich(q)}״<br><span class="muted">${rich(a)}</span></li>`).join("")}</ul></div>`;
    try { await need("pictures.js"); $(".pic", g).innerHTML = PIC[c.id] || ""; } catch (e) {}
  }));
}
const nbCard = n => `<button class="mcard" data-nb="${n.id}"><img src="nb/${n.id}-01.webp" alt="" loading="lazy" width="320" height="180"><span class="tx"><b>${esc(n.n)}</b><small>${n.k} שקופיות · NotebookLM</small></span></button>`;
const vCard = v => `<button class="mcard" data-vid="media/${v.id}.mp4" data-name="${esc(v.n)}"><span class="cv">${PLAY}</span><span class="tx"><b>${esc(v.n)}</b><small>סרטון · NotebookLM${v.note ? "<br>" + esc(v.note) : ""}</small></span></button>`;
const lessons = u => `<ul class="les">${D.units[u].l.map(([n, v]) => `<li><button data-vid="units/videos/${u}-${v}.mp4" data-name="${esc(n)}">${PLAY}<span>${esc(n)}</span></button></li>`).join("")}</ul>`;

/* ---------- חלון צפייה ---------- */
let deck = null;
const para = a => a.map(p => `<p>${esc(p)}</p>`).join("");
async function slideText() {
  const d = deck; try { await need("slides.js?v=5"); } catch (e) { return; }
  if (deck !== d || !d) return;
  const p = SLD[d.n.id][d.i - 1]; $("img", dlg).alt = `${d.n.n}, שקופית ${d.i} מתוך ${d.n.k}. ${p[0]}`; $(".vt div", dlg).innerHTML = para(p);
}
function showSlide() {
  const { n, i } = deck, src = k => `nb/${n.id}-${String(k).padStart(2, "0")}.webp`;
  $("img", dlg).src = src(i); $("img", dlg).alt = `${n.n}, שקופית ${i} מתוך ${n.k}`; $(".vc", dlg).textContent = `${i} מתוך ${n.k}`;
  $("[data-pv]", dlg).disabled = i === 1; $("[data-nx]", dlg).disabled = i === n.k; if (i < n.k) new Image().src = src(i + 1);
  $(".vt div", dlg).innerHTML = ""; slideText();
}
const move = d => { if (deck && deck.i + d >= 1 && deck.i + d <= deck.n.k) { deck.i += d; showSlide(); } };
const vhead = n => `<div class="vh"><b>${esc(n)}</b><button data-x>סגירה</button></div>`;
function openDeck(id) {
  const n = D.nb.find(x => x.id === id); deck = { n, i: 1 };
  dlg.innerHTML = `${vhead(n.n)}<div class="vs"><img alt=""></div><div class="vf"><button data-pv>→ הקודמת</button><span class="vc" aria-live="polite"></span><button data-nx>הבאה ←</button></div><details class="vt"><summary>טקסט השקופית</summary><div aria-live="polite"></div></details>`;
  showSlide(); dlg.showModal(); $("[data-nx]", dlg).focus();
}
function openVideo(src, name) {
  deck = null; dlg.innerHTML = `${vhead(name)}<div class="vs"><video controls autoplay playsinline src="${esc(src)}"><track kind="captions" srclang="he" label="עברית"${src.startsWith("media/") ? " default" : ""} src="${esc(src.replace(/mp4$/, "vtt"))}"></video></div><details class="vt"><summary>תמליל הסרטון</summary><div></div></details>`;
  $(".vt", dlg).addEventListener("toggle", async e => { const o = $("div", e.target); if (o.innerHTML) return; try { await need("transcripts.js?v=5"); o.innerHTML = para(TRN[src] || ["אין תמליל לסרטון הזה."]); } catch (x) { o.textContent = "התמליל לא נטען. נסו שוב."; } });
  $("video", dlg).onerror = () => { $(".vs", dlg).innerHTML = '<p style="padding:40px">הסרטון לא נטען. בדקו את החיבור לרשת ונסו שוב.</p>'; }; dlg.showModal();
}
dlg.addEventListener("click", e => { if (e.target === dlg || e.target.closest("[data-x]")) dlg.close(); else if (e.target.closest("[data-nx]")) move(1); else if (e.target.closest("[data-pv]")) move(-1); });
dlg.addEventListener("close", () => { dlg.innerHTML = ""; deck = null; });
dlg.addEventListener("keydown", e => { if (deck && e.key === "ArrowLeft") move(1); if (deck && e.key === "ArrowRight") move(-1); });
let tx = 0; dlg.addEventListener("touchstart", e => tx = e.touches[0].clientX, { passive: true });
dlg.addEventListener("touchend", e => { const d = e.changedTouches[0].clientX - tx; if (deck && Math.abs(d) > 50) move(d > 0 ? 1 : -1); }, { passive: true });
document.addEventListener("click", e => { const b = e.target.closest("[data-nb]"), v = e.target.closest("[data-vid]"); if (b) openDeck(b.dataset.nb); else if (v) openVideo(v.dataset.vid, v.dataset.name); });

/* ---------- בית ---------- */
function home() {
  const n = D.topics.filter(t => S.done[t.id]).length, last = topic(S.last);
  const slip = t => `<li><a class="slip" href="#/t/${t.id}"><span class="no">נושא ${t.num}</span><span class="let" aria-hidden="true">${t.l}</span><b>${esc(t.n)}</b><span class="fq${t.ex >= 18 ? " hot" : ""}">ב־${t.ex} מתוך 22 בחינות</span>${S.done[t.id] ? '<span class="stamp">למדתי</span>' : ""}</a></li>`;
  const trays = S.sort === "f" ? `<section class="sec"><h2>מהנושא הנפוץ בבגרות אל הנדיר</h2><ul class="tray">${[...D.topics].sort((a, b) => b.ex - a.ex || b.cnt - a.cnt).map(slip).join("")}</ul></section>`
    : [1, 2, 3].map(p => { const T = D.topics.filter(t => t.part === p); return `<section class="sec"><div class="partname"><h2>${PARTS[p]}</h2><span class="muted">${T.filter(t => S.done[t.id]).length} מתוך ${T.length} נלמדו</span></div><ul class="tray${T.length % 4 ? "" : " four"}" style="margin-top:14px">${T.map(slip).join("")}</ul></section>`; }).join("");
  main.innerHTML = `<div class="hero"><div><h1>בוחרים נושא, לומדים, מתרגלים</h1><p class="lead">כל נושאי הבגרות באזרחות לפי מיקוד תשפ״ז (שאלון 34271): הגדרות, שיעורים בסרטון, מצגות ושאלות בסגנון הבחינה.</p>
    <div class="row">${last ? `<a class="btn" href="#/t/${last.id}">להמשיך: ${esc(last.n)}</a>` : '<a class="btn" href="#/t/1">להתחיל מהנושא הראשון</a>'}<a class="btn line" href="#/practice">ישר לתרגול</a></div></div>
    <div class="count">${n}/${D.topics.length}<small>נושאים שלמדתי</small></div></div>
    <div class="row" style="margin-top:34px"><span class="muted">סדר הנושאים:</span><div class="seg"><button data-s="m" aria-pressed="${S.sort !== "f"}">לפי המיקוד</button><button data-s="f" aria-pressed="${S.sort === "f"}">לפי שכיחות בבגרות</button></div></div>
    <div id="trays">${trays}</div><p class="muted small" style="margin-top:20px">השכיחות: בכמה מ־22 בחינות 34281 (חורף תשע״ו – קיץ תשפ״ו) נשאלה לפחות שאלה אחת מהנושא. נושאים 1–2, 7–8 ו־13–17 נספרו יחד.</p>`;
  $$("[data-s]").forEach(b => b.onclick = () => { S.sort = b.dataset.s; save(); home(); $(`[data-s="${S.sort}"]`).focus(); });
}

/* ---------- עמוד נושא ---------- */
function topicPage(id, cid) {
  const t = topic(id); if (!t) return home();
  S.last = id; save();
  const C = D.concepts.filter(c => c.t === id), core = C.filter(c => !c.bg), bg = C.filter(c => c.bg), nb = D.nb.filter(n => n.t.includes(id)), vid = D.vid.filter(v => v.t.includes(id)), i = D.topics.indexOf(t), nx = D.topics[i + 1];
  const share = D.topics.filter(x => x.u === t.u && x !== t);
  main.innerHTML = `<div class="thead"><div class="bigslip" aria-hidden="true">${t.l}</div><div><p class="muted" style="margin:0">נושא ${t.num} במיקוד · ${PARTS[t.part]}</p><h1>${esc(t.n)}</h1>
    <p class="lead">${core.length === 1 ? "מושג חובה אחד" : core.length + " מושגי חובה"}. ${t.exg !== t.num ? `נושאים ${t.exg} הופיעו יחד` : "הנושא הופיע"} ב־${t.ex} מתוך 22 בחינות הבגרות האחרונות.</p></div></div>
    <div class="jump" role="group" aria-label="בעמוד הזה"><button data-j="s-con">מושגים</button><button data-j="s-les">שיעורים</button>${nb.length || vid.length ? '<button data-j="s-nb">מצגות וסרטונים</button>' : ""}<button data-j="s-prac">תרגול</button></div>
    <section class="sec" id="s-con"><h2>המושגים שצריך לדעת</h2>${core.map((c, k) => concept(c, cid ? c.id === cid : k === 0)).join("")}
      ${bg.length ? `<h3 style="margin:26px 0 4px">מושגי רקע</h3><p class="muted">עוזרים להבין את הנושא. לא צריך לשנן את ההגדרה.</p>${bg.map(c => concept(c, c.id === cid)).join("")}` : ""}</section>
    <section class="sec two" id="s-les"><div class="card"><h2>שיעורים בסרטון</h2><p class="muted" style="margin-top:6px">${share.length ? `היחידה משותפת גם ל: ${share.map(x => esc(x.n)).join(", ")}.` : "סרטונים קצרים, אחד לכל שיעור."}</p>${lessons(t.u)}</div>
      <div class="card"><h2>יחידה ללמידה עצמאית</h2><p class="muted" style="margin-top:6px">${esc(D.units[t.u].n)}: השיעורים עם שאלות בדיקה, סיכום ולומדה. טוב למי שלומד את הנושא מההתחלה.</p><div class="row"><a class="btn" href="units/${t.u}.html">כניסה ליחידה</a></div>
      <h3 style="margin-top:28px">מצגת הנושא</h3><p class="muted">קובץ PowerPoint עם הגדרות, תרשימים וסרטונים.</p><a class="btn line" href="decks/topic-${t.deck}.pptx" download="${esc(t.n)}.pptx">הורדת המצגת</a></div></section>
    ${nb.length || vid.length ? `<section class="sec" id="s-nb"><h2>מצגות וסרטונים נוספים</h2><div class="media">${nb.map(nbCard).join("")}${vid.map(vCard).join("")}</div></section>` : ""}
    <section class="sec" id="s-prac"><h2>לתרגל את הנושא</h2><div class="row"><a class="btn" href="#/run/cards/${id}">כרטיסיות מושגים</a><a class="btn" href="#/run/mc/${t.u}">שאלות אמריקאיות</a><a class="btn" href="#/run/event/${t.u}">אירוע כמו בבגרות</a><a class="btn" href="#/run/open/${t.u}">שאלה פתוחה</a><a class="btn line" href="#/quiz/${t.u}">בוחן מסכם${S.best[t.u] != null ? ` (השיא שלי: ${S.best[t.u]})` : ""}</a></div></section>
    <section class="sec card row" style="justify-content:space-between"><div><h3>סיימתם את הנושא?</h3><span class="muted">החותמת תופיע על הפתק בעמוד הנושאים.</span></div><div class="row"><button class="btn${S.done[id] ? " line" : ""}" id="done"></button>${nx ? `<a class="btn line" href="#/t/${nx.id}">הנושא הבא: ${esc(nx.n)}</a>` : ""}</div></section>`;
  const b = $("#done"), lab = () => { b.textContent = S.done[id] ? "לבטל את הסימון ״למדתי״" : "למדתי את הנושא"; b.classList.toggle("line", !!S.done[id]); }; lab();
  b.onclick = () => { if (S.done[id]) delete S.done[id]; else S.done[id] = 1; save(); lab(); };
  $$("[data-j]").forEach(j => j.onclick = () => document.getElementById(j.dataset.j).scrollIntoView());
  wireConcepts(main); if (cid) requestAnimationFrame(() => document.getElementById(cid)?.scrollIntoView());
}

/* ---------- מושגים ---------- */
const flat = s => s.replace(/[״"׳'\-־–()*]/g, "").replace(/עיקרון/g, "עקרון");
function glossary() {
  main.innerHTML = `<h1>כל המושגים</h1><p class="lead">${D.concepts.length} מושגים עם הגדרה בנקודות. ליד כל נקודה מופיעה השאלה שהיא עונה עליה.</p>
    <div class="find-bar"><input type="search" id="q" placeholder="חיפוש מושג" aria-label="חיפוש מושג"><select id="tp" aria-label="סינון לפי נושא"><option value="">כל הנושאים</option>${D.topics.map(t => `<option value="${t.id}">${t.num}. ${esc(t.n)}</option>`).join("")}</select><a class="btn line" href="docs/glossary.pdf" target="_blank" rel="noopener">המילון להדפסה (PDF)</a></div><p class="muted" id="cnt" aria-live="polite"></p><div id="list"></div>`;
  const draw = () => {
    const q = flat($("#q").value.trim()), tp = $("#tp").value; let L = D.concepts.filter(c => !tp || c.t === tp);
    if (q) { const inName = L.filter(c => flat(c.n).includes(q)), inDef = L.filter(c => !flat(c.n).includes(q) && flat(c.p.map(p => p[1]).join(" ")).includes(q)); L = [...inName, ...inDef]; }
    $("#cnt").textContent = L.length ? `${L.length} מושגים` : "לא נמצא מושג כזה. נסו מילה אחרת או חלק מהמילה."; $("#list").innerHTML = L.map(c => concept(c, L.length === 1, true)).join(""); wireConcepts($("#list"));
  };
  $("#q").oninput = draw; $("#tp").onchange = draw; draw();
}

/* ---------- תרגול ---------- */
function practice() {
  const m = Object.keys(S.miss).length, kn = Object.keys(S.known).length;
  const uo = Object.entries(D.units).map(([k, u]) => `<option value="${k}">${esc(u.n)}</option>`).join(""), to = D.topics.map(t => `<option value="${t.id}">${esc(t.n)}</option>`).join("");
  const card = (mode, h, p, o, btn) => `<div class="card"><h2>${h}</h2><p>${p}</p><select aria-label="נושא – ${h}">${`<option value="all">כל הנושאים</option>`}${o}</select><button class="btn" data-m="${mode}">${btn}</button></div>`;
  main.innerHTML = `<h1>תרגול</h1><p class="lead">בוחרים סוג תרגול ונושא. המשוב מופיע מיד אחרי כל תשובה.</p>
    ${m ? `<div class="card row" style="margin-top:22px;justify-content:space-between"><div><h3>חזרה על טעויות</h3><span class="muted">${m === 1 ? "שאלה אחת מחכה" : m + " שאלות מחכות"} לתיקון. שאלה שתענו עליה נכון תצא מהרשימה.</span></div><a class="btn" href="#/run/miss/all">לתקן טעויות</a></div>` : ""}
    <div class="modes">${card("cards", "כרטיסיות", `רואים מושג, נזכרים בהגדרה ובודקים. ${kn ? `ידעתם עד עכשיו ${kn} מושגים.` : ""}`, to, "להתחיל בכרטיסיות")}${card("mc", "שאלות אמריקאיות", "עשר שאלות בכל סבב, עם הסבר קצר.", uo, "להתחיל סבב")}${card("event", "אירוע כמו בבגרות", "ציינו, הציגו, צטטו והסבירו – שלב אחרי שלב.", uo, "לפתוח אירוע")}${card("open", "שאלה פתוחה", "כותבים תשובה מלאה ומשווים לתשובה לדוגמה.", uo, "לכתוב תשובה")}</div>`;
  $$("[data-m]").forEach(b => b.onclick = () => location.hash = `#/run/${b.dataset.m}/${$("select", b.parentElement).value}`);
}
const head = (t, i, n) => `<h1 style="font-size:30px">${esc(t)}</h1><p class="muted" style="margin:6px 0 0">${i + 1} מתוך ${n}</p><div class="pbar"><i style="width:${i / n * 100}%"></i></div>`;
const order = (opts, keep) => { const ix = opts.map((_, i) => i); if (keep) return ix; const l = ix.filter(i => opts[i] === ALL); return [...shuffle(ix.filter(i => opts[i] !== ALL)), ...l]; };

/* שאלה אחת לבחירה (או סימון כמה תשובות). done(ציון בין 0 ל-1) נקרא אחרי הבדיקה */
function ask(el, { opts, ans, multi, keep, ex }, done) {
  const A = [].concat(ans), ix = order(opts, keep);
  el.innerHTML = `<div class="opts">${ix.map(i => `<button class="opt${multi ? " multi" : ""}" data-i="${i}"${multi ? ' aria-pressed="false"' : ""}><span>${esc(opts[i])}</span></button>`).join("")}</div>${multi ? '<div class="row" style="margin-top:14px"><button class="btn" data-ok disabled>בדיקה</button></div>' : ""}<div aria-live="polite" class="res"></div>`;
  const B = $$(".opt", el), finish = pick => {
    B.forEach(b => { const i = +b.dataset.i; b.disabled = true; b.classList.toggle("good", A.includes(i)); b.classList.toggle("bad", pick.includes(i) && !A.includes(i)); });
    const right = pick.filter(i => A.includes(i)).length, ok = right === A.length && pick.length === A.length, v = multi ? Math.max(0, (right - (pick.length - right)) / A.length) : +ok;
    const t = ok ? "נכון." : multi ? `סימנתם ${right} מתוך ${A.length} המרכיבים הנכונים.` : "לא נכון. התשובה הנכונה מסומנת בירוק.";
    $(".res", el).innerHTML = `<div class="fb${ok ? "" : " no"}"><p><b>${t}</b></p>${ex ? `<p>${rich(ex)}</p>` : ""}</div>`; done(v);
  };
  B.forEach(b => b.onclick = () => { if (!multi) return finish([+b.dataset.i]); b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); $("[data-ok]", el).disabled = !B.some(x => x.getAttribute("aria-pressed") === "true"); });
  if (multi) $("[data-ok]", el).onclick = e => { e.target.parentElement.remove(); finish(B.filter(b => b.getAttribute("aria-pressed") === "true").map(b => +b.dataset.i)); };
}
const nextBtn = (el, label, fn) => { const d = document.createElement("div"); d.className = "row"; d.innerHTML = `<button class="btn">${label}</button>`; el.append(d); const b = $("button", d); b.onclick = () => { d.remove(); fn(); }; b.focus({ preventScroll: true }); b.scrollIntoView({ block: "nearest" }); };

const SN = { concept: "ציינו", parts: "הציגו", quote: "צטטו", link: "הסבירו" };
function runQueue(title, Q, again, onEnd) {
  let i = 0, got = 0, max = 0; const wrong = [];
  const mark = (it, v) => { if (v === 1) delete S.miss[it.id]; else { S.miss[it.id] = 1; wrong.push(it); } save(); };
  const step = () => {
    if (i >= Q.length) return end();
    const it = Q[i]; main.innerHTML = `<div class="run">${head(title, i, Q.length)}<div id="qq"></div></div>`; const el = $("#qq"), go = () => { i++; step(); window.scrollTo(0, 0); }, lab = i === Q.length - 1 ? "לתוצאה" : "לשאלה הבאה";
    if (it.type === "mc") {
      el.innerHTML = `${it.ask ? `<p class="muted">${esc(it.ask)}</p>` : ""}<p class="qt">${esc(it.text)}</p><div></div>`; max++;
      ask(el.lastElementChild, { opts: it.options, ans: it.correct, keep: it.keepOrder, ex: it.explain }, v => { got += v; mark(it, v); nextBtn(el, lab, go); });
    } else {
      el.innerHTML = `<h2 style="margin-bottom:10px">${esc(it.lead)}</h2><div class="pass">${esc(it.passage)}</div>`; let k = 0, sum = 0;
      const st = () => {
        const s = it.steps[k], box = document.createElement("div"); box.style.marginBottom = "18px"; box.innerHTML = `<p class="step">שלב ${k + 1} מתוך ${it.steps.length}: ${SN[s.k]}</p><p class="qt">${esc(s.q)}</p><div></div>`; el.append(box); max++;
        if (k) box.scrollIntoView({ block: "start" });
        ask(box.lastElementChild, { opts: s.o, ans: s.a, multi: s.k === "parts", keep: s.k === "quote", ex: s.ex }, v => { got += v; sum += v; k++; if (k < it.steps.length) nextBtn(box, "לשלב הבא", st); else { mark(it, sum === it.steps.length ? 1 : 0); nextBtn(box, lab, go); } });
      }; st();
    }
  };
  const end = () => {
    const pct = Math.round(got / max * 100); onEnd && onEnd(pct); const left = [...new Set(wrong)];
    main.innerHTML = `<div class="run end"><h1 style="font-size:30px">${esc(title)}</h1><p class="count" style="margin:26px 0">${pct}<small>הציון שלי מתוך 100</small></p><p class="lead" style="margin-inline:auto">${pct === 100 ? "הכול נכון." : left.length === 1 ? "שאלה אחת נשמרה ב״חזרה על טעויות״." : `${left.length} שאלות נשמרו ב״חזרה על טעויות״.`}</p><div class="row" style="justify-content:center;margin-top:24px">${left.length ? '<button class="btn" id="fix">לתקן את הטעויות עכשיו</button>' : ""}<button class="btn line" id="again">סבב נוסף</button><a class="btn line" href="#/practice">חזרה לתרגול</a></div></div>`;
    $("#again").onclick = again; if (left.length) $("#fix").onclick = () => runQueue("תיקון טעויות", left, again);
  }; step();
}
async function run(mode, u) {
  if (mode === "cards") return cards(u);
  main.innerHTML = '<p class="loading">טוען שאלות…</p>'; const h = location.hash;
  try { await need("questions.js?v=4"); } catch (e) { main.innerHTML = '<p class="loading">השאלות לא נטענו. בדקו את החיבור לרשת ורעננו את העמוד.</p>'; return; }
  if (location.hash !== h) return;
  const name = D.units[u] ? D.units[u].n : "כל הנושאים", pool = Q.filter(q => u === "all" || q.unit === u), again = () => run(mode, u);
  const none = '<div class="run"><h1>אין כאן שאלות</h1><p class="lead">אין טעויות שמחכות לתיקון.</p><p style="margin-top:20px"><a class="btn" href="#/practice">חזרה לתרגול</a></p></div>';
  if (mode === "mc") return runQueue(name, shuffle(pool.filter(q => q.type === "mc")).slice(0, 10), again);
  if (mode === "event") return runQueue(name, shuffle(pool.filter(q => q.type === "event")).slice(0, 1), again);
  if (mode === "miss") { const L = shuffle(Q.filter(q => S.miss[q.id])).slice(0, 10); return L.length ? runQueue("חזרה על טעויות", L, again) : main.innerHTML = none; }
  if (mode === "quiz" && D.units[u]) return runQueue("בוחן מסכם: " + name, [...pool.filter(q => q.kind === "quiz"), ...pool.filter(q => /#e\d/.test(q.id))], again, p => { S.best[u] = Math.max(S.best[u] || 0, p); save(); });
  if (mode === "open") return open(shuffle(pool.filter(q => q.type === "open"))[0], again, u);
  location.hash = "#/practice";
}
function open(it, again, u) {
  main.innerHTML = `<div class="run"><h1 style="font-size:30px">שאלה פתוחה: ${esc(D.units[it.unit].n)}</h1><div class="pass" style="margin-top:18px">${esc(it.passage)}</div><p class="qt">${esc(it.text)}</p><label for="ta" class="muted">התשובה שלי (לא נשמרת ולא נשלחת):</label><textarea id="ta"></textarea><div class="row" style="margin-top:14px"><button class="btn" id="sh">להשוות לתשובה לדוגמה</button></div><div id="md"></div></div>`;
  $("#sh").onclick = e => { e.target.remove(); $("#md").innerHTML = `<div class="card"><h2>תשובה לדוגמה</h2><dl class="model">${it.answer.map(([h, t]) => `<dt>${esc(h)}</dt><dd>${esc(t)}</dd>`).join("")}</dl></div>${it.bad ? `<div class="fb no"><p><b>טעות נפוצה.</b> ${esc(it.bad[0])}</p><p>${esc(it.bad[1])}</p></div>` : ""}<div class="row" style="margin-top:18px">${u === "all" ? '<button class="btn" id="an">שאלה אחרת</button>' : ""}<a class="btn line" href="#/practice">חזרה לתרגול</a></div>`; const a = $("#an"); if (a) a.onclick = () => { again(); window.scrollTo(0, 0); }; };
}
function cards(id) {
  const all = D.concepts.filter(c => !c.bg && (id === "all" || c.t === id)); let q = shuffle(all.filter(c => !S.known[c.id])); if (!q.length) q = shuffle(all);
  if (!q.length) return location.hash = "#/practice"; if (id === "all") q = q.slice(0, 15);
  const n = q.length; let ok = 0; const t = topic(id);
  const show = () => {
    if (!q.length) { main.innerHTML = `<div class="run end"><h1>סיימתם את הכרטיסיות</h1><p class="lead" style="margin-inline:auto">${n === 1 ? "מושג אחד" : n + " מושגים"} בסבב הזה.</p><div class="row" style="justify-content:center;margin-top:24px"><button class="btn" id="again">סבב נוסף</button><a class="btn line" href="${t ? "#/t/" + id : "#/practice"}">${t ? "חזרה לנושא" : "חזרה לתרגול"}</a></div></div>`; $("#again").onclick = () => cards(id); return; }
    const c = q[0]; main.innerHTML = `<div class="run">${head("כרטיסיות: " + (t ? t.n : "כל הנושאים"), ok, n)}<div class="flash"><h2>${esc(c.n)}</h2><div id="bk"></div></div><div class="row" id="bt" style="justify-content:center"><button class="btn" id="fl">להציג את ההגדרה</button></div></div>`; $("#fl").focus({ preventScroll: true });
    $("#fl").onclick = () => { $("#bk").innerHTML = defn(c); $("#bt").innerHTML = '<button class="btn" id="y">ידעתי</button><button class="btn line" id="n">עוד לא, להחזיר לערימה</button>'; $("#y").onclick = () => { S.known[c.id] = 1; save(); ok++; q.shift(); show(); }; $("#n").onclick = () => { delete S.known[c.id]; save(); q.push(q.shift()); show(); }; };
  }; show();
}

/* ---------- איך עונים ---------- */
function exam() {
  const tn = { "1–2": "2", "7–8": "8", "13–17": "13", "22–23": "22", "24–25": "24" };
  main.innerHTML = `<h1>איך עונים בבגרות</h1><p class="lead">מבנה שאלון 34271 (מתווה 70%) ומה צריך לכתוב בכל סוג שאלה.</p>
  <section class="sec"><h2>מבנה הבחינה</h2><div class="tw"><table><thead><tr><th>פרק</th><th>מה יש בו</th><th>על כמה עונים</th><th>נקודות</th></tr></thead><tbody>
  <tr><td>ראשון</td><td>אירוע כפול: קטע אחד, שני סעיפים</td><td>2 סעיפים, 9 נקודות לכל אחד</td><td class="n">18</td></tr><tr><td>שני</td><td>שאלות ידע</td><td>2 מתוך 5, 11 נקודות לכל אחת</td><td class="n">22</td></tr>
  <tr><td>שלישי</td><td>קטע שלא נלמד (אנסין)</td><td>2 מתוך 3, 16 נקודות לכל אחת</td><td class="n">32</td></tr><tr><td>רביעי</td><td>אירוע קצר ושאלת עמדה</td><td>אירוע אחד ועמדה אחת, 14 נקודות לכל אחד</td><td class="n">28</td></tr></tbody></table></div></section>
  <section class="sec"><h2>שאלת אירוע: ארבעה צעדים</h2><ol class="steps"><li><b>ציינו</b><span>כותבים רק את שם המושג. חפשו בשאלה איפה בקטע להסתכל: ״בדברי השר״, ״בדרישת התושבים״. <span class="muted">באירוע 30% מהנקודות.</span></span></li>
  <li><b>הציגו</b><span>ההגדרה המלאה, עם כל המרכיבים. כאן לא מזכירים את האירוע. <span class="muted">באירוע 30%. באנסין 40%, כי המושג כבר נתון.</span></span></li>
  <li><b>צטטו</b><span>מעתיקים מהקטע את המשפט שמראה את המושג, במירכאות. <span class="muted">באירוע 20%, באנסין 30%.</span></span></li>
  <li><b>הסבירו</b><span>מקשרים בין הציטוט לבין <strong>מרכיב מסוים</strong> בהגדרה. לא מספיק לחזור על הציטוט במילים אחרות. <span class="muted">באירוע 20%, באנסין 30%.</span></span></li></ol></section>
  <section class="sec"><h2>שאלת ידע: חמשת הממים</h2><p class="lead">מה? מדוע? מתי? מאיפה? מי?</p><p style="margin-top:12px;max-width:70ch">עוברים על השאלות האלה כדי לא לשכוח מרכיב. לא כל שאלה מתאימה לכל מושג. בעמודי המושגים מופיעה ליד כל נקודה השאלה שהיא עונה עליה. בכל תשובה כותבים לפחות שניים–שלושה משפטים.</p></section>
  <section class="sec"><h2>שאלת עמדה: שלושה חלקים</h2><ol class="steps"><li><b>א. טענה</b><span>משפט אחד: תומכים או מתנגדים, ובמה. <span class="muted">2 נקודות.</span></span></li><li><b>ב. בעד</b><span>נימוק לעמדה שלכם: מציינים מושג מהאזרחות, מציגים אותו ומקשרים לסוגיה. <span class="muted">6 נקודות. הקישור הוא חצי מהן.</span></span></li><li><b>ג. נגד</b><span>נימוק לעמדה המנוגדת, עם מושג אחר. לא בוחרים שני מושגים כמעט זהים, כמו שוויון ואפליה. <span class="muted">6 נקודות.</span></span></li></ol>
  <p style="margin-top:18px"><a class="btn" href="captain.html" target="_blank" rel="noopener">לצפות: קפטן עמדה מסביר את שאלת העמדה</a></p></section>
  <section class="sec"><h2>מה נשאל הכי הרבה</h2><p class="muted">שאלות אירוע, ידע ואנסין ב־22 בחינות 34281, חורף תשע״ו – קיץ תשפ״ו.</p><div class="tw"><table><thead><tr><th>מושג או קבוצת מושגים</th><th>פעמים</th><th>נושא</th></tr></thead><tbody>${D.top.map(([n, k, g]) => { const t = topic(tn[g] || g); return `<tr><td>${esc(n)}</td><td class="n">${k}</td><td>${t ? `<a href="#/t/${t.id}">${esc(t.n)}</a>` : "לא במיקוד תשפ״ז"}</td></tr>`; }).join("")}</tbody></table></div></section>
  <section class="sec"><h2>מסמכים של משרד החינוך</h2><ul class="files card"><li><a href="https://meyda.education.gov.il/files/Mazkirut_Pedagogit/ezrachut/mikudlemidataspazoldsevenew.pdf" target="_blank" rel="noopener">מיקוד הלמידה תשפ״ז</a></li><li><a href="https://meyda.education.gov.il/files/Pop/0files/citizenship/high-school/response-rules.pdf" target="_blank" rel="noopener">חוקי המענה לבחינה</a></li><li><a href="https://meyda.education.gov.il/files/Mazkirut_Pedagogit/ezrachut/mechvan819.pdf" target="_blank" rel="noopener">מחוון מושגי היסוד</a></li></ul></section>`;
}

/* ---------- ספרייה ומשחקים ---------- */
function library() {
  main.innerHTML = `<h1>מצגות, סרטונים וקבצים</h1><p class="lead">כל החומרים במקום אחד. אפשר למצוא אותם גם בתוך כל נושא.</p>
  <div class="jump" role="group" aria-label="בעמוד הזה"><button data-j="a1">מצגות לצפייה</button><button data-j="a2">סרטונים</button><button data-j="a3">שיעורים בסרטון</button><button data-j="a4">קבצים להורדה</button></div>
  <section class="sec" id="a1"><h2>מצגות לצפייה באתר</h2><div class="media">${[...D.nb].sort((a, b) => (a.t[0] ? +a.t[0] : 0) - (b.t[0] ? +b.t[0] : 0)).map(nbCard).join("")}</div></section>
  <section class="sec" id="a2"><h2>סרטוני סיכום</h2><div class="media">${D.vid.map(vCard).join("")}</div></section>
  <section class="sec" id="a3"><h2>שיעורים בסרטון</h2><div class="two">${Object.entries(D.units).map(([k, u]) => `<div class="card"><h3>${esc(u.n)}</h3>${lessons(k)}<a href="units/${k}.html">ליחידה המלאה עם שאלות וסיכום</a></div>`).join("")}</div></section>
  <section class="sec" id="a4"><h2>קבצים להורדה</h2><div class="two"><div class="card"><h3>להדפסה (PDF)</h3><ul class="files"><li><a href="docs/glossary.pdf" target="_blank" rel="noopener">מילון המושגים</a></li><li><a href="docs/stories-1.pdf" target="_blank" rel="noopener">סיפורים למושגים, חלק א: מדינה יהודית ודמוקרטית</a></li><li><a href="docs/stories-2.pdf" target="_blank" rel="noopener">סיפורים למושגים, חלק ב: מהי דמוקרטיה</a></li><li><a href="docs/stories-3.pdf" target="_blank" rel="noopener">סיפורים למושגים, חלק ג: המשטר בישראל</a></li></ul></div>
  <div class="card"><h3>מצגות PowerPoint</h3><ul class="files"><li><a href="decks/glossary.pptx" download="מילון מושגים - מצגת אינטראקטיבית.pptx">מילון המושגים כמצגת אינטראקטיבית</a></li>${D.topics.map(t => `<li><a href="decks/topic-${t.deck}.pptx" download="${esc(t.n)}.pptx">${t.num}. ${esc(t.n)}</a></li>`).join("")}</ul></div></div></section>`;
  $$("[data-j]").forEach(j => j.onclick = () => document.getElementById(j.dataset.j).scrollIntoView());
}
function games() {
  main.innerHTML = `<h1>משחקים</h1><p class="lead">חוזרים על החומר תוך כדי משחק. כל משחק נפתח בחלון חדש. הרפתקאות וחדר הבריחה נוחים יותר במחשב.</p><div class="modes">${GAMES.map(([u, n, d]) => `<div class="card"><h2>${n}</h2><p>${d}</p><a class="btn" href="${u}" target="_blank" rel="noopener">לשחק</a></div>`).join("")}</div>`;
}

/* ---------- הודעה לפני כל הורדה ---------- */
const dl = $("#dl");
document.addEventListener("click", e => {
  const a = e.target.closest('a[href^="decks/"],a[href^="docs/"]');
  if (!dl || !a || a.id === "dlok") return;
  e.preventDefault();
  const ok = $("#dlok"); ["href", "download", "target", "rel"].forEach(k => a.hasAttribute(k) ? ok.setAttribute(k, a.getAttribute(k)) : ok.removeAttribute(k));
  dl.showModal(); ok.focus();
});
if (dl) $("#dlok").onclick = () => setTimeout(() => dl.close(), 0);
if (dl) $("#dlno").onclick = () => dl.close();
dl?.addEventListener("click", e => { if (e.target === dl) dl.close(); });

/* ---------- ניווט ---------- */
function route() {
  if (dlg.open) dlg.close(); if (dl?.open) dl.close();
  const [p = "", a, b] = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/");
  const R = { "": home, t: () => topicPage(a, b), glossary, practice, run: () => run(a, b || "all"), quiz: () => run("quiz", a), exam, library, games };
  const cur = { t: "", run: "practice", quiz: "practice" }[p] ?? p;
  $("#nav").innerHTML = NAV.map(([k, n]) => `<a href="#/${k}"${k === cur ? ' aria-current="page"' : ""}>${n}</a>`).join("");
  $("#nav [aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  window.scrollTo(0, 0); (R[p] || home)();
  const h = $("h1", main); document.title = (p && h ? h.textContent + " – " : "") + "אזרחות לבגרות"; if (route.on) main.focus({ preventScroll: true }); route.on = true;
}
$(".skip").onclick = e => { e.preventDefault(); main.focus(); };
addEventListener("hashchange", route); route();
