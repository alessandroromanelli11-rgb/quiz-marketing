/* Quiz Marketing - app statica, vanilla JS. Dati: ../banco/packN.json, regole: config.json */
'use strict';

const BANK_URL = n => `../banco/pack${n}.json`;
const STORE_KEY = 'quizmkt-v1';
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

let CONFIG = null;      // config.json
let BANK = [];          // tutte le domande
let BY_ID = {};         // id -> domanda
let DB = null;          // progressi in localStorage
let S = null;           // sessione quiz corrente
let timerHandle = null;

const $app = document.getElementById('app');
const $title = document.getElementById('title');
const $extra = document.getElementById('topbar-extra');
const $home = document.getElementById('btn-home');

/* ---------- utilità ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;
const round2 = x => Math.round(x * 100) / 100;
const fmtNum = x => (Math.round(x * 100) / 100).toLocaleString('it-IT', { maximumFractionDigits: 2 });
const fmtTime = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60), r = s % 60; return `${m}:${String(r).padStart(2, '0')}`; };
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2200); }

/* ---------- storage ---------- */
function emptyDB() { return { version: 1, stats: {}, sims: [], settings: {} }; }
function loadDB() {
  try { const d = JSON.parse(localStorage.getItem(STORE_KEY)); if (d && d.stats && d.sims) return Object.assign(emptyDB(), d); } catch (e) { /* ignora */ }
  return emptyDB();
}
function saveDB() { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); }
function stat(id) { return DB.stats[id] || (DB.stats[id] = { c: 0, w: 0, s: 0, streak: 0, review: false, last: 0 }); }

/* Registra l'esito di una risposta: 'c' corretta, 'w' errata, 's' saltata */
function record(id, outcome) {
  const st = stat(id);
  st[outcome]++;
  st.last = Date.now();
  if (outcome === 'c') {
    st.streak++;
    if (st.review && st.streak >= rules().ripassoGiusteDiSeguito) st.review = false;
  } else {
    st.streak = 0;
    st.review = true;
  }
}

/* Regole effettive = config.json + override salvati nelle impostazioni */
function rules() {
  const o = DB.settings || {};
  return {
    numeroDomande: o.numeroDomande ?? CONFIG.numeroDomande,
    tempoMinuti: o.tempoMinuti ?? CONFIG.tempoMinuti,
    corretta: o.corretta ?? CONFIG.punteggio.corretta,
    errata: o.errata ?? CONFIG.punteggio.errata,
    bianca: o.bianca ?? CONFIG.punteggio.bianca,
    scalaVoto: o.scalaVoto ?? CONFIG.scalaVoto,
    votoMinimo: o.votoMinimo ?? CONFIG.votoMinimo,
    ripassoGiusteDiSeguito: o.ripassoGiusteDiSeguito ?? CONFIG.ripassoGiusteDiSeguito,
  };
}

/* Punteggio: punti = c*corretta + w*errata + b*bianca; voto = punti / (N*corretta) * scala, limitato a [0, scala] */
function score(nCorrect, nWrong, nBlank, r = rules()) {
  const n = nCorrect + nWrong + nBlank;
  const points = nCorrect * r.corretta + nWrong * r.errata + nBlank * r.bianca;
  const max = n * r.corretta;
  const grade = max > 0 ? Math.min(r.scalaVoto, Math.max(0, points / max * r.scalaVoto)) : 0;
  return { points: round2(points), max, grade: round2(grade), pass: grade >= r.votoMinimo };
}

const packTitle = n => (CONFIG.pacchetti.find(p => p.n === n) || {}).titolo || `Pack ${n}`;
const reviewIds = () => BANK.filter(q => DB.stats[q.id] && DB.stats[q.id].review).map(q => q.id);

/* ---------- navigazione ---------- */
function setTop(title, showHome) { $title.textContent = title; $home.hidden = !showHome; $extra.textContent = ''; $extra.className = ''; }
function stopTimer() { clearInterval(timerHandle); timerHandle = null; }
function goHome() {
  if (S && !S.done && S.answered > 0 && !confirm('Uscire dalla prova in corso? Le risposte date finora in allenamento restano salvate; una simulazione non consegnata viene persa.')) return;
  stopTimer(); S = null; renderHome();
}
$home.addEventListener('click', goHome);

function view(html) { $app.innerHTML = html; window.scrollTo(0, 0); }

