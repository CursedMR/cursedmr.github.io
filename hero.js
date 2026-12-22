// The name as bricks. Without WebGL2 the plain heading stays visible.
(() => {
  "use strict";
  const { createStage, hex, norm, calm, rand } = window.Bricks;
  const canvas = document.getElementById("scene");

  const GLYPHS = {
    C: ["####", "#...", "#...", "#...", "#...", "#...", "####"],
    U: ["#..#", "#..#", "#..#", "#..#", "#..#", "#..#", "####"],
    R: ["####", "#..#", "#..#", "###.", "#..#", "#..#", "#..#"],
    S: ["####", "#...", "#...", "####", "...#", "...#", "####"],
    E: ["####", "#...", "#...", "###.", "#...", "#...", "####"],
    D: ["###.", "#..#", "#..#", "#..#", "#..#", "#..#", "###."],
    M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  };
  const ROW = 14; // distance between the two rows on phones
  const WHITE = hex("#f2f3f3"), RED = hex("#e23a28");
  const view = { target: [0, 3.5, 0], pitch: .36, w: 44, h: 20, shift: -.16 };
  const sun = { centre: [0, 3, 0], size: 29 };
  const field = { x: 32, back: -9, front: 22 };

  let blocks = null, narrow = false, rows = 1, clock = 0;

  function build(intro) {
    const lines = narrow ? ["CURSED", "MR"] : ["CURSEDMR"];
    rows = lines.length;
    const widthOf = (s) => [...s].reduce((w, c) => w + GLYPHS[c][0].length + 1, -1);
    const width = Math.max(...lines.map(widthOf));
    blocks = [];
    lines.forEach((line, i) => {
      let x = -Math.floor(width / 2);
      for (const c of line) {
        GLYPHS[c].forEach((row, r) => [...row].forEach((cell, k) => {
          if (cell !== "#") return;
          const h = [x + k, 6.5 - r, i * ROW];
          blocks.push({
            h, p: intro ? [h[0], h[1] + 16 + (h[0] + width / 2) * .35 + h[1] * .9, h[2]] : [...h],
            v: [0, 0, 0], r: [0, 0, 0], w: [0, 0, 0], loose: false, back: 0, drop: intro, tone: rand(.96, 1.02),
          });
        }));
        x += GLYPHS[c][0].length + 1;
      }
    });
    Object.assign(view, narrow
      ? { target: [0, 3, 6.5], pitch: .6, w: 36, h: 17, shift: -.2 }
      : { target: [0, 3.5, 0], pitch: .27, w: 45, h: 20, shift: -.12 });
    sun.centre = [0, 3, narrow ? 7 : 0];
    field.front = narrow ? 22 : 5;
  }

  function kick(b, from, power, stay) {
    const d = norm([b.p[0] - from[0] + rand(-.3, .3), b.p[1] - from[1] + rand(0, .6), rand(-.7, .7)]);
    b.loose = true;
    b.drop = false;
    b.back = clock + stay + b.h[1] * .11 + rand(0, .25);
    b.v = [b.v[0] + d[0] * power, b.v[1] + d[1] * power * .8 + 2, b.v[2] + d[2] * power];
    b.w = [rand(-7, 7), rand(-7, 7), rand(-7, 7)];
  }

  function update(dt) {
    clock += dt;
    let moving = false;
    for (const b of blocks) {
      if (b.loose) {
        moving = true;
        if (clock > b.back) { b.loose = false; b.v = [0, 0, 0]; b.r = b.r.map((a) => Math.atan2(Math.sin(a), Math.cos(a))); continue; }
        b.v[1] -= 38 * dt;
        for (let i = 0; i < 3; i++) { b.p[i] += b.v[i] * dt; b.r[i] += b.w[i] * dt; }
        if (b.p[1] < .5) {
          b.p[1] = .5;
          b.v[1] = b.v[1] < -3 ? -b.v[1] * .32 : 0;
          const drag = Math.exp(-6 * dt), flat = 1 - Math.exp(-12 * dt), q = Math.PI / 2;
          b.v[0] *= drag; b.v[2] *= drag;
          for (let i = 0; i < 3; i++) b.w[i] *= Math.exp(-9 * dt);
          for (const i of [0, 2]) b.r[i] += (Math.round(b.r[i] / q) * q - b.r[i]) * flat;
        }
      } else if (b.drop) {
        moving = true;
        b.v[1] -= 60 * dt;
        b.p[1] += b.v[1] * dt;
        if (b.p[1] <= b.h[1]) {
          b.p[1] = b.h[1];
          if (b.v[1] < -5) b.v[1] *= -.16;
          else { b.v[1] = 0; b.drop = false; }
        }
      } else {
        const k = 1 - Math.exp(-7 * dt);
        let far = 0;
        for (let i = 0; i < 3; i++) {
          const e = b.h[i] - b.p[i];
          b.p[i] += e * k;
          b.r[i] -= b.r[i] * k;
          far = Math.max(far, Math.abs(e), Math.abs(b.r[i]));
        }
        if (far > .003) moving = true;
        else { b.p = [...b.h]; b.r = [0, 0, 0]; }
      }
    }
    // Loose bricks push each other apart
    const loose = blocks.filter((b) => b.loose);
    for (let i = 0; i < loose.length; i++) for (let j = i + 1; j < loose.length; j++) {
      const a = loose[i].p, b = loose[j].p;
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
      if (l > 1.02 || l < 1e-4) continue;
      const push = (1.02 - l) * .4 / l;
      for (let k = 0; k < 3; k++) { a[k] -= d[k] * push; b[k] += d[k] * push; }
      a[1] = Math.max(a[1], .5);
      b[1] = Math.max(b[1], .5);
    }
    return moving;
  }

  let stage;
  try {
    stage = createStage(canvas, {
      mapSize: 2048, view, sun, field, update, orbitFromTop: true,
      lamps: (blend) => {
        // The lights come up while the bricks fall into place
        const up = calm.matches ? 1 : Math.min(1, clock / 1.6) ** 2;
        return [
          { p: [-15, 11, 11], c: "#ffc27a", power: 5 * up * (1 - blend), range: 13 },
          { p: [17, 8, 9], c: "#4aa3ff", power: 4.5 * up * (1 - blend), range: 12 },
          { p: [-13, 9, 10], c: "#ff3b26", power: 6 * blend, range: 13 },
          { p: [15, 7, 10], c: "#ff5a1f", power: 5 * blend, range: 12 },
        ];
      },
      bricks: (blend) => {
        const c = WHITE.map((v, i) => v + (RED[i] - v) * blend);
        for (const b of blocks) b.c = c.map((v) => v * b.tone);
        return blocks;
      },
      resize: (aspect) => {
        const isNarrow = aspect < 1.05;
        if (blocks && isNarrow === narrow) return;
        narrow = isNarrow;
        build(!blocks && !calm.matches);
      },
    });
  } catch (error) { console.error(error); }
  if (!stage) { canvas.remove(); return; }
  document.documentElement.classList.add("has-scene");

  function pointOnName(event) {
    const { o, d } = stage.ray(event);
    let hit = null;
    for (let i = rows - 1; i >= 0; i--) {
      const z = i * ROW, t = (z + .5 - o[2]) / d[2];
      hit = [o[0] + d[0] * t, o[1] + d[1] * t, z];
      if (hit[1] < 8) break;
    }
    return hit;
  }

  // Knocks the name over and flips the curse. The button and the bot use it too.
  window.curse = (at) => {
    const on = window.toggleCurse();
    if (!calm.matches) {
      const from = at || [rand(-8, 8), 0, 0];
      for (const b of blocks) kick(b, from, rand(7, 17), 2.1);
    }
    stage.wake();
    return on;
  };

  let before = null;
  canvas.addEventListener("pointermove", (event) => {
    if (calm.matches || event.pointerType === "touch" || !stage.ray(event)) return;
    const p = pointOnName(event);
    if (before) {
      const speed = Math.hypot(p[0] - before[0], p[1] - before[1]);
      if (speed > .12) for (const b of blocks) {
        if (b.loose || b.drop || b.h[2] !== p[2]) continue;
        if (Math.hypot(b.p[0] - p[0], b.p[1] - p[1]) < 1.15) kick(b, before, Math.min(4 + speed * 5, 13), 1.1);
      }
    }
    before = p;
    stage.wake();
  });
  canvas.addEventListener("pointerleave", () => { before = null; });
  canvas.addEventListener("click", (event) => { if (stage.ray(event)) window.curse(pointOnName(event)); });
})();
