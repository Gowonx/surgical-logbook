// The pictures on the Progress overview. Each badge on the way to the target has its own, and every case sews one stitch of it.
// # main thread, o second thread. The first steps have small pictures and the later ones large. A picture has as many stitches
// as its step has cases: when they do not match, plain lines of stitches under and over it make up the number.
const STITCHED = {
  five: `.#.
#o#
.#.`,
  fiveX: `o.o
.#.
o.o`,
  drop10: `..#..
.###.
.#o#.
.###.`,
  s10: `.###
#...
.oo.
...#
###.`,
  thread15: `......#
.....#.
....#..
...#...
oo#....
o.o....
.o..oo.
..oo..o`,
  heart25: `.##.##.
#o#####
.o####.
.#####.
..###..
...#...`,
  bone50: `........##...
.......####..
.......#####.
........#####
.......###.##
......##o....
.....##o.....
....##o......
.##.#o#......
#####........
.####........
..####.......
...##........`,
  eye50: `....#####....
..##.....##..
.#..ooooo..#.
#..oo###oo..#
#..oo###oo..#
.#..ooooo..#.
..##.....##..
....#####....`,
  tooth50: `.###.###.
#########
##o######
##o######
.#######.
.###.###.
.##...##.`,
  spine: `##..#####..##
.###########.
....ooooo....
##..#####..##
.###########.
....ooooo....
##..#####..##
.###########.
....ooooo....
##..#####..##
.###########.
....ooooo....`,
  vessel: `####.........####
.####.......####.
..####.ooo.####..
...###ooooo###...
....#ooooooo#....
....#ooooooo#....
....##ooooo##....
.....###o###.....
......#####......
......#####......
......#####......
......#####......
......#####......
.......###.......`,
  neuron: `.##....#....##...
..##...#...##....
#..##..#..##..##.
.##.#######.##...
...####o####.....
#####ooooo#####..
...####o####.....
..#.#######.##...
.#.....##.....#..
##.....#oo.....##
.........ooo.....
...........##..##
............#oo..
.............###.
...........##...##`,
  brain: `....########.....
..####.#...###...
.##..###..#..##..
.#..#....##...##.
##..#..#...##..#.
#..##.##.#..#..##
#.....#..##.#...#
##.###..##....###
.####.###..#####.
......####ooooo..
.......##oooooo..
.......##.ooo....
.......##........
.......##........`,
  gut: `.###########.
#############
##.........##
##.ooooooo.##
##.......o.##
##.ooooooo.##
##.o.......##
##.ooooooo.##
##.......o.##
##..oooooo.##
##.........##
##......#####
........###..`,
};
// Pictures by how many stitches they have, and the hundreds that lead up to the last one, which is the person's own field.
const BYSIZE = [[50, ['bone50', 'eye50', 'tooth50']], [25, ['heart25']], [15, ['thread15']], [10, ['drop10', 's10']], [5, ['five', 'fiveX']]];
const LEADUP = { brain: ['spine', 'vessel', 'neuron'], bone: ['hand', 'spine', 'vessel'], gut: ['hand', 'kidney', 'lungs'], heart: ['vessel', 'lungs', 'hand'], lungs: ['heart', 'hand', 'vessel'], kidney: ['hand', 'drop', 'gut'], eye: ['hand', 'neuron', 'vessel'], tooth: ['hand', 'bone', 'vessel'], baby: ['heart', 'hand', 'drop'], vessel: ['heart', 'hand', 'kidney'], wound: ['hand', 'vessel', 'heart'], drop: ['heart', 'vessel', 'kidney'] };
let sewAt = null; // the step whose picture is open, or null for the one being sewn