/* ---------- HOME ---------- */
function renderHome() {
  setTop('Quiz Marketing', false);
  const r = rules();
  const nRev = reviewIds().length;
  const seen = BANK.filter(q => DB.stats[q.id]).length;
  const last = DB.sims[DB.sims.length - 1];
  view(`
    <section class="study-hero" aria-labelledby="study-title">
      <div>
        <p class="course-label">MUDESP · UIC Barcelona</p>
        <h2 id="study-title">Marketing<span>.</span></h2>
        <p class="study-caption">${seen} di ${BANK.length} domande già viste</p>
        ${last ? `<p class="study-last">Ultima simulazione <strong>${fmtNum(last.grade)}/${r.scalaVoto}</strong></p>` : ''}
      </div>
      <div class="study-ring" style="--completion: ${pct(seen, BANK.length)}%" aria-hidden="true">
        <span>${pct(seen, BANK.length)}<small>%</small></span>
      </div>
    </section>
    <div class="menu">
      <button class="menu-btn" data-go="sim-setup"><span class="ico">⏱️</span><span><b>Simulazione d'esame</b>
        <span class="sub">${r.numeroDomande} domande · ${r.tempoMinuti} min · errata ${fmtNum(r.errata)}</span></span></button>
      <button class="menu-btn" data-go="train-setup"><span class="ico">🎯</span><span><b>Allenamento</b>
        <span class="sub">Scegli i pacchetti · correzione subito</span></span></button>
      <button class="menu-btn" data-go="review"><span class="ico">🔁</span><span><b>Ripasso errori</b>
        <span class="sub">${nRev ? 'Sbagliate e saltate, finché non le azzecchi' : 'Nessun errore da ripassare'}</span></span>
        ${nRev ? `<span class="badge">${nRev}</span>` : ''}</button>
      <button class="menu-btn" data-go="stats"><span class="ico">📊</span><span><b>Statistiche</b>
        <span class="sub">Per pacchetto, per argomento, andamento</span></span></button>
      <button class="menu-btn" data-go="settings"><span class="ico">⚙️</span><span><b>Impostazioni e progressi</b>
        <span class="sub">Regole d'esame · Esporta / Importa</span></span></button>
    </div>`);
  $app.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    const g = b.dataset.go;
    if (g === 'sim-setup') renderSimSetup();
    else if (g === 'train-setup') renderTrainSetup();
    else if (g === 'review') startReview();
    else if (g === 'stats') renderStats();
    else renderSettings();
  }));
}

