// "How it works": a small game island that gets built while you scroll.
// Every piece knows the progress (0 to 1) at which it arrives, and some leave again.
(() => {
  "use strict";
  const { createStage, hex, calm, figure } = window.Bricks;
  const section = document.querySelector(".process");
  const canvas = section.querySelector("canvas");

  // Same condition as in style.css: the scene sits above the text instead of beside it
  const stacked = matchMedia("(max-width: 800px), (max-aspect-ratio: 6/5)");

  const C = {
    line: hex("#5cb8ff"), grey: hex("#8b98a3"), grass: hex("#4f9a4a"), grass2: hex("#5aa853"), wall: hex("#f0e6d2"),
    roof: hex("#c4281c"), wood: hex("#7a4b30"), leaf: hex("#2f8a4c"), yellow: hex("#f5cd30"), orange: hex("#da8541"),
    window: hex("#ffd27a"), path: hex("#c9b48a"), blue: hex("#0d69ac"),
  };
  const parts = [];
  const add = (from, p, s, c, more) => parts.push({ from, to: 9, p, s, c, ...more });

  // 1. Idea: a glowing floor plan
  const outline = (x, z, w, d, t) => {
    const style = { flat: true, glow: true, to: .56, still: true };
    add(t, [x, .06, z - d / 2], [w, .12, .18], C.line, style);
    add(t + .01, [x, .06, z + d / 2], [w, .12, .18], C.line, style);
    add(t + .02, [x - w / 2, .06, z], [.18, .12, d], C.line, style);
    add(t + .03, [x + w / 2, .06, z], [.18, .12, d], C.line, style);
  };
  outline(0, 0, 18, 14, -.1);
  outline(-4, -2.5, 6, 4, .03);
  outline(5, -4, 3, 3, .07);
  outline(6, 1, 3, 3, .09);
  for (const [i, x] of [-2, 1.5, 5].entries()) outline(x, 4.5, 2, 2, .11 + i * .015);

  // 2. Prototype: grey blocks you can already jump on
  const rough = { flat: true, to: .56 };
  add(.24, [-4, 2, -2.5], [6, 4, 4], C.grey, rough);
  add(.28, [5, 2.5, -4], [2, 5, 2], C.grey, rough);
  add(.30, [6, 2, 1], [2, 4, 2], C.grey, rough);
  [-2, 1.5, 5].forEach((x, i) => add(.32 + i * .02, [x, (i + 1) / 2, 4.5], [2, i + 1, 2], C.grey, { ...rough, to: .6 }));

  // 3. Build: the real thing, on a base that is half a stud high
  for (let x = 0; x < 9; x++) for (let z = 0; z < 7; z++) {
    const way = z === 4 && x < 8;
    add(.5 + (x + z) * .005, [x * 2 - 8, .25, z * 2 - 6], [2, .5, 2], way ? C.path : (x + z) % 2 ? C.grass : C.grass2);
  }
  for (let y = 0; y < 4; y++) {
    const t = .59 + y * .018, h = 1 + y;
    for (const x of [-6, -4, -2]) {
      if (!(x === -4 && y < 2)) add(t, [x, h, -1], [2, 1, 1], C.wall);
      add(t, [x, h, -4], [2, 1, 1], C.wall);
    }
    for (const x of [-6.5, -1.5]) add(t + .006, [x, h, -2.5], [1, 1, 2], C.wall);
  }
  add(.665, [-4, 4.9, -2.5], [7, .8, 5], C.roof);
  add(.68, [-4, 5.7, -2.5], [7, .8, 3], C.roof);
  add(.695, [-4, 6.5, -2.5], [7, .8, 1], C.roof);
  for (const [x, z, t] of [[5, -4, .66], [6, 1, .69]]) {
    add(t, [x, 1.5, z], [1, 2, 1], C.wood);
    add(t + .012, [x, 3, z], [3, 1, 3], C.leaf);
    add(t + .024, [x, 4, z], [2, 1, 2], C.leaf);
    add(t + .036, [x, 5, z], [1, 1, 1], C.leaf);
  }
  [[-2, C.yellow], [1.5, C.orange], [5, C.roof]].forEach(([x, c], i) => add(.7 + i * .015, [x, .5 + (i + 1) / 2, 4.5], [2, i + 1, 2], c));

  // 4. Launch: lights on, players in
  for (const x of [-6, -2]) add(.8, [x, 3, -.46], [1.1, 1, .12], C.window, { flat: true, glow: true, still: true });
  add(.82, [5, 4.3, 4.5], [.8, .8, .3], C.yellow, { flat: true, glow: true });
  add(.79, [1, 3.5, -4.5], [.35, 6, .35], C.wall, { flat: true });
  add(.81, [2.4, 5.7, -4.5], [2.6, 1.5, .2], C.line, { flat: true, glow: true });
  const PLAYERS = [
    { from: .36, at: [1, 0, 1.6], shirt: C.blue, hop: 0 },
    { from: .84, at: [-4, .5, 1.7], shirt: C.roof, hop: 1.1 },
    { from: .87, at: [3.6, .5, -1], shirt: C.leaf, hop: 2.3 },
    { from: .9, at: [-7, .5, 4.6], shirt: C.orange, hop: 3.4 },
  ];

  const ease = (t) => { const x = Math.max(0, Math.min(1, t)); return 1 - (1 - x) ** 3; };
  const view = { target: [0, 2.5, 0], pitch: .42, yaw: 0, w: 27, h: 19, shift: 0 };
  let goal = 0, now = 0, clock = 0;

  let stage = null;
  try {
    stage = createStage(canvas, {
      view, mapSize: 2048,
      sun: { centre: [0, 2, 0], size: 17 }, field: { x: 26, back: -12, front: 12 },
      resize: () => {
        // On wide screens the text sits on the left, so the island moves right
        const wide = !stacked.matches;
        view.target = wide ? [-7.5, 2.8, 0] : [0, 2.5, 0];
        view.w = wide ? 40 : 25;
        view.h = wide ? 23 : 18;
      },
      lamps: () => {
        const lights = ease((now - .78) / .14);
        return [
          { p: [-8, 9, 9], c: "#79bdff", power: 4 * (1 - lights * .7), range: 11 },
          { p: [-4, 4, 3], c: "#ffb14a", power: 5 * lights, range: 7 },
          { p: [6, 8, 7], c: "#ffd9a0", power: 1.5 + 3.5 * lights, range: 10 },
        ];
      },
      update(dt) {
        const d = goal - now;
        now = calm.matches || Math.abs(d) < .0005 ? goal : now + d * (1 - Math.exp(-9 * dt));
        view.yaw = calm.matches ? 0 : .45 - now * .75;
        const party = now > .84 && !calm.matches;
        if (party) clock += dt;
        return now !== goal || party;
      },
      bricks() {
        const list = [];
        for (const b of parts) {
          const e = Math.min(ease((now - b.from) / .07), 1 - ease((now - b.to) / .04));
          if (e < .03) continue;
          if (b.still) list.push({ ...b, s: [b.s[0] > .2 ? b.s[0] * e : b.s[0], b.s[1], b.s[2] > .2 ? b.s[2] * e : b.s[2]] });
          else list.push(e > .999 ? b : { ...b, p: [b.p[0], b.p[1] + (1 - e) * 7, b.p[2]], s: b.s.map((v) => v * e) });
        }
        for (const { from, at, shirt, hop } of PLAYERS) {
          const e = ease((now - from) / .06);
          if (e < .03) continue;
          const base = Math.max(at[1], ease((now - .53) / .05) * .5);
          const jump = now > .84 ? Math.abs(Math.sin(clock * 3.2 + hop)) * 1.3 * ease((now - .84) / .05) : 0;
          // Players are half size so the island feels like a place
          const small = figure([0, 0, 0], 0, shirt, jump > .5).map((b) => ({
            ...b, flat: true, s: b.s.map((v) => v * .5),
            p: [at[0] + b.p[0] * .5, base + b.p[1] * .5 + jump + (1 - e) * 9, at[2] + b.p[2] * .5],
          }));
          list.push(...small);
        }
        return list;
      },
    });
  } catch (error) { console.error(error); }
  if (!stage) { canvas.remove(); section.classList.add("plain"); return; }

  const steps = [...section.querySelectorAll("li")];
  function track() {
    // Progress follows the text: each step's stretch of the build ends when its text is centred
    const middle = innerHeight * (stacked.matches ? .72 : .5);
    const centres = steps.map((li) => { const b = li.firstElementChild.getBoundingClientRect(); return b.top + b.height / 2; });
    const marks = [.18, .46, .78, 1];
    let p = marks[0] * (1 - Math.max(0, Math.min(1, (centres[0] - middle) / innerHeight)));
    for (let i = 1; i < centres.length; i++) {
      const t = (middle - centres[i - 1]) / (centres[i] - centres[i - 1]);
      if (t > 0) p = marks[i - 1] + (marks[i] - marks[i - 1]) * Math.min(1, t * 1.15);
    }
    goal = calm.matches ? marks.reduce((a, m) => (p >= m - .12 ? m : a), marks[0]) : p;
    stage.wake();
  }
  addEventListener("scroll", track, { passive: true });
  addEventListener("resize", track);
  track();
})();
