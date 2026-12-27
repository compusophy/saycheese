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

/* the flower grows when it comes into view, one beat for every message. the pointer turns it */
new IntersectionObserver(async ([seen], once) => {
  if (!seen.isIntersecting) return;
  once.disconnect();
  const box = $('#flower'), names = [...box.querySelectorAll('i')], [{ flower }, { levels }] = await Promise.all([import('/flower.js'), load()]), draw = flower(box.querySelector('canvas'), levels, { size: .84 });
  if (!draw) return box.classList.add('still');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, born = performance.now(), ease = (u) => (u > 1 ? 1 : u * u * (3 - 2 * u));
  let lean = still ? 0 : 1, want = still ? 0 : null, on = true;
  const frame = (now) => {
    const s = Math.max(0, now - born) / 1000, beat = s / .8, grow = still ? 8 : Math.min(8, Math.floor(beat) + ease((beat % 1) * 1.7));
    lean += ((want ?? .35 + .65 * Math.exp(-s / 4) + .15 * Math.cos(s / 3)) - lean) * .05;   // it unwinds while it grows, and never stands quite straight: lines on top of each other flicker
    draw(grow, lean);
    names.forEach((n, level) => { const [x, y] = draw.end(level, grow, lean); n.style.transform = `translate(${x * box.clientWidth}px, ${y * box.clientHeight}px)`; });
    if (on && !still) requestAnimationFrame(frame);
  };
  box.classList.add('on');
  frame(performance.now());
  if (still) { addEventListener('resize', () => frame(performance.now())); return; }
  box.addEventListener('pointermove', (e) => { const b = box.getBoundingClientRect(); want = ((e.clientX - b.left) / b.width - .5) * 3; });
  box.addEventListener('pointerleave', () => { want = null; });
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) requestAnimationFrame(frame); }).observe(box);
}, { threshold: .25 }).observe($('#flower'));