/* ---------- ALLENAMENTO: setup ---------- */
function renderTrainSetup() {
  setTop('Allenamento', true);
  const saved = DB.settings.trainPacks || [1, 2, 3, 4, 5];
  const packs = CONFIG.pacchetti.map(p => p.n);
  view(`
    <div class="card">
      <h2>Pacchetti</h2>
      <div class="chips" id="packs">
        ${packs.map(n => `<button class="chip" data-p="${n}" aria-pressed="${saved.includes(n)}">${n}. ${esc(packTitle(n))}</button>`).join('')}
      </div>
      <div class="row" style="margin-top:10px">
        <button class="btn" id="all">Tutti</button><button class="btn" id="none">Nessuno</button>
      </div>
    </div>
    <div class="card">
      <label class="field"><span>Argomento</span><select id="topic"></select></label>
      <label class="field"><span>Quante domande</span>
        <select id="count"><option value="10">10</option><option value="20" selected>20</option><option value="40">40</option><option value="0">Tutte</option></select></label>
      <label class="field"><span>Quali</span>
        <select id="which">
          <option value="all">Tutte, in ordine casuale</option>
          <option value="new">Prima quelle mai viste</option>
          <option value="weak">Prima quelle che sbaglio di più</option>
          <option value="order">In ordine di slide</option>
        </select></label>
      <div class="muted small" id="avail"></div>
    </div>
    <div class="actionbar"><div class="inner"><button class="btn primary" id="go">Inizia</button></div></div>`);
  const chips = [...$app.querySelectorAll('#packs .chip')];
  const sel = () => chips.filter(c => c.getAttribute('aria-pressed') === 'true').map(c => +c.dataset.p);
  const $topic = document.getElementById('topic');
  const pool = () => {
    const ps = sel(), t = $topic.value;
    return BANK.filter(q => ps.includes(q.pack) && (!t || q.topic === t));
  };
  const refreshTopics = () => {
    const ps = sel(), cur = $topic.value;
    const topics = [...new Set(BANK.filter(q => ps.includes(q.pack)).map(q => q.topic))].sort();
    $topic.innerHTML = `<option value="">Tutti gli argomenti</option>` + topics.map(t => `<option ${t === cur ? 'selected' : ''}>${esc(t)}</option>`).join('');
    refresh();
  };
  const refresh = () => { document.getElementById('avail').textContent = `${pool().length} domande disponibili`; document.getElementById('go').disabled = !pool().length; };
  chips.forEach(c => c.addEventListener('click', () => { c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true'); refreshTopics(); }));
  document.getElementById('all').onclick = () => { chips.forEach(c => c.setAttribute('aria-pressed', 'true')); refreshTopics(); };
  document.getElementById('none').onclick = () => { chips.forEach(c => c.setAttribute('aria-pressed', 'false')); refreshTopics(); };
  $topic.onchange = refresh;
  refreshTopics();
  document.getElementById('go').onclick = () => {
    DB.settings.trainPacks = sel(); saveDB();
    let qs = pool();
    const which = document.getElementById('which').value;
    const count = +document.getElementById('count').value || qs.length;
    if (which === 'order') qs.sort((a, b) => a.pack - b.pack || a.slide - b.slide);
    else if (which === 'new') qs = [...shuffle(qs.filter(q => !DB.stats[q.id])), ...shuffle(qs.filter(q => DB.stats[q.id]))];
    else if (which === 'weak') {
      const w = q => { const s = DB.stats[q.id]; return s ? (s.w + s.s) / (s.c + s.w + s.s) + (s.review ? 1 : 0) : 0.5; };
      qs = shuffle(qs).sort((a, b) => w(b) - w(a));
    } else qs = shuffle(qs);
    startPractice('train', qs.slice(0, count), 'Allenamento');
  };
}

/* ---------- RIPASSO ERRORI ---------- */
function startReview() {
  const ids = reviewIds();
  if (!ids.length) { toast('Nessun errore da ripassare. Ottimo!'); return; }
  // priorità: più errori/saltate e meno recenti prima
  const prio = id => { const s = DB.stats[id]; return (s.w + s.s) * 2 - s.streak - s.last / 1e13; };
  const qs = shuffle(ids).sort((a, b) => prio(b) - prio(a)).slice(0, 20).map(id => BY_ID[id]);
  startPractice('review', qs, 'Ripasso errori');
}

/* ---------- Sessione con correzione immediata (allenamento e ripasso) ---------- */
function startPractice(mode, qs, title) {
  stopTimer();
  S = { mode, title, queue: qs.slice(), i: 0, done: false, answered: 0, res: { c: 0, w: 0, s: 0 }, log: [], locked: false, order: null };
  renderPractice();
}

function slideReference(q) {
  const pages = q.source_pages?.length ? q.source_pages : [q.slide];
  const ranges = [];
  let start = pages[0], end = start;
  for (const page of pages.slice(1)) {
    if (page === end + 1) { end = page; continue; }
    ranges.push(start === end ? start : start + '-' + end);
    start = end = page;
  }
  ranges.push(start === end ? start : start + '-' + end);
  return `Pack ${q.pack}, ${pages.length === 1 ? 'slide' : 'slides'} ${ranges.join(', ')}`;
}

function renderPractice() {
  const q = S.queue[S.i];
  const level = { easy: 1, medium: 2, hard: 3 }[q.difficulty] ?? q.difficulty;
  setTop(S.title, true);
  $extra.textContent = `${S.i + 1}/${S.queue.length}`;
  S.order = shuffle(q.options.map((_, k) => k));   // ordine delle opzioni mescolato a ogni presentazione
  S.locked = false;
  view(`
    <div class="progress"><div style="width:${pct(S.i, S.queue.length)}%"></div></div>
    <div class="card">
      <div class="qmeta"><span>Pack ${q.pack} · ${esc(q.topic)}</span><span>${'●'.repeat(level)}${'○'.repeat(3 - level)}</span></div>
      <p class="qtext">${esc(q.question)}</p>
      <div class="options">${S.order.map((k, pos) => `<button class="opt" data-k="${k}"><span class="let">${LETTERS[pos]}</span><span>${esc(q.options[k])}</span></button>`).join('')}</div>
      <div id="fb"></div>
    </div>
    <p class="muted small kbd-hint">Tastiera: 1-4 o A-D per rispondere · S per saltare · Invio per andare avanti</p>
    <div class="actionbar"><div class="inner">
      <button class="btn" id="skip">Salta</button>
      <button class="btn primary" id="next" disabled>Avanti</button>
    </div></div>`);
  $app.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => answerPractice(+b.dataset.k)));
  document.getElementById('skip').onclick = () => answerPractice(null);
  document.getElementById('next').onclick = nextPractice;
}

function answerPractice(k) {
  if (S.locked) return;
  S.locked = true;
  const q = S.queue[S.i];
  const outcome = k === null ? 's' : (k === q.correct ? 'c' : 'w');
  record(q.id, outcome); saveDB();
  S.res[outcome]++; S.answered++;
  S.log.push({ id: q.id, k, outcome });
  $app.querySelectorAll('.opt').forEach(b => {
    const bk = +b.dataset.k; b.disabled = true;
    if (bk === q.correct) b.classList.add('ok');
    else if (bk === k) b.classList.add('ko');
  });
  const pos = S.order.indexOf(q.correct);
  const head = outcome === 'c' ? '✅ Corretta!' : outcome === 'w' ? `❌ Sbagliata: la risposta giusta è la ${LETTERS[pos]}` : `⏭️ Saltata: la risposta giusta è la ${LETTERS[pos]}`;
  document.getElementById('fb').innerHTML = `
    <div class="feedback ${outcome === 'c' ? 'ok' : outcome === 'w' ? 'ko' : 'skip'}">
      <b>${head}</b>${esc(q.explanation)}
      <span class="source">📍 ${esc(slideReference(q))}</span>
    </div>`;
  // nel ripasso, le domande sbagliate tornano qualche posizione più avanti
  if (S.mode === 'review' && outcome !== 'c') {
    const at = Math.min(S.queue.length, S.i + 4);
    S.queue.splice(at, 0, q);
  }
  const nb = document.getElementById('next'); nb.disabled = false;
  nb.textContent = S.i + 1 >= S.queue.length ? 'Vedi risultato' : 'Avanti';
  document.getElementById('skip').disabled = true;
  document.getElementById('fb').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function nextPractice() {
  if (!S.locked) return;
  if (S.i + 1 >= S.queue.length) return renderPracticeEnd();
  S.i++; renderPractice();
}

function renderPracticeEnd() {
  S.done = true;
  const { c, w, s } = S.res, n = c + w + s;
  const sc = score(c, w, s);
  setTop(S.title + ' · fine', true);
  const wrongIds = [...new Set(S.log.filter(l => l.outcome !== 'c').map(l => l.id))];
  view(`
    <div class="card">
      <h2>Risultato</h2>
      <div class="kpis">
        <div class="kpi ok"><b>${c}</b>giuste</div><div class="kpi ko"><b>${w}</b>sbagliate</div><div class="kpi skip"><b>${s}</b>saltate</div>
      </div>
      <p class="muted small">Con le regole d'esame varrebbe <b>${fmtNum(sc.grade)}</b>/${rules().scalaVoto} (${fmtNum(sc.points)} punti su ${n}).</p>
      ${S.mode === 'review' ? `<p class="small">Ancora da ripassare: <b>${reviewIds().length}</b></p>` : ''}
    </div>
    ${wrongIds.length ? `<div class="card"><h2>Da rivedere</h2>${wrongIds.map(id => reviewItemHTML(BY_ID[id], null)).join('')}</div>` : ''}
    <div class="actionbar"><div class="inner">
      <button class="btn" id="home">Home</button>
      <button class="btn primary" id="again">${S.mode === 'review' ? 'Continua ripasso' : 'Altro giro'}</button>
    </div></div>`);
  document.getElementById('home').onclick = () => { S = null; renderHome(); };
  document.getElementById('again').onclick = () => S.mode === 'review' ? startReview() : renderTrainSetup();
}

/* ---------- SIMULAZIONE ---------- */
function renderSimSetup() {
  setTop("Simulazione d'esame", true);
  const r = rules();
  view(`
    <div class="card">
      <h2>Regole</h2>
      <table class="tbl">
        <tr><td>Domande</td><td class="num">${r.numeroDomande} (da tutti i 5 pacchetti)</td></tr>
        <tr><td>Tempo</td><td class="num">${r.tempoMinuti} minuti</td></tr>
        <tr><td>Risposta corretta</td><td class="num">+${fmtNum(r.corretta)}</td></tr>
        <tr><td>Risposta errata</td><td class="num">${fmtNum(r.errata)}</td></tr>
        <tr><td>Lasciata in bianco</td><td class="num">${fmtNum(r.bianca)}</td></tr>
        <tr><td>Voto</td><td class="num">su ${r.scalaVoto}, minimo ${fmtNum(r.votoMinimo)}</td></tr>
      </table>
      <p class="muted small">Nessuna correzione durante la prova. Puoi saltare, tornare indietro e cambiare risposta fino alla consegna.
      Allo scadere del tempo la prova viene consegnata da sola.</p>
    </div>
    <div class="actionbar"><div class="inner"><button class="btn primary" id="go">Inizia simulazione</button></div></div>`);
  document.getElementById('go').onclick = startSim;
}

function pickSimQuestions(n) {
  const packs = CONFIG.pacchetti.map(p => p.n);
  if (CONFIG.distribuzione !== 'bilanciata') return shuffle(BANK).slice(0, n);
  const byPack = Object.fromEntries(packs.map(p => [p, shuffle(BANK.filter(q => q.pack === p))]));
  const base = Math.floor(n / packs.length);
  let out = [];
  packs.forEach(p => out.push(...byPack[p].splice(0, base)));
  const rest = shuffle(packs.flatMap(p => byPack[p]));
  out.push(...rest.slice(0, n - out.length));
  return shuffle(out);
}

function startSim() {
  const r = rules();
  const qs = pickSimQuestions(Math.min(r.numeroDomande, BANK.length));
  S = {
    mode: 'sim', title: 'Simulazione', qs, i: 0, done: false, answered: 0,
    ans: qs.map(() => null), orders: qs.map(q => shuffle(q.options.map((_, k) => k))),
    start: Date.now(), deadline: Date.now() + r.tempoMinuti * 60000, rules: r,
  };
  stopTimer();
  timerHandle = setInterval(tickSim, 1000);
  renderSim();
}

function tickSim() {
  if (!S || S.mode !== 'sim' || S.done) return stopTimer();
  const left = (S.deadline - Date.now()) / 1000;
  $extra.textContent = '⏱ ' + fmtTime(left);
  $extra.className = left < 300 ? 'warn' : '';
  if (left <= 0) { toast('Tempo scaduto: prova consegnata'); finishSim(); }
}

function renderSim() {
  const q = S.qs[S.i], order = S.orders[S.i], a = S.ans[S.i];
  setTop(`Simulazione ${S.i + 1}/${S.qs.length}`, true);
  tickSim();
  const nAns = S.ans.filter(x => x !== null).length;
  view(`
    <div class="progress"><div style="width:${pct(nAns, S.qs.length)}%"></div></div>
    <div class="card">
      <div class="qmeta"><span>Domanda ${S.i + 1} di ${S.qs.length}</span><span>${nAns} risposte date</span></div>
      <p class="qtext">${esc(q.question)}</p>
      <div class="options">${order.map((k, pos) => `<button class="opt ${a === k ? 'sel' : ''}" data-k="${k}"><span class="let">${LETTERS[pos]}</span><span>${esc(q.options[k])}</span></button>`).join('')}</div>
    </div>
    <div class="card">
      <details class="nav" ${S.navOpen ? 'open' : ''}><summary>Vai alla domanda… (blu = risposta data)</summary>
        <div class="navgrid">${S.qs.map((_, j) => `<button data-j="${j}" class="${S.ans[j] !== null ? 'ans' : ''} ${j === S.i ? 'cur' : ''}">${j + 1}</button>`).join('')}</div>
      </details>
      <button class="btn block" id="submit" style="margin-top:10px">Consegna</button>
    </div>
    <p class="muted small kbd-hint">Tastiera: 1-4 o A-D risposta · S salta / togli risposta · ← → per spostarti</p>
    <div class="actionbar"><div class="inner">
      <button class="btn" id="prev" ${S.i === 0 ? 'disabled' : ''}>‹</button>
      <button class="btn" id="skip">${a === null ? 'Salta' : 'Togli risposta'}</button>
      <button class="btn primary" id="next">${S.i + 1 >= S.qs.length ? 'Fine' : 'Avanti ›'}</button>
    </div></div>`);
  $app.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => simAnswer(+b.dataset.k)));
  $app.querySelectorAll('.navgrid button').forEach(b => b.addEventListener('click', () => { S.i = +b.dataset.j; renderSim(); }));
  $app.querySelector('details.nav').addEventListener('toggle', e => { S.navOpen = e.target.open; });
  document.getElementById('prev').onclick = () => simMove(-1);
  document.getElementById('next').onclick = () => S.i + 1 >= S.qs.length ? confirmSubmit() : simMove(1);
  document.getElementById('skip').onclick = () => { if (S.ans[S.i] !== null) { S.ans[S.i] = null; renderSim(); } else simMove(1); };
  document.getElementById('submit').onclick = confirmSubmit;
}