const threadsOf = (art) => art.split('\n').flatMap((r, y) => [...r].flatMap((k, x) => (k === '.' ? [] : [[x, y, k]])));
// A drawing with too many stitches is opened up inside, every other stitch first.
function loosen(l, n) {
  if (l.length <= n) return l;
  const has = new Set(l.map(([x, y]) => `${x},${y}`)), mid = Math.max(...l.map((c) => c[0])) / 2, inside = ([x, y, k]) => k === '#' && [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => has.has(`${x + a},${y + b}`)));
  const cut = new Set(l.filter(inside).sort((a, b) => (a[0] + a[1]) % 2 - (b[0] + b[1]) % 2 || a[1] - b[1] || Math.abs(a[0] - mid) - Math.abs(b[0] - mid)).slice(0, l.length - n));
  return l.filter((c) => !cut.has(c));
}
// The picture for a number of stitches: { w, h, list: [[x, y, thread]] }, from the first stitch to the last.
const drawn = new Map();
function pictureFor(name, n) {
  const key = `${name} ${n}`; if (drawn.has(key)) return drawn.get(key);
  let l = name ? loosen(threadsOf(STITCHED[name] || MOTIF[name]), n) : [], w = l.length ? Math.max(...l.map((c) => c[0])) + 1 : 0, top = 0, bottom = l.length ? Math.max(...l.map((c) => c[1])) : -1.4, rest = n - l.length;
  const wide = Math.max(w, 15), mid = (w - 1) / 2;
  for (let under = true; rest > 0; under = !under) { const k = Math.min(rest, wide), y = under ? (bottom += 1.4) : (top -= 1.4); for (let i = 0; i < k; i++) l.push([mid - (k - 1) / 2 + i, y, 'h']); rest -= k; }
  const left = Math.min(...l.map((c) => c[0]));
  l = l.map(([x, y, k]) => [x - left, y - top, k]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const out = { w: Math.max(...l.map((c) => c[0])) + 1, h: Math.max(...l.map((c) => c[1])) + 1, list: l };
  drawn.set(key, out); return out;
}
// The line of badges being sewn, also before the first case.
function sewLine() {
  const t = tracks()[0], c = course();
  return t && ['course', 'all'].includes(t.key) ? t : { key: '', steps: c ? stepsTo(c.n) : [10, 25, 50, 100, 250, 500], total: 0, before: 0, list: [], end: c?.n };
}
// One picture for each step: { from, n, each, pic, sewn }. "each" is how many cases one stitch stands for, more than one only in very long steps.
function pictures(t) {
  const spec = specOf(me.field) || specOf(me.rotation), own = LEADUP[NEXTBEST[spec]] ? NEXTBEST[spec] : 'heart', used = {}, big = t.steps.map((n, i) => n - (t.steps[i - 1] || 0) >= 100), hundreds = big.filter(Boolean).length, lead = [...LEADUP[own]].slice(0, Math.max(0, hundreds - 1)).concat(own); let k = 0;
  return t.steps.map((n, i) => {
    const from = t.steps[i - 1] || 0, gap = n - from, each = Math.max(1, Math.ceil(gap / 160)), size = Math.ceil(gap / each);
    const set = BYSIZE.find(([m]) => m <= size), name = size >= 100 ? lead[k++ % lead.length] : set ? set[1][(used[set[0]] = (used[set[0]] ?? -1) + 1) % set[1].length] : '';
    return { from, n, each, pic: pictureFor(name, size), sewn: Math.min(size, Math.max(0, Math.floor((t.total - from) / each))) };
  });
}
const picSvg = (p, px, cls = '') => { const x = (l) => l.map(([a, b]) => `M${(a + .17).toFixed(2)} ${(b + .17).toFixed(2)}l.66 .66m0-.66l-.66 .66`).join(''), on = p.pic.list.slice(0, p.sewn), off = p.pic.list.slice(p.sewn); return `<svg class="sewpic ${cls}" viewBox="0 0 ${p.pic.w} ${p.pic.h.toFixed(1)}" width="${(p.pic.w * px).toFixed(1)}" height="${(p.pic.h * px).toFixed(1)}" aria-hidden="true">${['#', 'o', 'h'].map((k) => `<path class="t${k === '#' ? 'a' : k}" d="${x(on.filter((c) => c[2] === k))}"/>`).join('')}${px < 5 ? `<path class="hole" d="${x(off)}"/>` : off.map(([a, b]) => `<circle cx="${a + .5}" cy="${(b + .5).toFixed(1)}" r=".13"/>`).join('')}</svg>`; };
function pictureNow() {
  const t = sewLine(), all = pictures(t), now = all.findIndex((p) => t.total < p.n), cur = now < 0 ? all.length - 1 : now, at = sewAt !== null && all[sewAt] ? sewAt : cur, p = all[at], c = p.n <= t.total && caseOf(t, p.n), left = p.n - t.total;
  const says = p.n <= t.total ? `<b>Finished</b><span>${c ? nice(c.date) : 'Before you used this app'}</span>` : at === cur ? `<b>${left} ${left === 1 ? 'case' : 'cases'} to go</b><span>Finish this picture to earn your ${p.n} badge</span>` : `<b>Your ${p.n} badge</b><span>Starts after ${p.from} cases</span>`;
  return `<div class="sewing">${picSvg(p, Math.min(20, 196 / p.pic.w, 178 / p.pic.h))}<p>${says}</p></div>
    <div class="pics" id="pics" role="group" aria-label="The picture of each badge">${all.map((q, i) => `<button data-pic="${i}" aria-pressed="${i === at}" aria-label="${q.n} badge, ${q.n <= t.total ? 'finished' : i === cur ? 'being sewn' : 'not started'}"><i>${picSvg(q, Math.min(4, 30 / Math.max(q.pic.w, q.pic.h)), 'mini')}</i>${q.n}</button>`).join('')}</div>
    <p class="each">One stitch is ${p.each > 1 ? `${p.each} cases` : 'one case'}.</p>`;
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-pic]'); if (b) { sewAt = +b.dataset.pic; inPlace(`[data-pic="${sewAt}"]`); } });
