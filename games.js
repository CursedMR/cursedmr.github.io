// Playable miniatures. Each returns stage options plus its actions.
(() => {
  "use strict";
  const { createStage, hex, rotate, calm, rand } = window.Bricks;
  const C = {
    white: hex("#f2f3f3"), red: hex("#c4281c"), yellow: hex("#f5cd30"), blue: hex("#0d69ac"),
    green: hex("#4b974b"), navy: hex("#1b2a35"), steel: hex("#5d6e7b"), grey: hex("#a3a2a5"), brown: hex("#69402b"), orange: hex("#da8541"),
  };
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  // Blocky figure, 5 studs tall. "at" is the point between the feet.
  function figure(at, tilt, shirt, armsUp) {
    const arm = armsUp ? 4.5 : 3;
    return [
      [[-.5, 1, 0], [1, 2, 1], C.blue], [[.5, 1, 0], [1, 2, 1], C.blue],
      [[0, 3, 0], [2, 2, 1], shirt],
      [[-1.5, arm, 0], [1, 2, 1], C.yellow], [[1.5, arm, 0], [1, 2, 1], C.yellow],
      [[0, 4.6, 0], [1.2, 1.2, 1.2], C.yellow, true],
      [[-.25, 4.75, .6], [.2, .3, .1], C.navy], [[.25, 4.75, .6], [.2, .3, .1], C.navy],
      [[0, 4.35, .6], [.55, .14, .1], C.navy],
    ].map(([o, s, c, stud]) => {
      const q = rotate(o, [0, 0, tilt]);
      return { p: [at[0] + q[0], at[1] + q[1], at[2] + q[2]], r: [0, 0, tilt], s, c, flat: !stud };
    });
  }

  window.Bricks.figure = figure;

  function swing(ui) {
    const PIVOT = 17, ROPE = 8.3, HANDS = 5.7, ARM = ROPE + HANDS / 2, G = 34;
    const view = { target: [4, 8, 0], pitch: .2, w: 46, h: 27, shift: -.16 };
    let a = -1.15, w = 0, mode = "swing", pos = [0, 0], vel = [0, 0], tilt = 0, wait = 0, best = 0;
    let started = !calm.matches;
    const set = [
      { p: [0, 9, -4], s: [2, 18, 2], c: C.white },
      { p: [0, 17.5, -1.5], s: [1, 1, 5], c: C.red },
      ...[[5, C.yellow], [10, C.orange], [15, C.red]].map(([x, c]) => ({ p: [x, .15, 0], s: [1, .3, 9], c, glow: true })),
    ];
    return {
      view, mapSize: 2048,
      lamps: () => [
        { p: [6, 13, 9], c: "#a9cfff", power: 4.5, range: 12 },
        { p: [-9, 8, 7], c: "#ff7a4a", power: 3, range: 8 },
      ],
      sun: { centre: [4, 6, 0], size: 28 }, field: { x: 36, cx: 4, back: -9, front: 8 },
      resize: (aspect) => { Object.assign(view, aspect < 1.2 ? { w: 36, shift: 0 } : { w: 46, shift: -.16 }); },
      update(dt) {
        if (!started) return false;
        if (mode === "swing") {
          w -= (G / ARM) * Math.sin(a) * dt;
          a += w * dt;
          tilt = a;
        } else if (mode === "fly") {
          vel[1] -= G * dt;
          pos = [pos[0] + vel[0] * dt, pos[1] + vel[1] * dt];
          tilt *= Math.exp(-2.5 * dt);
          if (pos[1] <= 3) {
            pos[1] = 3; tilt = 0; mode = "land"; wait = 1.5;
            const d = Math.round(pos[0]);
            best = Math.max(best, d);
            ui.out.textContent = d > 0 ? `${plural(d, "stud")}. Best: ${best}` : `Wrong way. Best: ${best}`;
          }
        } else if ((wait -= dt) <= 0) { mode = "swing"; a = -1.15; w = 0; }
        return true;
      },
      bricks() {
        const list = [...set];
        const end = mode === "swing" ? a : 0;
        list.push({ p: [Math.sin(end) * ROPE / 2, PIVOT - Math.cos(end) * ROPE / 2, 0], r: [0, 0, end], s: [.25, ROPE, .25], c: C.white, flat: true });
        if (mode === "swing") {
          const r = ROPE + HANDS;
          list.push({ p: [Math.sin(a) * ROPE, PIVOT - Math.cos(a) * ROPE, 0], r: [0, 0, a], s: [4.4, .35, .35], c: C.white, flat: true });
          list.push(...figure([Math.sin(a) * r, PIVOT - Math.cos(a) * r, 0], a, C.red, true));
        } else {
          const o = rotate([0, -3, 0], [0, 0, tilt]);
          list.push(...figure([pos[0] + o[0], pos[1] + o[1], 0], tilt, C.red, mode === "fly"));
        }
        return list;
      },
      main() {
        if (!started) { started = true; return; }
        if (mode !== "swing") return;
        pos = [Math.sin(a) * ARM, PIVOT - Math.cos(a) * ARM];
        vel = [Math.cos(a) * w * ARM, Math.sin(a) * w * ARM];
        mode = "fly";
      },
    };
  }

  function clicker(ui) {
    const PRICE = 15, MAX = 8;
    const colours = [C.red, C.blue, C.white, C.green, C.orange];
    let count = 0, autos = 0, press = 0, timer = 0, next = 0;
    const pops = [];
    const show = () => {
      ui.out.textContent = plural(count, "brick") + (autos ? `, +${autos} per second` : "");
      ui.buy.textContent = autos >= MAX ? "All auto clickers bought" : `Buy auto clicker (${PRICE})`;
      ui.buy.disabled = autos >= MAX || count < PRICE;
    };
    const click = () => {
      count++;
      press = 1;
      if (!calm.matches) {
        const turn = rand(0, Math.PI * 2), out = rand(5, 9);
        pops[next++ % 70] = {
          p: [0, 3, 0], v: [Math.cos(turn) * out, rand(13, 19), Math.sin(turn) * out],
          r: [0, 0, 0], w: [rand(-6, 6), rand(-6, 6), rand(-6, 6)], c: colours[next % colours.length],
        };
      }
      show();
    };
    show();
    return {
      lamps: () => [
        { p: [-6, 9, 7], c: "#ffb52e", power: 7, range: 9 },
        { p: [8, 5, -4], c: "#ff5a3c", power: 3, range: 7 },
      ],
      view: { target: [0, 2.5, 0], pitch: .5, w: 25, h: 19, shift: 0 },
      sun: { centre: [0, 2, 0], size: 20 }, field: { x: 22, back: -10, front: 9 },
      update(dt) {
        let busy = press > .01 || autos > 0;
        press *= Math.exp(-11 * dt);
        if (autos) {
          timer += dt * autos;
          while (timer >= 1) { timer--; click(); }
        }
        for (const b of pops) {
          if (b.rest) continue;
          busy = true;
          b.v[1] -= 40 * dt;
          for (let i = 0; i < 3; i++) { b.p[i] += b.v[i] * dt; b.r[i] += b.w[i] * dt; }
          if (b.p[1] < .5) {
            b.p[1] = .5;
            if (b.v[1] < -4) { b.v[1] *= -.35; b.v[0] *= .6; b.v[2] *= .6; b.w = b.w.map((x) => x * .5); }
            else { b.r[0] = 0; b.r[2] = 0; b.rest = true; }
          }
        }
        return busy;
      },
      bricks() {
        const list = [
          { p: [0, .5, 0], s: [6, 1, 6], c: C.steel },
          { p: [0, 1.75 - press * .6, 0], s: [4, 1.5, 4], c: C.red },
        ];
        for (let i = 0; i < autos; i++) {
          const t = (i / MAX) * Math.PI * 2 + .4;
          list.push({ p: [Math.cos(t) * 5.5, 1 + press * .5, Math.sin(t) * 5.5], s: [1, 2, 1], r: [0, -t, 0], c: C.white });
        }
        return list.concat(pops);
      },
      main: click,
      buy() { if (count >= PRICE && autos < MAX) { count -= PRICE; autos++; show(); } },
    };
  }

  function farm(ui) {
    const SPOTS = [];
    for (const z of [0, -5, 5]) for (const x of [-2.5, 2.5, -7.5, 7.5]) SPOTS.push([x, z]);
    const TIME = 4, LAND = hex("#3d5a38");
    let coins = 0;
    const plots = [{ g: .9 }, { g: .5 }, { g: .1 }];
    const price = () => plots.length - 1;
    const show = () => {
      ui.out.textContent = `${plural(coins, "coin")}, ${plural(plots.length, "plot")}`;
      const full = plots.length >= SPOTS.length;
      ui.buy.textContent = full ? "Farm complete" : `Buy a plot (${price()})`;
      ui.buy.disabled = full || coins < price();
    };
    const cut = (plot) => {
      if (!plot || plot.g < 1) return;
      plot.g = 0;
      coins++;
      show();
    };
    show();
    return {
      lamps: () => [
        { p: [-6, 9, 7], c: "#a6e05a", power: 6, range: 9 },
        { p: [8, 6, 3], c: "#ffc84a", power: 4, range: 7 },
      ],
      view: { target: [0, .5, 0], pitch: .68, w: 25, h: 19, shift: 0 },
      sun: { centre: [0, 1, 0], size: 17 }, field: { x: 22, back: -10, front: 10 },
      update(dt) {
        let busy = false;
        for (const p of plots) if (p.g < 1) { p.g = Math.min(1, p.g + dt / TIME); busy = true; }
        return busy;
      },
      bricks() {
        // Free land: flat tiles that show where the farm can grow
        const list = SPOTS.slice(plots.length).map(([x, z]) => ({ p: [x, .13, z], s: [4, .26, 4], c: LAND }));
        plots.forEach((plot, i) => {
          const [x, z] = SPOTS[i], h = .3 + plot.g * 1.7, ripe = plot.g >= 1;
          list.push({ p: [x, .25, z], s: [4, .5, 4], c: C.brown, flat: true });
          for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            list.push({ p: [x + dx, .5 + h / 2, z + dz], s: [.6, h, .6], c: C.green, flat: true });
            if (ripe) list.push({ p: [x + dx, 2.9, z + dz], s: [1.1, .9, 1.1], c: C.yellow, glow: true });
          }
        });
        return list;
      },
      main(hit) {
        if (!hit) { plots.forEach(cut); return; }
        // Aim at crop height, the plots are easier to hit that way
        const t = (1.2 - hit.o[1]) / hit.d[1], x = hit.o[0] + hit.d[0] * t, z = hit.o[2] + hit.d[2] * t;
        cut(plots.find((_, i) => Math.abs(SPOTS[i][0] - x) < 2.5 && Math.abs(SPOTS[i][1] - z) < 2.5));
      },
      buy() {
        if (coins < price() || plots.length >= SPOTS.length) return;
        coins -= price();
        plots.push({ g: 0 });
        show();
      },
    };
  }

  function plusone(ui) {
    const WALLS = [3, 6, 9, 12, 15], colours = [C.yellow, C.orange, C.blue, C.green, C.white];
    let power = 0, timer = 0, level = 0, t = -1, clears = false, height = 0, rest = 0, drop = 0;
    let started = !calm.matches;
    const reach = () => 1 + power * .6;
    const show = (note) => { ui.out.textContent = note || `Jump +${power}, wall ${level + 1} of ${WALLS.length}`; };
    const view = { target: [0, 5, 0], pitch: .22, w: 24, h: 19, shift: -.16 };
    return {
      view, mapSize: 2048,
      lamps: () => [
        { p: [-10, 9, 9], c: "#ffb9a8", power: 4, range: 11 },
        { p: [9, WALLS[level] + 3, 6], c: "#b56bff", power: 5, range: 10 },
      ],
      sun: { centre: [0, 7, 0], size: 25 }, field: { x: 36, back: -9, front: 8 },
      resize: (aspect) => { view.shift = aspect < 1.2 ? 0 : -.16; },
      update(dt) {
        if (!started) return false;
        if (rest <= 0 && (timer += dt) >= 1) { timer--; power++; if (t < 0) show(); }
        drop = Math.max(0, drop - dt * 3);
        // The camera backs off as the walls get taller
        view.h += (WALLS[level] * 1.3 + 15 - view.h) * (1 - Math.exp(-3 * dt));
        view.target[1] = view.h * .32;
        if (t >= 0) {
          t += dt / (.7 + height * .03);
          if (t >= 1) {
            t = -1;
            if (clears) {
              rest = 1;
              show(level === WALLS.length - 1 ? "All five walls cleared!" : "Cleared!");
            } else show(`Too low at +${power}. Wait a bit longer.`);
          }
        } else if (rest > 0 && (rest -= dt) <= 0) {
          level++;
          if (level === WALLS.length) { level = 0; power = 0; }
          timer = 0; drop = 1;
          show();
        }
        return true;
      },
      bricks() {
        const list = [], tall = WALLS[level];
        for (let y = 0; y < tall; y++) list.push({ p: [0, y + .5 + drop * drop * 18, 0], s: [1, 1, 7], c: colours[level] });
        let x = -6.5, y = 0;
        if (t >= 0) {
          y = 4 * height * t * (1 - t);
          x = clears ? -6.5 + 13 * t : -6.5 + 4 * Math.sin(t * Math.PI);
        } else if (rest > 0) x = 6.5;
        return list.concat(figure([x, y, 0], 0, C.white, t >= 0));
      },
      main() {
        if (!started) { started = true; return; }
        if (t >= 0 || rest > 0) return;
        height = reach();
        clears = height > WALLS[level] + .5;
        // Enough air to get over, but never out of the frame
        if (clears) height = Math.min(Math.max(height, WALLS[level] * 1.15 + 1), WALLS[level] * 1.15 + 2);
        t = 0;
      },
    };
  }

  // The three Krypta bots. They watch the pointer and hop when clicked.
  function robots() {
    const CREW = [hex("#f5b82e"), hex("#2f8fd6"), hex("#1fb574")];
    const GLOW = ["#ffb52e", "#3f9dff", "#2ee596"];
    const view = { target: [0, 4, 0], pitch: .16, w: 27, h: 13, shift: 0 };
    const crew = CREW.map((c) => ({ c, hop: 0, yaw: 0, pitch: 0 }));
    let gap = 9, aim = null;
    const place = (i) => (i - 1) * gap;
    return {
      view, mapSize: 2048,
      sun: { centre: [0, 3, 0], size: 26 }, field: { x: 34, back: -7, front: 7 },
      resize: (aspect) => { gap = Math.max(view.w, view.h * aspect) / 3 * .97; },
      lamps: () => GLOW.map((c, i) => ({ p: [place(i) + 1.5, 8.5, 6], c, power: 5, range: 6 })),
      point: (p) => { aim = p; },
      update(dt) {
        let busy = false;
        crew.forEach((bot, i) => {
          if (bot.hop > 0) { bot.hop = Math.max(0, bot.hop - dt * 1.5); busy = true; }
          if (!aim) return;
          const yaw = Math.atan2(aim[0] - place(i), 9), pitch = Math.atan2(5.8 - aim[1], 9);
          const k = 1 - Math.exp(-7 * dt);
          bot.yaw += (yaw - bot.yaw) * k;
          bot.pitch += (pitch - bot.pitch) * k;
          if (Math.abs(yaw - bot.yaw) + Math.abs(pitch - bot.pitch) > .002) busy = true;
        });
        return busy;
      },
      bricks() {
        const list = [];
        crew.forEach(({ c, hop, yaw, pitch }, i) => {
          const t = 1 - hop, up = hop ? Math.abs(Math.sin(t * Math.PI * 2)) * 2.6 * hop : 0, x = place(i);
          const add = (p, s, colour, more) => list.push({ p: [x + p[0], p[1] + up, p[2]], s, c: colour, flat: true, ...more });
          for (const side of [-1, 1]) {
            add([side * .9, .6, 0], [1.2, 1.2, 1.8], C.steel);
            const lift = hop ? Math.sin(t * Math.PI) * 2.4 : 0;
            const arm = rotate([0, -.9, 0], [0, 0, side * lift]);
            add([side * 2.4 + arm[0], 3.7 + arm[1], 0], [.9, 2.4, 1], C.steel, { r: [0, 0, side * lift] });
          }
          add([0, 2.5, 0], [3.8, 2.6, 2], c, { flat: false });
          add([0, 2.7, 1.03], [1.6, .8, .12], c, { glow: true });
          // The head turns as one piece around the neck
          const turn = [pitch, yaw, 0];
          const head = (p, s, colour, more) => {
            const q = rotate(p, turn);
            add([q[0], 3.95 + q[1], q[2]], s, colour, { r: turn, ...more });
          };
          head([0, 1.2, 0], [3.4, 2.3, 2.4], c);
          head([0, 1.2, 1.2], [2.8, 1.5, .16], C.navy);
          for (const side of [-1, 1]) head([side * .65, 1.25, 1.32], [.55, .6, .12], C.white, { glow: true });
          head([0, 2.8, 0], [.22, 1, .22], C.steel);
          head([0, 3.45, 0], [.6, .6, .6], c, { glow: true });
        });
        return list;
      },
      main(hit) {
        if (!hit || calm.matches) return;
        const t = -hit.o[2] / hit.d[2], x = hit.o[0] + hit.d[0] * t;
        const bot = crew.find((_, i) => Math.abs(place(i) - x) < 3.4);
        if (bot && !bot.hop) bot.hop = 1;
      },
    };
  }

  const GAMES = { swing, clicker, farm, plusone, robots };

  function start(card) {
    const canvas = card.querySelector("canvas");
    const ui = {
      out: card.querySelector("output"),
      main: card.querySelector('[data-act="main"]'),
      buy: card.querySelector('[data-act="buy"]'),
    };
    const game = GAMES[card.dataset.game](ui);
    let stage = null;
    try { stage = createStage(canvas, game); } catch (error) { console.error(error); }
    if (!stage) { canvas.remove(); card.querySelector(".play")?.remove(); return; }
    if (ui.main) ui.main.addEventListener("click", () => { game.main(); stage.wake(); });
    if (ui.buy) ui.buy.addEventListener("click", () => { game.buy(); stage.wake(); });
    canvas.addEventListener("click", (event) => { game.main(stage.ray(event)); stage.wake(); });
  }

  // Set each scene up shortly before it scrolls into view
  const near = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) { near.unobserve(entry.target); start(entry.target); }
  }, { rootMargin: "400px" });
  document.querySelectorAll("[data-game]").forEach((card) => near.observe(card));
})();
