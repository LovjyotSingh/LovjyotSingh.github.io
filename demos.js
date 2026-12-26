(function(){
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const EMAIL = $('#addr').textContent;
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const toastEl = $('#toast'); let tt;
  function toast(m){ toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('show'), 2400); }
  /* SyncFlow example. Each screen keeps its own copy of the page as a sequence CRDT (RGA, the
     family Yjs belongs to) and trades updates through a shared log, like SyncFlow's HTTP sync. */
  function Doc(id){ this.id = id; this.clock = 0; this.items = []; this.byKey = new Map(); this.pending = []; }
  Doc.prototype.apply = function(op){
    if (op.t === 'd'){ const it = this.byKey.get(op.k); if (it) it.del = true; return; }
    if (this.byKey.has(op.k)) return;
    let i = op.o ? this.items.indexOf(this.byKey.get(op.o)) + 1 : 0;
    // inserts made at the same spot at the same time: the later one goes first, so every copy agrees
    while (i < this.items.length && (this.items[i].c > op.c || (this.items[i].c === op.c && this.items[i].u > op.u))) i++;
    const it = { k: op.k, c: op.c, u: op.u, ch: op.ch, del: false };
    this.items.splice(i, 0, it); this.byKey.set(op.k, it);
    this.clock = Math.max(this.clock, op.c);
  };
  Doc.prototype.text = function(){ let s = ''; for (const it of this.items) if (!it.del) s += it.ch; return s; };
  // a caret is stored as the character to its left, so it moves with the text around it
  Doc.prototype.keyAt = function(pos){
    let n = 0, last = null; if (pos <= 0) return null;
    for (const it of this.items) if (!it.del){ last = it.k; if (++n === pos) return last; }
    return last;
  };
  Doc.prototype.posOf = function(k){
    if (!k) return 0; let n = 0;
    for (const it of this.items){ if (!it.del) n++; if (it.k === k) return n; }
    return -1;
  };
  Doc.prototype.local = function(op){ this.apply(op); this.pending.push(op); };
  Doc.prototype.insert = function(pos, str){
    let o = this.keyAt(pos);
    for (let j = 0; j < str.length; j++){ const c = ++this.clock, k = c + '.' + this.id; this.local({ t: 'i', k, c, u: this.id, ch: str[j], o }); o = k; }
  };
  Doc.prototype.remove = function(pos, len){
    this.items.filter(it => !it.del).slice(pos, pos + len).forEach(it => this.local({ t: 'd', k: it.k }));
  };
  // turn a textarea edit into inserts and deletes; the caret settles which repeated letter changed
  Doc.prototype.setText = function(next, caret){
    const prev = this.text();
    let a = 0; while (a < prev.length && a < next.length && prev[a] === next[a]) a++;
    if (caret != null) a = Math.min(a, Math.max(0, caret - Math.max(0, next.length - prev.length)));
    let b = 0; while (b < prev.length - a && b < next.length - a && prev[prev.length - 1 - b] === next[next.length - 1 - b]) b++;
    if (prev.length - a - b > 0) this.remove(a, prev.length - a - b);
    if (next.length - a - b > 0) this.insert(a, next.slice(a, next.length - b));
  };

  const SF_SEED = 'Launch plan\n- Invite the design team\n- Rotate the share link\n- Ship on Friday';
  const SF_SCRIPT = [
    ['wait', 900], ['go', '- Rotate the share link'], ['type', '\n- Write the relase'], ['wait', 450], ['back', 3], ['type', 'ease notes'],
    ['wait', 1300], ['go', '- Ship on Friday'], ['type', ' after QA signs off'],
    ['wait', 1300], ['go', '- Invite the design team'], ['type', ' ✓'],
    ['wait', 1500], ['go', ''], ['type', '\n- Book the launch call']
  ];
  const sfA = $('#sfA'), sfMA = $('#sfMA'), sfB = $('#sfB'), sfPlay = $('#sfPlay'), sfEx = $('#sfEx'), sfDet = sfEx.closest('details');
  let A, B, log, peers, riyaKey, aKey, aSeen, lastEdit, composing = false, sfPaused, sfDone;

  // demo clock: it only runs while the example is on screen, so nothing happens behind your back
  let vt = 0, tasks = [], ticker = 0, lastTick = 0, onScreen = false;
  const at = (ms, fn) => tasks.push({ t: vt + ms, fn });
  function step(){
    const now = performance.now(); vt += Math.min(now - lastTick, 100); lastTick = now;
    const due = tasks.filter(x => x.t <= vt); tasks = tasks.filter(x => x.t > vt);
    due.sort((x, y) => x.t - y.t).forEach(x => x.fn());
  }
  function setRunning(on){
    if (on && !ticker){ lastTick = performance.now(); ticker = setInterval(step, 30); }
    else if (!on && ticker){ clearInterval(ticker); ticker = 0; }
  }

  function seeded(id){ const d = new Doc(id), s = new Doc('0'); s.insert(0, SF_SEED); s.pending.forEach(op => d.apply(op)); return d; }
  const client = id => ({ id, doc: seeded(id), cursor: 0, online: true, busy: false, rtt: 0, peers: {}, held: [] });

  // one POST /api/docs/:id/sync: append my updates and presence, read back everything I haven't seen
  function syncOnce(cl){
    if (!cl.online || cl.busy) return;
    const ops = cl.doc.pending.splice(0), here = cl === A ? (aSeen ? aKey : undefined) : riyaKey;
    const rtt = 50 + Math.round(Math.random() * 90); cl.busy = true;
    at(rtt / 2, () => {
      if (ops.length) log.push({ u: cl.id, ops });
      if (here !== undefined) peers[cl.id] = { k: here, t: vt };
      const fresh = log.slice(cl.cursor).filter(e => e.u !== cl.id), seen = Object.assign({}, peers);
      cl.cursor = log.length;
      at(rtt / 2, () => { cl.busy = false; cl.rtt = rtt; receive(cl, fresh, seen); });
    });
  }
  function loop(cl){ syncOnce(cl); at(vt - lastEdit < 2000 ? 350 : 1500, () => loop(cl)); }

  function receive(cl, fresh, seen){
    cl.peers = seen;
    if (cl === A && composing){ A.held.push(...fresh); return sfRender(); }
    if (cl === A){
      const focused = document.activeElement === sfA, s = A.doc.keyAt(sfA.selectionStart), e = A.doc.keyAt(sfA.selectionEnd);
      fresh.forEach(x => x.ops.forEach(op => A.doc.apply(op)));
      const txt = A.doc.text();
      if (sfA.value !== txt){ sfA.value = txt; if (focused) sfA.setSelectionRange(A.doc.posOf(s), A.doc.posOf(e)); }
    } else fresh.forEach(x => x.ops.forEach(op => B.doc.apply(op)));
    sfRender();
  }

  function sfEdit(){ A.doc.setText(sfA.value, sfA.selectionEnd); aSeen = true; aKey = A.doc.keyAt(sfA.selectionStart); lastEdit = vt; sfRender(); }
  sfA.addEventListener('input', () => { if (!composing) sfEdit(); });
  sfA.addEventListener('compositionstart', () => { composing = true; });
  sfA.addEventListener('compositionend', () => { composing = false; sfEdit(); const held = A.held.splice(0); if (held.length) receive(A, held, A.peers); });
  ['focus', 'click', 'keyup', 'select'].forEach(ev => sfA.addEventListener(ev, () => { if (composing) return; aSeen = true; aKey = A.doc.keyAt(sfA.selectionStart); }));

  // Riya's side: she types into her own copy, one key at a time
  function riyaAt(ms, fn){ at(ms, function wait(){ if (sfPaused) at(200, wait); else fn(); }); }
  function runScript(i){
    if (i >= SF_SCRIPT.length){ sfDone = true; return sfButton(); }
    const [cmd, arg] = SF_SCRIPT[i], next = () => runScript(i + 1);
    if (cmd === 'wait') return riyaAt(arg, next);
    if (cmd === 'go'){
      const t = B.doc.text(), hit = arg ? t.indexOf(arg) : -1;
      riyaKey = B.doc.keyAt(hit < 0 ? t.length : hit + arg.length); sfRender();
      return riyaAt(350, next);
    }
    let j = 0;
    (function key(){
      if (j >= (cmd === 'back' ? arg : arg.length)) return next();
      riyaAt(55 + Math.random() * 75, () => {
        const p = B.doc.posOf(riyaKey);
        if (cmd === 'back'){ if (p > 0){ B.doc.remove(p - 1, 1); riyaKey = B.doc.keyAt(p - 1); } }
        else { B.doc.insert(p, arg[j]); riyaKey = B.doc.keyAt(p + 1); }
        j++; lastEdit = vt; sfRender(); key();
      });
    })();
  }

  const caret = (name, color, cls) => `<span class="rc${cls ? ' ' + cls : ''}" style="--u:${color}"${name ? ` data-n="${name}"` : ''}>⁠</span>`;
  function paint(text, marks){
    let out = '', from = 0;
    marks.filter(m => m.p >= 0).sort((x, y) => x.p - y.p).forEach(m => { out += esc(text.slice(from, m.p)) + m.html; from = m.p; });
    return out + esc(text.slice(from)) + '​';
  }
  function sfRender(){
    const ta = A.doc.text(), tb = B.doc.text(), rp = A.peers.b, yp = B.peers.a, stale = yp && vt - yp.t > 4000;
    sfMA.innerHTML = paint(ta, rp ? [{ p: A.doc.posOf(rp.k), html: caret('Riya', 'var(--c2)') }] : []);
    sfB.innerHTML = paint(tb, [
      { p: riyaKey === undefined ? -1 : B.doc.posOf(riyaKey), html: caret('', 'var(--ink)', 'me') },
      { p: yp ? B.doc.posOf(yp.k) : -1, html: caret('You', 'var(--c1)', stale ? 'stale' : '') }
    ]);
    sfA.style.height = 'auto'; sfA.style.height = sfA.scrollHeight + 'px';
    $('#sfYouA').classList.toggle('off', !A.online);
    $('#sfRiyaA').classList.toggle('off', !rp);
    $('#sfYouB').classList.toggle('off', !yp || stale);
    const queued = A.doc.pending.length, match = ta === tb && !queued && !B.doc.pending.length && !A.busy && !B.busy;
    $('#sfLog').textContent = log.length;
    $('#sfRtt').textContent = A.rtt ? A.rtt + ' ms' : '–';
    $('#sfQ').textContent = queued;
    $('#sfDot').className = 'sdot' + (!A.online ? ' off' : match ? '' : ' busy');
    $('#sfState').textContent = !A.online ? 'You are offline. Your edits wait on your screen.' : match ? 'Both screens match' : 'Syncing…';
  }
  function sfButton(){ sfPlay.textContent = sfDone ? 'Replay' : sfPaused ? 'Play Riya' : 'Pause Riya'; }
  function setNet(on){
    A.online = on;
    $$('#sfNet button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.on === '1') === on)));
    if (on) syncOnce(A);
    sfRender();
  }
  function sfReset(){
    tasks = []; log = []; peers = {}; lastEdit = -1e9; riyaKey = undefined;
    A = client('a'); B = client('b');
    sfPaused = reduce; sfDone = false; sfButton();
    sfA.value = A.doc.text(); aSeen = document.activeElement === sfA; aKey = A.doc.keyAt(sfA.selectionStart);
    setNet(true); loop(A); loop(B); runScript(0);
  }
  $$('#sfNet button').forEach(b => b.addEventListener('click', () => setNet(b.dataset.on === '1')));
  sfPlay.addEventListener('click', () => { if (sfDone) sfReset(); else { sfPaused = !sfPaused; sfButton(); } });
  new IntersectionObserver(es => { onScreen = es[0].isIntersecting; setRunning(onScreen && sfDet.open); }).observe(sfEx);
  sfDet.addEventListener('toggle', () => { if (sfDet.open) sfRender(); setRunning(onScreen && sfDet.open); });
  sfReset();

  /* OfferForge example. Roles, sections, rubrics, minutes and bank questions match the app's
     interviewRoles.js; the answers, criterion scores and other sections' scores are samples. */
  const OF = {
    dsa: { n: 'DSA', min: 8, rep: 78, r: ['Approach & correctness', 'Complexity analysis', 'Edge cases', 'Clarity of explanation'],
      q: 'Given a string s, find the length of the longest substring without repeating characters. Example: "abcabcbb" → 3 ("abc").',
      strong: { s: [9, 9, 8, 8], good: 'States the window invariant and both complexities.', fix: 'Walk through the example once to show how the pointers move.',
        a: `Sliding window. Keep the last index of each character in a map, and a left pointer l.
For each index r: if s[r] was last seen at or after l, move l to that index + 1. Then save r as its last index and update best = max(best, r - l + 1).

O(n) time, O(k) space for k distinct characters. An empty string returns 0.` },
      weak: { s: [6, 2, 2, 5], good: 'Brute force is a fair place to start.', fix: 'No complexity (this is O(n³)), no edge cases and no faster approach.',
        a: `Check every substring. For each one, put its characters in a set and see if any repeat. Return the length of the longest one with no repeats.` } },
    sd: { n: 'System Design', min: 10, rep: 72, r: ['Requirements & scope', 'Architecture', 'Data model & storage', 'Scaling & trade-offs'],
      q: 'Design a URL shortening service like bit.ly.',
      strong: { s: [8, 9, 8, 7], good: 'Scopes the load first and avoids code collisions with counter ranges.', fix: 'Say how a counter range survives an app server crash.',
        a: `Scope: 100M new links a month, about 100 reads per write, optional expiry.
Write: each app server takes a block of IDs from a counter and encodes them as 7-character base62 codes, so codes never collide. Store code → URL in a key-value store.
Read: GET /:code checks Redis, then the store, and redirects (302 if we want click stats).
Scale: cache hot codes, add read replicas, shard by code. Expired links get a TTL and a nightly cleanup.` },
      weak: { s: [5, 6, 5, 4], good: 'The lookup-and-redirect flow is right.', fix: 'No load estimate, no plan for hash collisions and no caching.',
        a: `Hash the long URL and use the first few characters as the code. Save it in MySQL. When someone opens the short link, look up the code and redirect.` } },
    oop: { n: 'OOP', min: 5, rep: 80, r: ['Concept accuracy', 'Design quality', 'Practical examples', 'Clarity'],
      q: 'Design the classes for a parking lot: multiple floors, spot sizes (bike, car, truck), and tickets issued at entry and paid at exit.',
      strong: { s: [9, 8, 8, 8], good: 'Pricing sits behind an interface, so the gates never change.', fix: 'Explain how two entry gates avoid handing out the same spot.',
        a: `ParkingLot has Floors, and a Floor has Spots. A Spot has a size and canFit(vehicle).
Vehicle is abstract, with Bike, Car and Truck returning their size.
EntryGate asks the lot for the nearest free spot that fits and issues a Ticket (id, spot, entry time).
ExitGate hands the ticket to a PricingStrategy (hourly or flat) and frees the spot. New pricing rules are new classes.` },
      weak: { s: [6, 4, 3, 5], good: 'Inheritance for vehicle types is a reasonable start.', fix: 'Floors, spot sizes, tickets and payment were the core of the question.',
        a: `A ParkingLot class with an array of spots and a park() method. Vehicles use inheritance.` } },
    cs: { n: 'CS Core', min: 4, rep: 74, r: ['Accuracy', 'Depth', 'Real-world connection', 'Clarity'],
      q: 'What is the difference between a process and a thread? What does a context switch cost, and when would you choose multiple processes over multiple threads?',
      strong: { s: [9, 8, 9, 8], good: 'Uses browser tabs as a real example of isolation.', fix: 'Mention the locking cost that comes with shared memory.',
        a: `A process has its own address space. Threads share their process's memory but each has its own stack and registers.
A context switch saves and restores registers. Switching processes also swaps page tables and flushes the TLB, so it costs more.
Pick processes for isolation, so one crash doesn't take down the rest, like browser tabs. Pick threads for shared-state work where overhead matters.` },
      weak: { s: [4, 2, 2, 5], good: 'Right that threads are lighter.', fix: 'Missing memory sharing, the cost of a context switch and when processes win.',
        a: `A thread is a smaller process. Threads are faster, so use threads most of the time.` } },
    js: { n: 'JavaScript', min: 5, rep: 80, r: ['Accuracy', 'Depth', 'Examples', 'Clarity'],
      q: 'Explain the JavaScript event loop. In what order does this log, and why?\nconsole.log(1); setTimeout(() => console.log(2), 0); Promise.resolve().then(() => console.log(3)); console.log(4);',
      strong: { s: [10, 8, 7, 9], good: 'Right order, with the microtask and macrotask reason.', fix: 'Show how an endless microtask chain blocks rendering.',
        a: `1, 4, 3, 2.
1 and 4 run straight away on the call stack. The promise callback is a microtask and the timeout is a macrotask. When the stack is empty, the event loop runs every microtask first (3), then the next macrotask (2), even with a 0 ms delay.` },
      weak: { s: [1, 2, 2, 5], good: 'A clear, direct answer.', fix: 'The order is wrong: a 0 ms timeout still waits for the stack and all microtasks.',
        a: `1, 2, 3, 4, because the timeout is 0 ms so it runs straight away.` } },
    react: { n: 'React', min: 6, rep: 76, r: ['Accuracy', 'Practical judgment', 'Performance awareness', 'Clarity'],
      q: 'How does React decide what to re-render? Explain reconciliation, why keys matter in lists, and when React.memo or useMemo actually help.',
      strong: { s: [9, 8, 8, 8], good: 'Explains the index-as-key bug and when memo is not worth it.', fix: 'Mention that a context change re-renders every consumer.',
        a: `A component re-renders when its state changes or its parent re-renders. React compares the new tree with the old one (reconciliation) and only updates the DOM where they differ.
Keys tell React which item is which. Index keys break on reorder: state sticks to the wrong row.
React.memo helps when a child is expensive and gets the same props, and useMemo keeps those props stable. For cheap components the comparison costs more than it saves.` },
      weak: { s: [4, 2, 3, 5], good: 'The virtual DOM is the right starting point.', fix: '"Always memoize" is a red flag, and keys and reconciliation are missing.',
        a: `React uses a virtual DOM, so it is fast. Always wrap components in React.memo and use useMemo for performance.` } },
    web: { n: 'Web', min: 5, rep: 74, r: ['Accuracy', 'Practical approach', 'Depth', 'Clarity'],
      q: 'How do you make a custom dropdown accessible to keyboard and screen-reader users?',
      strong: { s: [9, 9, 8, 8], good: 'Starts with the native element, then gives a full keyboard model.', fix: 'Mention visible focus styles and testing at 200% zoom.',
        a: `Use a native <select> if the design allows it.
Otherwise: a button with aria-haspopup="listbox" and aria-expanded, a list with role="listbox", and options with role="option" and aria-selected.
Keyboard: Enter or Space opens, arrows move, Home and End jump, Escape closes and returns focus to the button.
Then test with a screen reader and with the keyboard only.` },
      weak: { s: [6, 4, 3, 7], good: 'Labels and contrast do matter.', fix: 'No roles, states or keyboard support, which is the heart of the question.',
        a: `Add an aria-label to the dropdown and make sure the colours have good contrast.` } },
    api: { n: 'Backend', min: 6, rep: 78, r: ['Correctness', 'Design quality', 'Reliability & security', 'Clarity'],
      q: 'How does JWT authentication work? Where should the client store the token, and how do you handle expiry and refresh?',
      strong: { s: [9, 8, 9, 8], good: 'Covers storage, the XSS risk and refresh-token rotation.', fix: 'Name the signing algorithm and how keys get rotated.',
        a: `The server signs a token holding the user id and an expiry. Each request sends it, and the server checks the signature without a session lookup.
Keep a short-lived access token (about 15 minutes) in memory, and a refresh token in an httpOnly, Secure, SameSite cookie that scripts can't read.
On a 401, call /refresh. It rotates the refresh token, and logout revokes it on the server.` },
      weak: { s: [6, 3, 2, 6], good: 'The basic login-then-send flow is right.', fix: 'localStorage is readable by any injected script, and expiry is not handled.',
        a: `The server gives you a token when you log in. Save it in localStorage and send it with every request.` } },
    db: { n: 'Databases', min: 6, rep: 72, r: ['Correctness', 'Data modeling', 'Performance', 'Trade-offs'],
      q: "For a chat application's message store, would you pick SQL or NoSQL? Justify the choice.",
      strong: { s: [8, 9, 8, 9], good: 'Chooses the store from the access pattern, then names the trade-off.', fix: 'Estimate message volume to justify the partition size.',
        a: `Messages are written constantly and read by conversation, newest first. A wide-column store like Cassandra fits: partition by conversation_id, cluster by time, so one chat is one partition read.
Users, contacts and billing stay in Postgres, where I need joins and transactions.
Trade-off: no joins across chats and looser consistency for messages, which a chat app can live with.` },
      weak: { s: [4, 2, 3, 4], good: 'NoSQL can be the right pick here.', fix: '"Faster" is not a reason. No access pattern, schema or trade-off.',
        a: `NoSQL, because it is faster and scales better than SQL.` } },
    beh: { n: 'Behavioral', min: 4, rep: 82, r: ['Situation & context', 'Ownership of actions', 'Result & impact', 'Reflection'],
      q: 'Tell me about the most challenging project you have worked on. What was your role, and what would you do differently?',
      strong: { s: [8, 9, 8, 9], good: 'Clear ownership and an honest, specific reflection.', fix: 'Put a number on the result.',
        a: `Situation: our final-year app had to move to a host that can't keep WebSocket connections open.
Action: I owned the sync layer. I redesigned it to work over plain HTTP, wrote tests against a real database, and found and fixed a race that could drop an edit.
Result: it shipped on time and runs on free hosting.
Next time: I'd write the concurrency tests before the protocol, not after.` },
      weak: { s: [3, 4, 2, 2], good: 'Finishing on time is worth mentioning.', fix: 'No situation, no actions you took and no reflection.',
        a: `I built a big project in college. It was hard, but I worked hard and finished it on time.` } }
  };
  const ROLES = [
    { n: 'SDE', loop: [['dsa', 2], ['sd', 2], ['oop', 2], ['cs', 2], ['beh', 1]] },
    { n: 'Frontend', loop: [['js', 2], ['react', 2], ['web', 2], ['dsa', 1], ['beh', 1]] },
    { n: 'Backend', loop: [['dsa', 2], ['api', 2], ['db', 2], ['sd', 2], ['beh', 1]] }
  ];
  const verdict = s => s >= 85 ? ['Strong', 'strong'] : s >= 70 ? ['Solid', 'strong'] : s >= 50 ? ['Partial', 'good'] : ['Weak', 'weak'];
  const hireCall = s => s >= 85 ? ['Strong hire', ''] : s >= 70 ? ['Hire', ''] : s >= 55 ? ['Lean no hire', 'mid'] : ['No hire', 'no'];
  let role = 0, sec = 'dsa', ans = 'strong', gradeRun = 0;
  const ofRole = $('#ofRole'), ofLoop = $('#ofLoop'), ofBars = $('#ofBars');
  ROLES.forEach((r, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = r.n;
    b.addEventListener('click', () => { role = i; if (!r.loop.some(([k]) => k === sec)) sec = r.loop[0][0]; renderOF(); });
    ofRole.appendChild(b);
  });
  ofLoop.addEventListener('click', e => { const b = e.target.closest('button'); if (b){ sec = b.dataset.k; renderOF(); } });
  $$('#ofAns button').forEach(b => b.addEventListener('click', () => { ans = b.dataset.a; renderOF(); }));

  function renderOF(){
    const R = ROLES[role], S = OF[sec];
    $$('#ofRole button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === role)));
    $$('#ofAns button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.a === ans)));
    const total = R.loop.reduce((n, [, c]) => n + c, 0), mins = R.loop.reduce((n, [k, c]) => n + OF[k].min * c, 0);
    let first = 1; for (const [k, c] of R.loop){ if (k === sec) break; first += c; }
    $('#ofMeta').textContent = `${total} questions · ${mins} min`;
    ofLoop.innerHTML = R.loop.map(([k, c]) => `<button type="button" class="round" data-k="${k}" aria-pressed="${k === sec}">${OF[k].n} <span>×${c}</span></button>`).join('');
    $('#ofQn').textContent = `${S.n} · question ${first} of ${total}`;
    $('#ofQ').textContent = S.q;
    $('#ofA').textContent = S[ans].a;
    grade();
  }
  // grade the answer one criterion at a time, then fold it into the whole interview's report
  function grade(){
    const run = ++gradeRun, S = OF[sec], A_ = S[ans], score = Math.round(A_.s.reduce((x, y) => x + y, 0) / A_.s.length * 10), gap = reduce ? 0 : 170;
    ofBars.innerHTML = S.r.map(c => `<div class="crit"><span>${esc(c)}</span><span class="v">–</span><span class="bar"><i></i></span></div>`).join('');
    $('#ofRub').textContent = `Grading on the ${S.n} rubric…`;
    $('#ofScore').textContent = '–'; $('#ofVerdict').className = 'vchip'; $('#ofVerdict').textContent = 'Grading';
    $('#ofGood').textContent = ''; $('#ofFix').textContent = '';
    A_.s.forEach((v, i) => setTimeout(() => {
      if (run !== gradeRun) return;
      const row = ofBars.children[i]; row.querySelector('i').style.transform = 'scaleX(' + v/10 + ')'; row.querySelector('.v').textContent = v + '/10';
    }, gap * (i + 1)));
    setTimeout(() => {
      if (run !== gradeRun) return;
      const [vl, vc] = verdict(score);
      $('#ofRub').textContent = `Graded on the ${S.n} rubric`;
      $('#ofScore').textContent = score; $('#ofVerdict').className = 'vchip ' + vc; $('#ofVerdict').textContent = vl;
      $('#ofGood').textContent = A_.good; $('#ofFix').textContent = A_.fix;
      let sum = 0, n = 0;
      $('#ofRep').innerHTML = ROLES[role].loop.map(([k, c]) => {
        const s = k === sec ? score : OF[k].rep; sum += s * c; n += c;
        return `<div class="rep-row${k === sec ? ' cur' : ''}"><span>${OF[k].n} ×${c}</span><span class="bar"><i style="width:${s}%"></i></span><span class="v">${s}</span></div>`;
      }).join('');
      const avg = Math.round(sum / n), [cl, cc] = hireCall(avg), call = $('#ofCall');
      call.className = 'rec' + (cc ? ' ' + cc : ''); call.textContent = `${cl} · ${avg} overall`;
    }, gap * 5);
  }
  renderOF();

  /* copy email */
  $('#copyMail').addEventListener('click', () => {
    const fail = () => { const r = document.createRange(); r.selectNodeContents($('#addr')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Email selected. Press Ctrl+C to copy.'); };
    try { navigator.clipboard.writeText(EMAIL).then(() => toast('Email copied'), fail); } catch (e){ fail(); }
  });
})();
