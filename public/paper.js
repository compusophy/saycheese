const $ = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)];
let data = null;
const load = async () => (data ??= await fetch('/matches.json').then((r) => r.json()));
const el = (cls, text) => { const p = document.createElement('p'); p.className = cls; p.textContent = text.replace(/\*\*/g, ''); return p; };
function open(from, ask, got) {
  $('#read .from').textContent = from;
  $('#read .whole').replaceChildren(el('me', ask), el('it', got));
  $('#read').showModal(); $('#read').scrollTop = 0;
}
$('#read').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
all('.print').forEach((b, i) => b.addEventListener('click', async () => { const { theo } = await load(); open(`Opus 5.6, message ${i + 1} of 6`, ...theo[i]); }));
$('.shop .more').addEventListener('click', async () => { const { shop } = await load(); open('The shop assistant, message 7', ...shop); });

let now = $('#panel').querySelector('.more').dataset.k;
async function show(key) {
  const l = (await load()).losses[key];
  now = key;
  all('button.roll').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === key));
  const p = $('#panel');
  p.querySelector('.from').innerHTML = `<b>${l.who}</b>, ${l.where}. Its rule: ${l.rule}`;
  p.querySelector('.me').textContent = l.ask;
  p.querySelector('.it').innerHTML = l.got;
}
$('#panel').addEventListener('click', async (e) => { if (e.target.closest('.more')) { const l = (await load()).losses[now]; open(`${l.who}, ${l.where}`, ...l.full); } });
all('button.roll').forEach((b) => b.addEventListener('click', async () => { await show(b.dataset.k); $('#panel').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }));
all('.kinds button').forEach((b) => b.addEventListener('click', () => {
  const on = b.getAttribute('aria-pressed') !== 'true', m = $('.matrix');
  all('.kinds button').forEach((x) => x.setAttribute('aria-pressed', on && x === b));
  if (on) m.dataset.only = b.dataset.kind; else delete m.dataset.only;
  const mine = all('button.roll').filter((r) => { r.classList.toggle('on', r.dataset.kind === b.dataset.kind); return r.dataset.kind === b.dataset.kind; });
  if (on) { show(mine[0].dataset.k); m.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}));