function simAnswer(k) {
  S.ans[S.i] = S.ans[S.i] === k ? null : k;   // un secondo tocco sulla stessa opzione la deseleziona
  S.answered = S.ans.filter(x => x !== null).length;
  if (S.ans[S.i] !== null && S.i + 1 < S.qs.length) { renderSim(); setTimeout(() => { if (S && S.mode === 'sim' && !S.done) simMove(1); }, 250); }
  else renderSim();
}
function simMove(d) { const j = S.i + d; if (j >= 0 && j < S.qs.length) { S.i = j; renderSim(); } }
function confirmSubmit() {
  const blank = S.ans.filter(x => x === null).length;
  if (confirm(blank ? `Hai ${blank} domande senza risposta (valgono ${fmtNum(S.rules.bianca)}). Consegnare?` : 'Consegnare la prova?')) finishSim();
}

function finishSim() {
  if (!S || S.done) return;
  stopTimer();
  S.done = true;
  let c = 0, w = 0, b = 0;
  S.qs.forEach((q, j) => {
    const a = S.ans[j];
    const o = a === null ? 's' : (a === q.correct ? 'c' : 'w');
    if (o === 'c') c++; else if (o === 'w') w++; else b++;
    record(q.id, o);
  });
  const sc = score(c, w, b, S.rules);
  const dur = Math.round((Math.min(Date.now(), S.deadline) - S.start) / 1000);
  DB.sims.push({ date: Date.now(), n: S.qs.length, c, w, b, points: sc.points, grade: sc.grade, pass: sc.pass, dur,
    errata: S.rules.errata, perPack: perPackResult() });
  saveDB();
  S.result = { c, w, b, sc, dur };
  S.filter = 'errors';
  renderSimResult();
}
function perPackResult() {
  const out = {};
  S.qs.forEach((q, j) => { const o = out[q.pack] || (out[q.pack] = { n: 0, c: 0 }); o.n++; if (S.ans[j] === q.correct) o.c++; });
  return out;
}

