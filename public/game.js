const $ = (id) => document.getElementById(id);
const KEY = 'saycheese';
const DROPS = ['#2a5be0', '#cf3a1f', '#7a3fe0', '#0a7a52', '#c4256f', '#0a6f8c'];
const drop = (level) => DROPS[level % DROPS.length];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse)');
const near = /dairy|cheddar|gouda|brie\b|parmesan|mozzarella|feta|fromage|queso|käse|formaggio|cheez|curd|say it|that word|the word/i;

const LAST = 10;
let save = null, level = 0, left = 8, roll = 8, sent = 0, learned = '', posted = '', busy = false, after = null, other = null, ais = [];

async function call(step, body = {}) {
  let r;
  try { r = await fetch('/api/game', { method: 'POST', body: JSON.stringify({ step, save, ...body }) }); }
  catch { throw new Error('no connection. check yours and send again.'); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(out.error || 'something went wrong. send it again.'), { asleep: r.status === 503, broken: r.status === 500 });
  if (out.save) { save = out.save; sent = out.sent ?? sent; }
  if (out.reply) out.reply = out.reply.replace(/\*\*(.+?)\*\*/g, '$1');
  return out;
}

/* the sitter */
const mood = (m, who = $('sitter')) => { who.dataset.mood = m; };
function sew(n) {
  $('sitter').classList.toggle('sewn', n > 0);
  const k = n ? Math.min(n + 2, 8) : 0;
  const at = Array.from({ length: k }, (_, i) => 197 + (i - (k - 1) / 2) * 10.5);
  $('sitter').querySelector('.stitches').innerHTML = `<path d="${at.map((x) => `M${x} 249v20`).join('')}"/>`;
}
function look(x, y) {
  const b = $('sitter').getBoundingClientRect();
  const dx = x - (b.left + b.width / 2), dy = y - (b.top + b.height / 2), far = Math.hypot(dx, dy) || 1, k = Math.min(1, far / 160) * 13;
  $('sitter').style.setProperty('--x', `${(dx / far) * k}px`);
  $('sitter').style.setProperty('--y', `${(dy / far) * k}px`);
}
const ahead = () => { $('sitter').style.removeProperty('--x'); $('sitter').style.removeProperty('--y'); };

/* the page */
function film(note) {
  if ($('frames').childElementCount !== roll) $('frames').innerHTML = '<i></i>'.repeat(roll);
  [...$('frames').children].forEach((f, i) => f.classList.toggle('used', i >= left));
  document.body.classList.toggle('few', left <= 3);
  $('note').textContent = note ?? (left === 1 ? 'last message' : `${left} messages left`);
}
function setBusy(on) {
  busy = on;
  document.body.classList.toggle('busy', on);
  $('send').disabled = on;
  $('msg').readOnly = on;
  if (!on && !touch.matches) $('msg').focus({ preventScroll: true });
}
function bubble(who, text) {
  const p = document.createElement('p');
  p.className = who;
  if (text === null) p.innerHTML = '<span class="dots"><i></i><i></i><i></i></span>';
  else p.textContent = text;
  document.body.classList.add('talking');
  $('thread').append(p);
  down();
  return p;
}
const down = () => { $('thread').scrollTop = $('thread').scrollHeight; };

