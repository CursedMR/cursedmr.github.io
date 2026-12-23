// Small WebGL2 brick renderer, no library. One stage per canvas.
// A brick: { p: centre, r: rotation, s: size, c: colour, flat: no studs, glow: lights itself }
(() => {
  "use strict";

  const TAN = Math.tan((24 * Math.PI) / 360);
  const FLOATS = 12;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const linear = (h) => hex(h).map((v) => v ** 2.2);
  const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o;
  };
  const look = (eye, target) => {
    const f = norm(sub(target, eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
    return { f, r, u, m: [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1] };
  };
  // Same order as in the shader: Ry * Rx * Rz
  const rotate = (v, a) => {
    let [x, y, z] = v, s = Math.sin(a[2]), c = Math.cos(a[2]);
    [x, y] = [c * x - s * y, s * x + c * y];
    s = Math.sin(a[0]); c = Math.cos(a[0]);
    [y, z] = [c * y - s * z, s * y + c * z];
    s = Math.sin(a[1]); c = Math.cos(a[1]);
    return [c * x + s * z, y, c * z - s * x];
  };

  const SUN = norm([-.5, .85, .62]);

  const HEAD = `#version 300 es
  precision highp float; precision highp sampler2DShadow;`;
  const VS = `${HEAD}
  layout(location=0) in vec3 pos; layout(location=1) in vec3 nor;
  layout(location=2) in vec3 off; layout(location=3) in vec3 rot;
  layout(location=4) in vec3 size; layout(location=5) in vec3 col;
  uniform mat4 uView, uLight; uniform float uMirror;
  out vec3 vW, vN, vC; out vec4 vS;
  mat3 R(vec3 a){ vec3 s=sin(a), c=cos(a);
    return mat3(c.y,0.,-s.y, 0.,1.,0., s.y,0.,c.y)
         * mat3(1.,0.,0., 0.,c.x,s.x, 0.,-s.x,c.x)
         * mat3(c.z,s.z,0., -s.z,c.z,0., 0.,0.,1.); }
  void main(){ mat3 m=R(rot); vW=m*(pos*size-sign(pos)*.015)+off; vN=m*nor; vC=col;
    vS=uLight*vec4(vW+vN*.05,1.); gl_Position=uView*vec4(vW.x,vW.y*uMirror,vW.z,1.); }`;
  const FS = `${HEAD}
  in vec3 vW, vN, vC; in vec4 vS; out vec4 o;
  uniform vec3 uBg, uPlate, uSun, uEye, uLampC[5]; uniform vec4 uLampP[5];
  uniform sampler2DShadow uMap;
  uniform float uGround, uHeight, uTexel, uAlpha; uniform vec4 uFade;
  void main(){
    float f=0.;
    if(uGround>.5){
      float y=gl_FragCoord.y/uHeight;
      f=smoothstep(uFade.x,uFade.x-20.,vW.z)+smoothstep(uFade.y,uFade.y+8.,vW.z)
       +smoothstep(uFade.z,uFade.z+14.,abs(vW.x-uFade.w))+smoothstep(.2,.0,y)+smoothstep(.86,1.,y);
      // Fully faded floor needs no lighting
      if(f>=1.){ o=vec4(uBg,1.); return; } }
    vec3 n=normalize(vN), s=vS.xyz*.5+.5, e=normalize(uEye-vW); float lit=0.;
    if(all(greaterThan(s.xy,vec2(0.)))&&all(lessThan(s.xy,vec2(1.)))){
      for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)
        lit+=texture(uMap,vec3(s.xy+vec2(x,y)*1.4*uTexel,s.z-.0012));
      lit/=9.; } else lit=1.;
    // Colours above 2 mark bricks that glow
    float glow=step(1.99,vC.r);
    vec3 base=pow(uGround>.5?uPlate:vC-glow*2.,vec3(2.2));
    // Cool moonlight casts the shadows, lamps add the colour
    vec3 c=base*(vec3(.075,.09,.115)*(1.+.4*n.y)+vec3(.50,.58,.70)*max(dot(n,uSun),0.)*lit);
    c+=vec3(.5,.6,.75)*pow(max(dot(n,normalize(uSun+e)),0.),70.)*.22*lit;
    for(int i=0;i<5;i++){
      vec3 l=uLampP[i].xyz-vW; float q=dot(l,l), k=1./(1.+q/(uLampP[i].w*uLampP[i].w)); k*=k;
      l/=sqrt(q);
      float shade=mix(.45,1.,lit);
      c+=uLampC[i]*k*shade*(base*max(dot(n,l),0.)+pow(max(dot(n,normalize(l+e)),0.),48.)*.16);
    }
    c+=glow*base*1.1;
    c=pow(c/(1.+c*.28),vec3(1./2.2));
    float a=uAlpha;
    if(uGround>.5){ c=mix(c,uBg,f); a=mix(a,1.,f); }
    // A little noise keeps the dark gradients free of banding
    c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;
    o=vec4(c,a); }`;
  const FS_DEPTH = `${HEAD} void main(){}`;

  function boxMesh() {
    const out = [], faces = [
      [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
      [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
      [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    ];
    for (const [n, u, v] of faces) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      out.push(...[0, 1, 2].map((i) => (n[i] + u[i] * a + v[i] * b) / 2), ...n);
    }
    return out;
  }
  function studMesh(seg) {
    const out = [], rad = .31, y = .2;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
      const A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)];
      const side = (c, h) => out.push(c[0] * rad, h, c[1] * rad, c[0], 0, c[1]);
      side(A, 0); side(A, y); side(B, y); side(A, 0); side(B, y); side(B, 0);
      out.push(0, y, 0, 0, 1, 0, B[0] * rad, y, B[1] * rad, 0, 1, 0, A[0] * rad, y, A[1] * rad, 0, 1, 0);
    }
    return out;
  }

  // options: plate, lamps(blend) => [{ p, c, power, range }], view {target, pitch, w, h, shift}, sun {centre, size},
  //          field {x, back, front}, update(dt) => still moving, bricks() => list, resize(aspect)
  function createStage(canvas, options) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
    if (!gl) return null;

    const bgs = [hex("#0e161d"), hex("#180b0d")]; // same as --page in style.css
    const plates = [hex(options.plate || "#33444f"), hex("#4d2427")];
    let theme = document.documentElement.hasAttribute("data-cursed") ? 1 : 0;
    let blend = theme;
    let main, depth, boxes, studs, floor, plate, map, fb;
    const mapSize = options.mapSize || 1024;

    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "Shader error");
      const found = {};
      return { p, u: (name) => (name in found ? found[name] : (found[name] = gl.getUniformLocation(p, name))) };
    }
    function mesh(verts, instances, fixed) {
      const vao = gl.createVertexArray(), inst = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
      for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      gl.bufferData(gl.ARRAY_BUFFER, instances, fixed ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
      for (let i = 0; i < 4; i++) {
        gl.enableVertexAttribArray(i + 2);
        gl.vertexAttribPointer(i + 2, 3, gl.FLOAT, false, FLOATS * 4, i * 12);
        gl.vertexAttribDivisor(i + 2, 1);
      }
      return { vao, inst, n: verts.length / 6, data: instances, count: instances.length / FLOATS };
    }
    const cell = (x, z, size) => [x, 0, z, 0, 0, 0, ...size, 1, 1, 1];

    function setup() {
      main = program(VS, FS);
      depth = program(VS, FS_DEPTH);
      boxes = mesh(boxMesh(), new Float32Array(600 * FLOATS));
      studs = mesh(studMesh(18), new Float32Array(1800 * FLOATS));
      const f = options.field, area = [];
      for (let x = Math.round(f.cx || 0) - f.x - 14; x <= Math.round(f.cx || 0) + f.x + 14; x++) {
        for (let z = f.back - 20; z <= f.front + 8; z++) area.push(...cell(x, z, [1, 1, 1]));
      }
      floor = mesh(studMesh(10), new Float32Array(area), true);
      const quad = [];
      for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, 1], [1, -1], [-1, -1]]) quad.push(x, 0, z, 0, 1, 0);
      plate = mesh(quad, new Float32Array(cell(0, 0, [300, 1, 300])), true);

      map = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, mapSize, mapSize);
      for (const [k, v] of [
        [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
      gl.enable(gl.DEPTH_TEST);
    }

    /* Camera */
    let eye = [0, 0, 1], basis = null, aspect = 1;
    // The pointer carries a lamp
    const hand = { p: [0, 6, 8], to: [0, 6, 8], power: 0, toPower: 0 };
    let orbit = 0;
    const sway = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0 };
    function camera() {
      const v = options.view, yaw = (v.yaw || 0) + sway.yaw + orbit * .42, pitch = v.pitch + sway.pitch + Math.abs(orbit) * .14;
      const dist = Math.max(v.w / 2 / (TAN * aspect), v.h / 2 / TAN);
      eye = [
        v.target[0] + dist * Math.sin(yaw) * Math.cos(pitch),
        v.target[1] + dist * Math.sin(pitch),
        v.target[2] + dist * Math.cos(yaw) * Math.cos(pitch),
      ];
      basis = look(eye, v.target);
      const near = 2, far = 700, f = 1 / TAN;
      return mul([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, v.shift || 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0], basis.m);
    }
    function sunView() {
      const { centre: c, size: s } = options.sun;
      const v = look([c[0] + SUN[0] * 70, c[1] + SUN[1] * 70, c[2] + SUN[2] * 70], c).m;
      return mul([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -1 / 70, 0, 0, 0, -1, 1], v);
    }

    function draw() {
      let nBox = 0, nStud = 0;
      for (const b of options.bricks(blend)) {
        const s = b.s || [1, 1, 1], r = b.r || [0, 0, 0];
        if (nBox * FLOATS >= boxes.data.length) break;
        const c = b.glow ? b.c.map((v) => v + 2) : b.c;
        boxes.data.set([...b.p, ...r, ...s, ...c], nBox++ * FLOATS);
        if (b.flat) continue;
        const nx = Math.max(1, Math.round(s[0])), nz = Math.max(1, Math.round(s[2]));
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
          if (nStud * FLOATS >= studs.data.length) break;
          const o = rotate([i - (nx - 1) / 2, s[1] / 2 - .015, j - (nz - 1) / 2], r);
          studs.data.set([b.p[0] + o[0], b.p[1] + o[1], b.p[2] + o[2], ...r, 1, 1, 1, ...c], nStud++ * FLOATS);
        }
      }
      for (const [m, n] of [[boxes, nBox], [studs, nStud]]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, m.inst);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.data, 0, n * FLOATS);
      }
      const view = camera(), sun = sunView();
      const between = (pair) => pair[0].map((v, i) => v + (pair[1][i] - v) * blend), bg = between(bgs);
      const put = (m, n) => { gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, n); };

      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, mapSize, mapSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(depth.p);
      gl.uniformMatrix4fv(depth.u("uView"), false, sun);
      gl.uniform1f(depth.u("uMirror"), 1);
      put(boxes, nBox); put(studs, nStud);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(...bg, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(main.p);
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.uniformMatrix4fv(main.u("uView"), false, view);
      gl.uniformMatrix4fv(main.u("uLight"), false, sun);
      gl.uniform3fv(main.u("uSun"), SUN);
      gl.uniform3fv(main.u("uEye"), eye);
      gl.uniform3fv(main.u("uBg"), bg);
      gl.uniform3fv(main.u("uPlate"), between(plates));
      const lamps = [{ p: hand.p, c: "#fff1d6", power: hand.power, range: 6 }, ...options.lamps(blend)].slice(0, 5);
      const lampP = new Float32Array(20).fill(1), lampC = new Float32Array(15);
      lamps.forEach((l, i) => { lampP.set([...l.p, l.range], i * 4); lampC.set(linear(l.c).map((v) => v * l.power), i * 3); });
      gl.uniform4fv(main.u("uLampP"), lampP);
      gl.uniform3fv(main.u("uLampC"), lampC);
      gl.uniform1f(main.u("uHeight"), canvas.height);
      gl.uniform1f(main.u("uTexel"), 1 / mapSize);
      const f = options.field;
      gl.uniform4f(main.u("uFade"), f.back, f.front, f.x, f.cx || 0);
      const mirror = main.u("uMirror"), ground = main.u("uGround"), alpha = main.u("uAlpha");
      // Reflection first: the scene upside down, seen through a slightly clear floor
      gl.uniform1f(alpha, 1);
      gl.uniform1f(ground, 0);
      gl.uniform1f(mirror, -1);
      put(boxes, nBox); put(studs, nStud);
      gl.uniform1f(mirror, 1);
      gl.uniform1f(ground, 1);
      gl.uniform1f(alpha, .8);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      put(plate, 1);
      gl.disable(gl.BLEND);
      gl.uniform1f(alpha, 1);
      put(floor, floor.count);
      gl.uniform1f(ground, 0);
      put(boxes, nBox); put(studs, nStud);
    }

    /* Loop: only runs while something moves and the canvas is on screen */
    let raf = 0, last = 0, onScreen = false, lost = false;
    // Slow devices get fewer pixels instead of fewer frames. If that doesn't help, something else
    // sets the pace (a battery saver, for example) and the scene goes back to being sharp.
    let sharp = 1, frames = 0, time = 0, before = 0, settled = false;
    function pace(ms) {
      if (settled || ms <= 0 || ms > 250) return;
      time += ms;
      if (++frames < 40) return;
      const average = time / frames;
      frames = time = 0;
      if (before && average > before * .92) { sharp = Math.min(1, sharp / .75); settled = true; }
      else if (average > 24 && sharp > .5) { before = average; sharp *= .75; }
      else { settled = before > 0; return; }
      resize();
    }
    function frame(now) {
      raf = 0;
      if (lost) return;
      pace(now - last);
      const dt = Math.min(Math.max(now - last, 0) / 1000, 1 / 30);
      last = now;
      let busy = options.update(dt / 2);
      busy = options.update(dt / 2) || busy;
      if (calm.matches) blend = theme;
      else {
        const d = theme - blend;
        blend = Math.abs(d) < .002 ? theme : blend + d * (1 - Math.exp(-5 * dt));
        if (blend !== theme) busy = true;
        const k = 1 - Math.exp(-4 * dt);
        sway.yaw += (sway.toYaw - sway.yaw) * k;
        sway.pitch += (sway.toPitch - sway.pitch) * k;
        const h = 1 - Math.exp(-10 * dt);
        for (let i = 0; i < 3; i++) hand.p[i] += (hand.to[i] - hand.p[i]) * h;
        hand.power += (hand.toPower - hand.power) * k;
        if (Math.abs(hand.toPower - hand.power) + Math.hypot(...sub(hand.to, hand.p)) > .01) busy = true;
        if (Math.abs(sway.toYaw - sway.yaw) + Math.abs(sway.toPitch - sway.pitch) > .0004) busy = true;
      }
      draw();
      // A pointer move or scroll during this frame may already have asked for the next one
      if (busy && onScreen && !raf) raf = requestAnimationFrame(frame);
    }
    function wake() {
      if (raf || !onScreen || lost) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (w * h))) * sharp;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      aspect = w / h;
      if (options.resize) options.resize(aspect);
      // Resizing clears the canvas, so repaint in the same frame.
      if (onScreen && !lost) draw();
      wake();
    }

    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); lost = true; });
    canvas.addEventListener("webglcontextrestored", () => { lost = false; setup(); wake(); });
    addEventListener("curse", (event) => { theme = event.detail ? 1 : 0; wake(); });
    function ray(event) {
      if (!basis) return null;
      const box = canvas.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * 2 - 1;
      const y = 1 - ((event.clientY - box.top) / box.height) * 2 + (options.view.shift || 0);
      return { o: eye, d: [0, 1, 2].map((i) => basis.f[i] + basis.r[i] * x * TAN * aspect + basis.u[i] * y * TAN) };
    }
    if (!calm.matches) {
      canvas.addEventListener("pointermove", (event) => {
        const hit = event.pointerType !== "touch" && ray(event);
        if (!hit) return;
        const box = canvas.getBoundingClientRect();
        sway.toYaw = ((event.clientX - box.left) / box.width - .5) * .2;
        sway.toPitch = ((event.clientY - box.top) / box.height - .5) * .08;
        // Lamp floats just in front of the bricks, or just above the floor
        const { o, d } = hit, front = (3 - o[2]) / d[2], low = d[1] < 0 ? (1.5 - o[1]) / d[1] : Infinity;
        const t = Math.min(front, low);
        hand.to = o.map((v, i) => v + d[i] * t);
        hand.toPower = 2.6;
        if (options.point) options.point(hand.to);
        wake();
      });
      canvas.addEventListener("pointerleave", () => { hand.toPower = 0; wake(); });
      // Scrolling past a scene walks the camera around it
      const walk = () => {
        const box = canvas.getBoundingClientRect(), centre = box.top + box.height / 2;
        const from = options.orbitFromTop ? box.height / 2 : innerHeight / 2;
        orbit = Math.max(-1, Math.min(1, (centre - from) / innerHeight));
        wake();
      };
      addEventListener("scroll", walk, { passive: true });
      addEventListener("resize", walk);
      walk();
    }

    setup();
    resize();
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver((entries) => { onScreen = entries[entries.length - 1].isIntersecting; wake(); }).observe(canvas);

    return { wake, ray };
  }

  window.Bricks = { createStage, hex, norm, rotate, calm, rand: (a, b) => a + Math.random() * (b - a) };
})();