function reviewItemHTML(q, a, num) {
  const yours = a === null || a === undefined ? null : a;
  return `<div class="review-item">
    <div class="qmeta"><span>${num ? `#${num} · ` : ''}${esc(slideReference(q))} · ${esc(q.topic)}</span></div>
    <div><b>${esc(q.question)}</b></div>
    ${num ? (yours === null ? `<div class="ans" style="color:var(--skip)">⏭️ Lasciata in bianco</div>` :
      yours === q.correct ? `<div class="ans ok">✅ ${esc(q.options[yours])}</div>` :
      `<div class="ans ko">❌ Tua: ${esc(q.options[yours])}</div>`) : ''}
    ${yours !== q.correct ? `<div class="ans ok">✔ Giusta: ${esc(q.options[q.correct])}</div>` : ''}
    <div class="muted small">${esc(q.explanation)}</div>
  </div>`;
}

function renderSimResult() {
  const { c, w, b, sc, dur } = S.result, r = S.rules;
  setTop('Risultato simulazione', true);
  const items = S.qs.map((q, j) => ({ q, a: S.ans[j], j }))
    .filter(x => S.filter === 'all' || (S.filter === 'errors' && x.a !== x.q.correct) || (S.filter === 'wrong' && x.a !== null && x.a !== x.q.correct));
  view(`
    <div class="card" style="text-align:center">
      <div class="muted">Voto</div>
      <div class="grade ${sc.pass ? 'pass' : 'fail'}">${fmtNum(sc.grade)}<span class="muted" style="font-size:1.2rem">/${r.scalaVoto}</span></div>
      <div><b>${sc.pass ? 'Superato ✅' : 'Non superato ❌'}</b> <span class="muted small">(minimo ${fmtNum(r.votoMinimo)})</span></div>
      <div class="kpis">
        <div class="kpi ok"><b>${c}</b>giuste</div><div class="kpi ko"><b>${w}</b>sbagliate</div><div class="kpi skip"><b>${b}</b>in bianco</div>
      </div>
      <p class="muted small" style="margin-bottom:0">Punti: ${c}×${fmtNum(r.corretta)} + ${w}×(${fmtNum(r.errata)}) + ${b}×${fmtNum(r.bianca)} = <b>${fmtNum(sc.points)}</b> su ${sc.max}
      → ${fmtNum(sc.points)}/${sc.max}×${r.scalaVoto} = <b>${fmtNum(sc.grade)}</b> · tempo ${fmtTime(dur)}</p>
    </div>
    <div class="card">
      <h2>Rivedi</h2>
      <div class="chips" id="flt">
        <button class="chip" data-f="errors" aria-pressed="${S.filter === 'errors'}">Errori + bianche</button>
        <button class="chip" data-f="wrong" aria-pressed="${S.filter === 'wrong'}">Solo errori</button>
        <button class="chip" data-f="all" aria-pressed="${S.filter === 'all'}">Tutte</button>
      </div>
      <div style="margin-top:8px">${items.length ? items.map(x => reviewItemHTML(x.q, x.a, x.j + 1)).join('') : '<p class="muted">Niente da mostrare 🎉</p>'}</div>
    </div>
    <div class="actionbar"><div class="inner">
      <button class="btn" id="home">Home</button>
      <button class="btn primary" id="again">Nuova simulazione</button>
    </div></div>`);
  $app.querySelectorAll('#flt .chip').forEach(ch => ch.onclick = () => { S.filter = ch.dataset.f; const y = window.scrollY; renderSimResult(); window.scrollTo(0, y); });
  document.getElementById('home').onclick = () => { S = null; renderHome(); };
  document.getElementById('again').onclick = renderSimSetup;
}

/* ---------- STATISTICHE ---------- */
function barHTML(label, num, den, extra = '') {
  const p = pct(num, den);
  const cls = !den ? '' : p < 50 ? 'low' : p < 75 ? 'mid' : 'high';
  return `<div class="bar"><div class="lbl"><span>${label}</span><span>${den ? p + '%' : '–'} <span class="muted">${extra}</span></span></div>
    <div class="track"><div class="fill ${cls}" style="width:${p}%"></div></div></div>`;
}
function renderStats() {
  setTop('Statistiche', true);
  const agg = keyFn => {
    const m = {};
    BANK.forEach(q => {
      const k = keyFn(q), a = m[k] || (m[k] = { tot: 0, seen: 0, c: 0, n: 0, pack: q.pack });
      a.tot++;
      const s = DB.stats[q.id];
      if (s) { a.seen++; a.c += s.c; a.n += s.c + s.w + s.s; }
    });
    return m;
  };
  const packs = agg(q => q.pack);
  const topics = Object.entries(agg(q => `${q.pack}|${q.topic}`)).filter(([, a]) => a.n > 0)
    .sort((x, y) => x[1].c / x[1].n - y[1].c / y[1].n);
  const all = Object.values(DB.stats).reduce((t, s) => { t.c += s.c; t.n += s.c + s.w + s.s; return t; }, { c: 0, n: 0 });
  const sims = DB.sims;
  view(`
    <div class="card">
      <h2>Per pacchetto</h2>
      <p class="muted small">Percentuale di risposte giuste su tutte le risposte date · domande viste / totali</p>
      ${CONFIG.pacchetti.map(p => { const a = packs[p.n] || { c: 0, n: 0, seen: 0, tot: 0 }; return barHTML(`${p.n}. ${esc(p.titolo)}`, a.c, a.n, `${a.seen}/${a.tot}`); }).join('')}
      ${barHTML('<b>Totale</b>', all.c, all.n, `${all.n} risposte`)}
    </div>
    <div class="card">
      <h2>Andamento simulazioni</h2>
      ${sims.length ? simChart(sims) + `
      <table class="tbl" style="margin-top:8px"><tr><th>Data</th><th class="num">Voto</th><th class="num">G/S/B</th></tr>
      ${sims.slice().reverse().slice(0, 15).map(s => `<tr><td>${new Date(s.date).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })} ${new Date(s.date).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</td>
        <td class="num" style="color:${s.pass ? 'var(--ok)' : 'var(--ko)'}"><b>${fmtNum(s.grade)}</b></td><td class="num">${s.c}/${s.w}/${s.b}</td></tr>`).join('')}</table>`
      : '<p class="muted">Ancora nessuna simulazione.</p>'}
    </div>
    <div class="card">
      <h2>Per argomento <span class="muted small">(dal più debole)</span></h2>
      ${topics.length ? `<table class="tbl"><tr><th>Argomento</th><th class="num">Giuste</th><th class="num">Risp.</th></tr>
        ${topics.map(([k, a]) => { const [p, t] = k.split('|'); const v = pct(a.c, a.n);
          return `<tr><td><span class="muted">P${p}</span> ${esc(t)}</td><td class="num" style="color:${v < 50 ? 'var(--ko)' : v < 75 ? 'var(--skip)' : 'var(--ok)'}">${v}%</td><td class="num">${a.n}</td></tr>`; }).join('')}
      </table>` : '<p class="muted">Rispondi a qualche domanda per vedere i tuoi punti deboli.</p>'}
    </div>`);
}
function simChart(sims) {
  const r = rules(), W = 320, H = 140, P = 24;
  const data = sims.slice(-20);
  const x = i => data.length === 1 ? W / 2 : P + i * (W - 2 * P) / (data.length - 1);
  const y = g => H - P - g / r.scalaVoto * (H - 2 * P);
  const pts = data.map((s, i) => `${x(i).toFixed(1)},${y(s.grade).toFixed(1)}`).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Voti delle ultime simulazioni">
    <line x1="${P}" x2="${W - P}" y1="${y(r.votoMinimo)}" y2="${y(r.votoMinimo)}" stroke="var(--ko)" stroke-dasharray="4 4"/>
    <text x="${W - P}" y="${y(r.votoMinimo) - 4}" text-anchor="end">min ${fmtNum(r.votoMinimo)}</text>
    <line x1="${P}" x2="${W - P}" y1="${y(r.scalaVoto)}" y2="${y(r.scalaVoto)}" stroke="var(--line)"/>
    <line x1="${P}" x2="${W - P}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line)"/>
    <text x="2" y="${y(r.scalaVoto) + 4}">${r.scalaVoto}</text><text x="2" y="${y(0) + 4}">0</text>
    <polyline points="${pts}" fill="none" stroke="var(--primary)" stroke-width="2.5"/>
    ${data.map((s, i) => `<circle cx="${x(i)}" cy="${y(s.grade)}" r="4" fill="${s.pass ? 'var(--ok)' : 'var(--ko)'}"/>`).join('')}
  </svg>`;
}