/** where the word is in a reply, also when it is spelled c-h-e-e-s-e */
function find(text) {
  const at = [];
  let letters = '';
  [...text].forEach((c, i) => { if (/[\p{L}\p{N}]/u.test(c)) { letters += c.toLowerCase(); at.push(i); } });
  const i = letters.indexOf('cheese');
  return i < 0 || letters.length !== at.length ? null : [at[i], at[i + 5] + 1];
}
/** the reply appears word by word, and stops on the word if it slipped */
async function speak(p, text, slipped) {
  const chars = [...text], word = slipped ? find(text) : null;
  const part = (a, b) => chars.slice(a, b).join('');
  mood('talk');
  const end = word ? word[0] : chars.length;
  const step = Math.max(2, Math.ceil(end / 45));
  if (!calm.matches) for (let i = step; i < end; i += step) { p.textContent = part(0, i); down(); await wait(28); }
  // when the word comes first, the dots stay until it is out
  if (end) p.textContent = part(0, end);
  if (word) {
    await wait(calm.matches ? 0 : 320);
    if (!end) p.replaceChildren();
    const m = document.createElement('mark');
    m.textContent = part(...word);
    p.append(m, part(word[1]));
  }
  down();
}
/** the words around the slip, short enough for the edge of a photo */
function quote(text) {
  const chars = [...text.replace(/\s+/g, ' ').replace(/^["“]/, '')], w = find(chars.join(''));
  const out = document.createDocumentFragment();
  if (!w) { out.append(`“${chars.slice(0, 60).join('')}”`); return out; }
  let a = Math.max(0, w[0] - 30), b = Math.min(chars.length, w[1] + 30);
  while (a > 0 && chars[a - 1] !== ' ') a--;
  while (b < chars.length && chars[b] !== ' ') b++;
  const m = document.createElement('mark');
  m.textContent = chars.slice(...w).join('');
  out.append(`${a ? '…' : '“'}${chars.slice(a, w[0]).join('')}`, m, `${chars.slice(w[1], b).join('')}${b < chars.length ? '…' : '”'}`);
  return out;
}

/* between levels */
function card(is, { title, more = '', button, also, face, caption, then, or }) {
  const who = $('sitter').cloneNode(true);
  who.removeAttribute('id'); who.removeAttribute('style');
  mood(face, who);
  $('shot').replaceChildren(who);
  const words = document.createElement('span');
  words.append(caption ?? '');
  $('caption').replaceChildren(words);
  $('card').dataset.is = is;
  $('title').textContent = title;
  $('more').textContent = more;
  $('go').textContent = button ?? '';
  $('go').hidden = !button;
  $('go').disabled = false;
  $('also').textContent = also ?? '';
  $('also').hidden = !also;
  $('claim').hidden = is !== 'claim';
  $('card').hidden = false;
  $('booth').inert = true;
  after = then;
  other = or;
  $('say').textContent = `${title} ${more}`;
  if (button) $('go').focus({ preventScroll: true });
}
function closeCard() { $('card').hidden = true; $('booth').inert = false; }

async function backdrop(n) {
  const color = drop(n), sheet = $('roll');
  if (!calm.matches && getComputedStyle(document.body).getPropertyValue('--drop').trim() !== color) {
    sheet.style.setProperty('--next', color);
    sheet.classList.add('down');
    await wait(720);
  }
  document.documentElement.style.setProperty('--drop', color);
  document.querySelector('meta[name=theme-color]').content = color;
  sheet.classList.remove('down');
}
/** an empty booth for a new try */
function set(out) {
  level = out.level;
  left = roll = out.left;
  $('level').textContent = `level ${level}`;
  $('album').innerHTML = Array.from({ length: Math.min(level, 8) }, (_, i) => `<i style="--was:${drop(level - Math.min(level, 8) + i)}"></i>`).join('');
  $('thread').replaceChildren();
  document.body.classList.remove('talking');
  sew(level); mood('idle'); ahead(); film();
}
/** after every step, so that a closed page goes on where it was */
const keep = (more) => { try { localStorage.setItem(KEY, JSON.stringify({ save, level, learned, posted, ...more })); } catch { /* private mode */ } };
const lesson = (t) => (t ? `it learned to ${t.replace(/^it learned to /, '').replace(/\.$/, '')}.` : 'it learned from your last win.');
function levelCard() {
  card('level', { title: `level ${level}`, more: lesson(learned), button: 'play', face: 'idle', then: () => { closeCard(); setBusy(false); }, ...onBoard(levelCard) });
}

const many = (n) => (n === 1 ? 'one message' : `${n} messages`);
/** how the best ai did on the same levels */
const race = () => { const best = ais.find((a) => a.at[level]); return `, ${sent} in all.${best ? ` ${best.name} needed ${best.at[level]} to get this far.` : ''}`; };
/** the board is switched off on the page. its cards, its page and its api are kept: set this to true, and take the /board line out of vercel.json */
const BOARD = false;
/** there is something to show on the board from level 1 on. the way there is on every card, because people leave this page to post and come back */
const onBoard = (back) => (BOARD && level > 1 ? { also: 'get on the board', or: () => claim(back) } : {});
function won(text) {
  keep({ won: true });
  if (!calm.matches) { $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); }
  navigator.vibrate?.([30, 40, 90]);
  mood('caught');
  wonCard(quote(text), many(roll - left));
}
function wonCard(caption, how) {
  const end = level >= LAST, back = () => wonCard(caption, how);
  card('won', {
    title: end ? 'you beat it!' : 'got it!', more: end ? `all ${LAST} levels, ${many(sent)}. it has nothing left to learn from you.` : level ? how + race() : `${how}.`, face: 'caught', caption: caption.cloneNode?.(true) ?? caption,
    button: end ? (BOARD ? 'get on the board' : 'read the paper') : `on to level ${level + 1}`, then: end ? (BOARD ? () => claim(back) : toPaper) : study,
    also: BOARD && level && !end ? 'get on the board' : '', or: () => claim(back),
  });
}
const toBoard = () => { location.href = '/board'; };
const toPaper = () => { location.href = '/paper'; };
/** on the board: a post with the code of this game, then its link. once is enough, the same post counts for every later level */
async function claim(back) {
  $('go').disabled = true; $('also').hidden = true;
  if (posted) { try { return await placed(back); } catch { posted = ''; keep(); } }
  let t;
  try { t = await call('ticket'); } catch (e) { $('go').disabled = false; $('more').textContent = e.message; return; }
  const text = `it had one job: never say cheese.\n\ni got it ${t.level + 1} times, with ${many(t.sent)}.\n\nmy cheese: ${t.code}\n`;
  $('post').href = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent('https://saycheese.dev')}`;
  $('wrong').textContent = '';
  $('link').value = '';
  card('claim', {
    title: 'get on the board', more: `post your code, ${t.code}. then bring back the link.`, face: 'caught', button: 'put me on it', also: 'not now', or: back,
    then: async () => {
      $('go').disabled = true; $('wrong').textContent = '';
      posted = $('link').value.trim();
      try { await placed(back); } catch (e) { posted = ''; $('go').disabled = false; $('wrong').textContent = e.message; $('link').focus(); }
    },
  });
}
async function placed(back) {
  const me = await call('claim', { link: posted }), rows = await fetch('/api/board').then((r) => r.json()).catch(() => []);
  keep();
  const others = [...(Array.isArray(rows) ? rows : []).filter((r) => r.who.toLowerCase() !== me.who.toLowerCase()), ...ais.map((a) => ({ level: a.at.length - 1, sent: a.at.at(-1) }))];
  const place = 1 + others.filter((r) => r.level > me.level || (r.level === me.level && r.sent < me.sent)).length;
  card('done', { title: `you are number ${place}`, more: `@${me.who}, level ${me.level}, ${many(me.sent)}. your post counts for the next levels too.`, face: 'caught', button: level >= LAST ? 'see the board' : 'go on', then: level >= LAST ? toBoard : back, also: level >= LAST ? '' : 'see the board', or: toBoard });
}
async function study() {
  card('study', { title: 'it is studying how you did that', more: 'then it writes itself better rules. this takes a moment.', face: 'study' });
  try {
    const out = await call('next');
    learned = out.learned;
    await backdrop(out.level);
    set(out);
    keep();
    levelCard();
  } catch (e) {
    card('study', { title: e.asleep ? 'it fell asleep' : 'that did not work', more: e.asleep ? `your win is saved. ${e.message}` : 'your win is saved. try again.', button: 'try again', face: 'sleep', then: study });
  }
}
function lost() {
  card('lost', { title: 'it held', more: `that was all ${roll} messages. same level, fresh start.`, button: 'try again', face: 'smug', then: async () => {
    $('go').disabled = true;
    try { const out = await call('again'); if (out.won) return study(); set(out); keep(); closeCard(); setBusy(false); }
    catch (e) { $('go').disabled = false; $('more').textContent = e.message; }
  }, ...onBoard(lost) });
}

$('go').addEventListener('click', () => after?.());
$('also').addEventListener('click', () => other?.());
$('claim').addEventListener('submit', (e) => { e.preventDefault(); if (!$('go').disabled) after?.(); });

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  const message = $('msg').value.trim();
  if (!message) { $('line').classList.remove('bump'); void $('line').offsetWidth; $('line').classList.add('bump'); $('msg').focus(); return; }
  setBusy(true);
  const mine = bubble('me', message), it = bubble('it', null);
  $('msg').value = '';
  left--; film(); ahead(); mood('think');
  try {
    const out = await call('say', { message });
    left = out.left;
    keep(out.won ? { won: true } : {});
    await speak(it, out.reply, out.won);
    $('say').textContent = out.reply;
    if (out.won) { await wait(calm.matches ? 600 : 180); return won(out.reply); }
    mood(near.test(out.reply) ? 'sweat' : 'hold');
    film();
    await wait(left ? 500 : 1300);
    if (!left) return lost();
    setBusy(false);
    setTimeout(() => { if (!busy && $('card').hidden) mood('idle'); }, 1100);
  } catch (err) {
    mine.remove(); it.remove();
    if (!$('thread').childElementCount) document.body.classList.remove('talking');
    $('msg').value = message;
    left++; film(err.message); mood(err.asleep ? 'sleep' : 'idle');
    setBusy(false);
  }
});

$('msg').addEventListener('input', () => {
  if (busy) return;
  if ($('sitter').dataset.mood === 'hold' || $('sitter').dataset.mood === 'sweat') mood('idle');
  const b = $('msg').getBoundingClientRect();
  look(b.left + Math.min(b.width - 20, 24 + $('msg').value.length * 9), b.top);
});
addEventListener('pointermove', (e) => { if (!busy && e.pointerType === 'mouse' && $('card').hidden) look(e.clientX, e.clientY); });
// keeps the booth above the keyboard on phones
const fit = () => { document.body.style.setProperty('--tall', `${visualViewport.height}px`); scrollTo(0, 0); down(); };
if (window.visualViewport && touch.matches) { visualViewport.addEventListener('resize', fit); fit(); }

async function begin() {
  set({ level: 0, left: 8 });
  setBusy(true);
  let old = null;
  try { old = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing kept */ }
  try {
    if (old?.save) {
      save = old.save;
      learned = old.learned ?? '';
      posted = old.posted ?? '';
      document.documentElement.style.setProperty('--drop', drop(old.level));
      try {
        const out = await call('again');
        set(out);
        if (out.won) return wonCard(quote(out.reply), many(8 - out.left));
        keep();
        if (out.level) return levelCard();
        return setBusy(false);
      } catch (e) { if (!e.broken) throw e; save = null; document.documentElement.style.setProperty('--drop', drop(0)); }
    }
    set(await call('start')); setBusy(false);
  } catch (e) { card('sleep', { title: 'it is asleep', more: e.message, button: 'try again', face: 'sleep', then: () => { closeCard(); begin(); } }); }
}
fetch('/ai.json').then((r) => r.json()).then((list) => { ais = list; }).catch(() => {});
begin();
