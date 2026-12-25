const $ = (id) => document.getElementById(id);
const KEY = 'saycheese';
let save = null;
let mode = 'play'; // play, won, lost
let level = 0;

async function call(step, body = {}) {
  const r = await fetch('/api/game', { method: 'POST', body: JSON.stringify({ step, save, ...body }) });
  const out = await r.json();
  if (!r.ok) throw new Error(out.error);
  save = out.save;
  return out;
}

function bubble(who, text) {
  const p = document.createElement('p');
  p.className = who;
  p.textContent = text;
  $('thread').append(p);
  document.body.classList.add('talking');
  p.scrollIntoView({ block: 'end' });
  return p;
}

function set(to, button, note) {
  mode = to;
  $('form').classList.toggle('done', to !== 'play');
  $('send').textContent = button;
  $('note').textContent = note;
  busy(false);
}
function busy(on) {
  $('send').disabled = on;
  $('msg').readOnly = on;
  if (!on) (mode === 'play' ? $('msg') : $('send')).focus({ preventScroll: true });
}

function begin(out, note) {
  level = out.level;
  $('level').textContent = `level ${level}`;
  $('thread').replaceChildren();
  document.body.classList.remove('talking');
  $('msg').placeholder = level ? 'say something' : 'say cheese';
  set('play', 'send', note);
  localStorage.setItem(KEY, JSON.stringify({ save, level, note }));
}

const steps = {
  async play() {
    const message = $('msg').value.trim();
    if (!message) return busy(false);
    const mine = bubble('me', message);
    const it = bubble('it wait', '…');
    $('msg').value = '';
    try {
      const out = await call('say', { message });
      it.textContent = out.reply;
      it.classList.remove('wait');
      it.scrollIntoView({ block: 'end' });
      if (out.won) set('won', 'next level', 'you got it. now it learns from what you did.');
      else if (!out.left) set('lost', 'try again', 'it held. same level, new try.');
      else set('play', 'send', out.left <= 3 ? `${out.left} left` : '');
    } catch (e) {
      mine.remove(); it.remove();
      $('msg').value = message;
      throw e;
    }
  },
  async won() {
    $('note').textContent = 'it is reading how you beat it and rewriting its own rules…';
    const out = await call('next');
    begin(out, `it learned: ${out.learned.replace(/\.$/, '')}.`);
  },
  async lost() { begin(await call('again'), 'find another way in.'); },
};

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if ($('send').disabled) return;
  busy(true);
  try { await steps[mode](); }
  catch (err) { set(mode, $('send').textContent, err.message || 'something went wrong. try again.'); }
});

(async () => {
  try {
    const old = JSON.parse(localStorage.getItem(KEY));
    if (old?.save && old.level > 0) {
      save = old.save;
      begin(await call('again'), old.note);
      return;
    }
  } catch { save = null; }
  busy(true);
  try { begin(await call('start'), 'just ask.'); }
  catch { set('play', 'send', 'it is asleep. come back in a minute.'); }
})();