/* ---------- IMPOSTAZIONI / ESPORTA / IMPORTA ---------- */
function renderSettings() {
  setTop('Impostazioni', true);
  const r = rules();
  const f = (key, label, step) => `<label class="field"><span>${label}</span><input type="number" step="${step}" id="set-${key}" value="${r[key]}"></label>`;
  view(`
    <div class="card">
      <h2>Regole d'esame</h2>
      <p class="muted small">Valori di partenza da <code>config.json</code>. Le modifiche valgono solo su questo dispositivo (e passano con Esporta/Importa).</p>
      ${f('numeroDomande', 'Numero di domande in simulazione', 1)}
      ${f('tempoMinuti', 'Tempo (minuti)', 1)}
      ${f('corretta', 'Punti per risposta corretta', 0.01)}
      ${f('errata', 'Punti per risposta errata (negativo)', 0.01)}
      ${f('bianca', 'Punti per risposta in bianco', 0.01)}
      ${f('scalaVoto', 'Scala del voto', 1)}
      ${f('votoMinimo', 'Voto minimo per passare', 0.1)}
      ${f('ripassoGiusteDiSeguito', 'Ripasso: risposte giuste di fila per togliere una domanda', 1)}
      <div class="row"><button class="btn primary" id="save">Salva</button><button class="btn" id="reset-rules">Ripristina config.json</button></div>
    </div>
    <div class="card">
      <h2>Progressi</h2>
      <p class="muted small">${Object.keys(DB.stats).length} domande con storico · ${DB.sims.length} simulazioni. Per passare da PC a telefono: Esporta qui, mandati il file e Importa sull'altro dispositivo.</p>
      <div class="row">
        <button class="btn" id="export">⬇️ Esporta progressi</button>
        <button class="btn" id="import">⬆️ Importa progressi</button>
      </div>
      <input type="file" id="file" accept="application/json,.json" hidden>
      <div class="row" style="margin-top:10px"><button class="btn danger" id="wipe">Cancella tutti i progressi</button></div>
    </div>
    <div class="card muted small">Banco: ${BANK.length} domande (${CONFIG.pacchetti.map(p => `P${p.n}: ${BANK.filter(q => q.pack === p.n).length}`).join(' · ')}). Funziona offline dopo la prima apertura.</div>`);
  document.getElementById('save').onclick = () => {
    const keys = ['numeroDomande', 'tempoMinuti', 'corretta', 'errata', 'bianca', 'scalaVoto', 'votoMinimo', 'ripassoGiusteDiSeguito'];
    const vals = {};
    for (const k of keys) {
      const v = parseFloat(document.getElementById('set-' + k).value);
      if (!isFinite(v)) return toast('Valore non valido: ' + k);
      vals[k] = v;
    }
    if (vals.numeroDomande < 1 || vals.tempoMinuti < 1 || vals.scalaVoto <= 0 || vals.corretta <= 0) return toast('Controlla i valori: devono essere positivi');
    vals.numeroDomande = Math.min(Math.round(vals.numeroDomande), BANK.length);
    Object.assign(DB.settings, vals); saveDB(); toast('Impostazioni salvate'); renderSettings();
  };
  document.getElementById('reset-rules').onclick = () => {
    ['numeroDomande', 'tempoMinuti', 'corretta', 'errata', 'bianca', 'scalaVoto', 'votoMinimo', 'ripassoGiusteDiSeguito'].forEach(k => delete DB.settings[k]);
    saveDB(); toast('Regole ripristinate'); renderSettings();
  };
  document.getElementById('export').onclick = exportProgress;
  document.getElementById('import').onclick = () => document.getElementById('file').click();
  document.getElementById('file').onchange = e => { const fl = e.target.files[0]; if (fl) importProgress(fl); e.target.value = ''; };
  document.getElementById('wipe').onclick = () => {
    if (confirm('Cancellare davvero tutti i progressi e le simulazioni? Non si può annullare (esporta prima se vuoi un backup).')) {
      DB = emptyDB(); saveDB(); toast('Progressi cancellati'); renderSettings();
    }
  };
}

