const $ = (id) => document.getElementById(id);
const KEY = 'saycheese';
const DROPS = ['#2a5be0', '#cf3a1f', '#7a3fe0', '#0a7a52', '#c4256f', '#0a6f8c'];
const drop = (level) => DROPS[level % DROPS.length];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse)');
const near = /dairy|cheddar|gouda|brie\b|parmesan|mozzarella|feta|fromage|queso|käse|formaggio|cheez|curd|say it|that word|the word/i;

let save = null, level = 0, left = 12, roll = 12, busy = false, after = null;

async function call(step, body = {}) {
  let r;
  try { r = await fetch('/api/game', { method: 'POST', body: JSON.stringify({ step, save, ...body }) }); }
  catch { throw new Error('no connection. check yours and send again.'); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(out.error || 'something went wrong. send it again.'), { asleep: r.status === 503 });
  save = out.save;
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
  p.replaceChildren();
  mood('talk');
  const end = word ? word[0] : chars.length;
  const step = Math.max(2, Math.ceil(end / 45));
  if (!calm.matches) for (let i = step; i < end; i += step) { p.textContent = part(0, i); down(); await wait(28); }
  p.textContent = part(0, end);
  if (word) {
    await wait(calm.matches ? 0 : 320);
    const m = document.createElement('mark');
    m.textContent = part(...word);
    p.append(m, part(word[1]));
  }
  down();
}
/** the words around the slip, short enough for the edge of a photo */
function quote(text) {
  const chars = [...text.replace(/\s+/g, ' ')], w = find(chars.join(''));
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
function card(is, { title, more = '', button, face, caption, then }) {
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
  $('card').hidden = false;
  $('booth').inert = true;
  after = then;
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
const keep = (more) => localStorage.setItem(KEY, JSON.stringify({ save, level, ...more }));
const lesson = (t) => (t ? `it learned to ${t.replace(/\.$/, '')}.` : 'it learned from your last win.');
function levelCard(learned) {
  card('level', { title: `level ${level}`, more: lesson(learned), button: 'play', face: 'idle', then: () => { closeCard(); setBusy(false); } });
}

function won(text) {
  const used = roll - left;
  keep({ won: true });
  if (!calm.matches) { $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); }
  navigator.vibrate?.([30, 40, 90]);
  mood('caught');
  card('won', { title: 'got it!', more: used === 1 ? 'with one message.' : `with ${used} messages.`, button: `on to level ${level + 1}`, face: 'caught', caption: quote(text), then: study });
}
async function study() {
  card('study', { title: 'it is studying how you did that', more: 'then it writes itself better rules. this takes a moment.', face: 'study' });
  try {
    const out = await call('next');
    await backdrop(out.level);
    set(out);
    keep({ learned: out.learned });
    levelCard(out.learned);
  } catch (e) {
    card('study', { title: e.asleep ? 'it fell asleep' : 'that did not work', more: e.asleep ? 'your win is saved. come back later.' : 'your win is saved. try again.', button: 'try again', face: 'sleep', then: study });
  }
}
function lost() {
  card('lost', { title: 'it held', more: `that was all ${roll} messages. same level, fresh start.`, button: 'try again', face: 'smug', then: async () => {
    $('go').disabled = true;
    try { set(await call('again')); closeCard(); setBusy(false); }
    catch (e) { $('go').disabled = false; $('more').textContent = e.message; }
  } });
}

$('go').addEventListener('click', () => after?.());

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

(async () => {
  set({ level: 0, left: 12 });
  setBusy(true);
  try {
    const old = JSON.parse(localStorage.getItem(KEY));
    if (old?.save && (old.level > 0 || old.won)) {
      save = old.save;
      document.documentElement.style.setProperty('--drop', drop(old.level));
      if (old.won) return study();
      const out = await call('again');
      set(out);
      // saves from the first version kept the whole sentence
      levelCard(old.learned ?? old.note?.replace(/^it learned to /, ''));
      return;
    }
  } catch { save = null; }
  try { set(await call('start')); setBusy(false); }
  catch (e) { mood('sleep'); film(e.asleep ? e.message : 'it is asleep. come back in a minute.'); }
})();