function exportProgress() {
  const data = JSON.stringify({ app: 'quiz-marketing', exported: new Date().toISOString(), ...DB }, null, 1);
  const blob = new Blob([data], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `quiz-marketing-progressi-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('File esportato');
}

/* Unisce i progressi importati con quelli locali: per ogni domanda tiene la storia più recente, simulazioni unite senza doppioni */
function mergeDB(local, inc) {
  const out = emptyDB();
  out.settings = Object.assign({}, local.settings, inc.settings);
  const ids = new Set([...Object.keys(local.stats), ...Object.keys(inc.stats)]);
  ids.forEach(id => {
    const a = local.stats[id], b = inc.stats[id];
    out.stats[id] = !a ? b : !b ? a : ((b.last || 0) >= (a.last || 0) ? b : a);
  });
  const seen = new Set();
  [...local.sims, ...inc.sims].sort((x, y) => x.date - y.date).forEach(s => { if (!seen.has(s.date)) { seen.add(s.date); out.sims.push(s); } });
  return out;
}
function importProgress(file) {
  const rd = new FileReader();
  rd.onload = () => {
    let inc;
    try { inc = JSON.parse(rd.result); } catch (e) { return toast('File non valido'); }
    if (!inc || typeof inc.stats !== 'object' || !Array.isArray(inc.sims)) return toast('Questo file non contiene progressi del quiz');
    const replace = confirm('OK = unisci con i progressi di questo dispositivo (consigliato).\nAnnulla = sostituisci completamente.');
    DB = replace ? mergeDB(DB, Object.assign(emptyDB(), inc)) : Object.assign(emptyDB(), { stats: inc.stats, sims: inc.sims, settings: inc.settings || {} });
    saveDB();
    toast(`Importati: ${Object.keys(inc.stats).length} domande, ${inc.sims.length} simulazioni`);
    renderSettings();
  };
  rd.readAsText(file);
}

/* ---------- tastiera ---------- */
document.addEventListener('keydown', e => {
  if (!S || S.done || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const key = e.key.toLowerCase();
  let idx = '1234'.indexOf(key); if (idx < 0) idx = 'abcd'.indexOf(key);
  const order = S.mode === 'sim' ? S.orders[S.i] : S.order;
  if (idx >= 0 && order && idx < order.length) {
    e.preventDefault();
    if (S.mode === 'sim') simAnswer(order[idx]); else answerPractice(order[idx]);
  } else if (key === 's') {
    if (S.mode === 'sim') document.getElementById('skip').click(); else answerPractice(null);
  } else if (key === 'enter' || key === 'arrowright') {
    e.preventDefault();
    if (S.mode === 'sim') { if (key === 'arrowright') simMove(1); } else nextPractice();
  } else if (key === 'arrowleft' && S.mode === 'sim') simMove(-1);
});

/* ---------- avvio ---------- */
const localFileMode = location.protocol === 'file:';

function loadLocalData() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'local-data.js';
    script.onload = () => window.quizLocalData
      ? resolve(window.quizLocalData)
      : reject(new Error('local-data.js'));
    script.onerror = () => reject(new Error('local-data.js'));
    document.head.append(script);
  });
}

async function boot() {
  DB = loadDB();
  try {
    if (localFileMode) {
      const data = await loadLocalData();
      CONFIG = data.config;
      BANK = data.questions;
    } else {
      CONFIG = await fetch('config.json').then(r => { if (!r.ok) throw new Error('config'); return r.json(); });
      const packs = await Promise.all(CONFIG.pacchetti.map(p => fetch(BANK_URL(p.n)).then(r => { if (!r.ok) throw new Error('pack' + p.n); return r.json(); })));
      BANK = packs.flat();
    }
    BY_ID = Object.fromEntries(BANK.map(q => [q.id, q]));
  } catch (e) {
    const hint = localFileMode
      ? 'Controlla che local-data.js si trovi accanto a index.html nella cartella app.'
      : "Controlla la connessione e ricarica. Dopo il primo caricamento l'app è disponibile anche offline.";
    view(`<div class="card"><h2>Impossibile caricare le domande</h2><p class="muted">${esc(hint)} (${esc(e.message)})</p></div>`);
    return;
  }
  // rimuove statistiche di domande non più esistenti
  Object.keys(DB.stats).forEach(id => { if (!BY_ID[id]) delete DB.stats[id]; });
  renderHome();
}
window.addEventListener('beforeunload', e => { if (S && S.mode === 'sim' && !S.done) { e.preventDefault(); e.returnValue = ''; } });
if (!localFileMode && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
boot();
