// Удар в экран: 3D-скелет форварда (силуэт), полёт мяча в камеру, трещины на «стекле».
// createKick(manCanvas, fxCanvas) -> {ball(t, view), draw(t, view), end}
// view: {w, h, x, y, b} — экран и место мяча в заголовке (центр и диаметр)
window.createKick = (man, fx) => {
  const HIT = .80, FLY = .40, HOLD = .07, BACK = .62, END = HIT + FLY + 1.45;
  const mix = (a, b, t) => a + (b - a)*t, clamp = t => Math.max(0, Math.min(1, t)), ease = t => t*t*(3 - 2*t);
  // t, z, наклон, вбок, прав.бедро, колено, лев.бедро, колено, прав.рука, локоть, лев.рука, локоть, отведение, поворот
  const K = [
    [0,  -2.30, .20, 0,   .75,1.10, -.50,.55, -.80,1.30,  .70,1.30, .15,  .25],
    [.20,-1.60, .18, 0,  -.55, .60,  .80,.95,  .70,1.30, -.80,1.30, .15, -.25],
    [.41, -.95, .10, 0,   .70, .55, -.55,1.10, -.75,1.10,  .70,1.10, .30,  .30],
    [.62, -.30,-.16, .16,-.95,1.75,  .45,.35, -.30, .50,  .55, .50,1.25, -.55],
    [.80, -.16, .02, .20, .38, .12,  .10,.32, -.55, .40, -.20, .35,1.30,  .10],
    [.95, -.08, .06, .16,1.50, .10, -.08,.12, -.85, .40, -.60, .40, .95,  .55],
    [1.20, .02, .10, .04, .80, .75, -.05,.10, -.40, .60, -.20, .60, .50,  .20],
    [1.60, .05, .04, 0,   .10, .15, -.05,.10, -.10, .40,  .05, .40, .25,  0]];
  function pose(t){
    let i = 0; while (i < K.length - 2 && t > K[i+1][0]) i++;
    const a = K[i], b = K[i+1], u = clamp((t - a[0])/(b[0] - a[0])), k = i > 1 && i < 4 ? u*u*(1.6 - .6*u) : ease(u);
    return a.map((v, j) => mix(v, b[j], k));
  }
  const YAW = -.62, cy = Math.cos(YAW), sy = Math.sin(YAW);
  function bones(p){
    const [, z, lean, side, hR, kR, hL, kL, aR, eR, aL, eL, ab, tw] = p, add = (a, d, l) => [a[0]+d[0]*l, a[1]+d[1]*l, a[2]+d[2]*l];
    const dir = (q, x) => {const c = Math.cos(x); return [Math.sin(x), -Math.cos(q)*c, Math.sin(q)*c]};
    const o = [], P = [0,0,0], seg = (a, b, r1, r2, c) => o.push({a, b, r1, r2, c});
    const up = [-side, Math.cos(lean), Math.sin(lean)], chest = add(P, up, .47), neck = add(P, up, .60), head = add(P, up, .755);
    const leg = (s, h, k) => {
      const hip = [s*.10*Math.cos(tw*.5), -.02, -s*.10*Math.sin(tw*.5)], kn = add(hip, dir(h, s*.09), .45), an = add(kn, dir(h - k, s*.03), .45);
      seg(hip, kn, .098, .066, 2); seg(kn, an, .066, .042, 1); seg(an, add(an, dir(h - k + 1.35 - (k < .3 && h > .2 ? .55 : 0), s*.12), .20), .048, .036, 4);
    };
    leg(1, hR, kR); leg(-1, hL, kL);
    seg(P, chest, .125, .165, 1); seg(chest, neck, .10, .055, 1);
    const arm = (s, a, e, abd) => {
      const sh = add(add(P, up, .53), [Math.cos(tw)*s, 0, -Math.sin(tw)*s], .185), el = add(sh, dir(a, s*abd), .29);
      seg(add(P, up, .5), sh, .09, .066, 1); seg(sh, el, .058, .044, 1); seg(el, add(el, dir(a + e, s*abd*.8), .27), .042, .032, 3);
    };
    arm(1, aR, eR, .25 + ab*.3); arm(-1, aL, eL, .2 + ab);
    seg(neck, head, .052, .046, 3); seg(add(head, up, -.005), add(head, up, .06), .080, .096, 3);
    let low = 9; for (const q of o) low = Math.min(low, q.a[1] - q.r1, q.b[1] - q.r2);
    for (const q of o) for (const n of ["a", "b"]) {const v = q[n], X = v[0] - .12, Z = v[2]; q[n] = [X*cy + Z*sy, v[1] - low, -X*sy + Z*cy + z]}
    return o;
  }
  const CAM = 4.2;
  function setup(c, v){
    const d = Math.min(2, devicePixelRatio || 1), W = Math.round(v.w*d), H = Math.round(v.h*d);
    if (c.width !== W || c.height !== H) {c.width = W; c.height = H}
    const g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, v.w, v.h); return g;
  }
  const spot = v => ({x: v.x + v.b*.05, y: v.y + v.b*.20, s: v.b*.115});       // мяч на газоне
  const target = v => ({x: v.w/2, y: v.h*.44, s: Math.hypot(v.w, v.h)*1.02});  // «лицо» зрителя

  let R = Math.random, turf = [], rays = [], shards = [], seed = null;
  function prepare(v){
    turf = Array.from({length: 26}, () => ({a: -Math.PI*R(), v: .4 + R(), r: .6 + R()*1.8}));
    const T = target(v), L = Math.hypot(v.w, v.h), n = 15; rays = []; shards = [];
    for (let i = 0; i < n; i++) {
      const a = (i + R()*.7)/n*6.283, pts = [[T.x, T.y]], len = L*(.32 + R()*.5); let r = 0, w = a;
      while (r < len) {r += 16 + R()*46; w += (R() - .5)*.17; pts.push([T.x + Math.cos(w)*r, T.y + Math.sin(w)*r])}
      rays.push(pts);
    }
    for (let i = 0; i < 26; i++) {const a = R()*6.283, r = R()*v.w*.32, s = 5 + R()*17;
      shards.push({x: T.x + Math.cos(a)*r, y: T.y + Math.sin(a)*r, vx: Math.cos(a)*(60 + R()*260), vy: Math.sin(a)*170 - 160*R(), w: (R() - .5)*12, p: [0,1,2].map(k => {const q = k*2.1 + R(); return [Math.cos(q)*s, Math.sin(q)*s*(.5 + R())]})})}
    seed = v.w;
  }

  function drawMan(g, t, v){
    const S = spot(v), px = v.b*.40*CAM, alpha = clamp(t/.14)*(1 - clamp((t - HIT - FLY*.75)/.2));   // 1,8 м ≈ 0,72 мяча
    if (alpha <= 0) return;
    const pr = q => {const k = px/(CAM - q[2]); return [S.x + q[0]*k, S.y + S.s*.45 - (q[1] - .95)*k - .95*px/CAM + (q[2] < 0 ? q[2]*v.b*.018 : 0), k]};
    const B = bones(pose(t)); B.sort((a, b) => a.a[2] + a.b[2] - b.a[2] - b.b[2]);
    const cap = (q, grow, dx, dy) => {
      const A = pr(q.a), C = pr(q.b), r1 = q.r1*A[2] + grow, r2 = q.r2*C[2] + grow, an = Math.atan2(C[1] - A[1], C[0] - A[0]);
      g.beginPath(); g.arc(A[0] + dx, A[1] + dy, r1, an + 1.5708, an - 1.5708); g.arc(C[0] + dx, C[1] + dy, r2, an - 1.5708, an + 1.5708); g.closePath(); g.fill();
    };
    g.save(); g.globalAlpha = alpha;
    const f = pr([0, 0, pose(t)[1]]); g.fillStyle = "rgba(0,0,0,.6)"; g.beginPath(); g.ellipse(f[0], S.y + S.s*.5, v.b*.17, v.b*.022, 0, 0, 7); g.fill();
    const m = pr([0, 1, pose(t)[1]]), gl = g.createRadialGradient(m[0], m[1], 0, m[0], m[1], v.b*.5); gl.addColorStop(0, "rgba(255,50,80,.55)"); gl.addColorStop(1, "rgba(255,50,80,0)"); g.fillStyle = gl; g.fillRect(m[0] - v.b*.5, m[1] - v.b*.5, v.b, v.b);
    g.fillStyle = "#ff3854"; for (const q of B) cap(q, v.b*.006, 0, -v.b*.002);
    g.fillStyle = "#ffd9dd"; for (const q of B) cap(q, .5, v.b*.0052, -v.b*.0045);
    const col = ["", "#48060f", "#090204", "#170608", "#e8dadc"]; for (const q of B) {g.fillStyle = col[q.c]; cap(q, -.2, -v.b*.0015, v.b*.0015)}
    g.restore();
    const u = t - HIT; if (u > 0 && u < .5) {g.fillStyle = "#ff8a98"; for (const p of turf) {g.globalAlpha = (1 - u*2)*.9; g.beginPath(); g.arc(S.x + Math.cos(p.a)*p.v*v.b*u*1.1, S.y + S.s*.4 + Math.sin(p.a)*p.v*v.b*u*1.3 + v.b*u*u*1.6, p.r, 0, 7); g.fill()} g.globalAlpha = 1}
  }

  function drawFx(g, t, v){
    const T = target(v), u = (t - HIT)/FLY;
    if (u > .1 && u < 1) {                                   // линии скорости
      g.strokeStyle = "#fff"; g.lineCap = "round";
      for (let i = 0; i < 34; i++) {const a = i*2.399, r0 = v.w*(.25 + .55*u + (i%5)*.09), L = v.w*.30*u; g.globalAlpha = .35*u; g.lineWidth = 1 + (i%3);
        g.beginPath(); g.moveTo(T.x + Math.cos(a)*r0, T.y + Math.sin(a)*r0); g.lineTo(T.x + Math.cos(a)*(r0 + L), T.y + Math.sin(a)*(r0 + L)); g.stroke()}
    }
    const c = t - HIT - FLY; if (c < 0) return;
    const fade = 1 - clamp((c - .5)/.9), open = clamp(c/.09);
    if (c < .16) {g.globalAlpha = (1 - c/.16)*.38; g.fillStyle = "#fff"; g.fillRect(0, 0, v.w, v.h)}
    g.lineJoin = "round";
    const path = () => {for (const p of rays) {const n = Math.ceil((p.length - 1)*open); g.beginPath(); g.moveTo(...p[0]); for (let i = 1; i <= n; i++) g.lineTo(...p[i]); g.stroke()}
      for (let k = 1; k < 6; k++) for (let i = 0; i < rays.length; i++) {if ((i*7 + k*3)%5 === 0) continue; const a = rays[i][Math.ceil(k*k*.34)], b = rays[(i+1)%rays.length][Math.ceil(k*k*.34)]; if (a && b && open === 1) {g.beginPath(); g.moveTo(...a); g.lineTo((a[0]+b[0])/2 + (T.x - (a[0]+b[0])/2)*.07, (a[1]+b[1])/2 + (T.y - (a[1]+b[1])/2)*.07); g.lineTo(...b); g.stroke()}}};
    g.globalAlpha = .55*fade; g.strokeStyle = "#000"; g.lineWidth = 3.4; g.save(); g.translate(1.3, 1.6); path(); g.restore();
    g.globalAlpha = .92*fade; g.strokeStyle = "#fff"; g.lineWidth = 1.3; path();
    g.globalAlpha = .10*fade; g.fillStyle = "#fff"; for (let i = 0; i < rays.length; i += 2) {const a = rays[i], b = rays[(i+1)%rays.length], m = Math.min(a.length, b.length, 7) - 1; g.beginPath(); g.moveTo(...a[0]); for (let k = 1; k <= m; k++) g.lineTo(...a[k]); for (let k = m; k > 0; k--) g.lineTo(...b[k]); g.fill()}
    for (const s of shards) {const x = s.x + s.vx*c, y = s.y + s.vy*c + 900*c*c; if (y > v.h + 30) continue; g.save(); g.translate(x, y); g.rotate(s.w*c); g.globalAlpha = .75*fade; g.fillStyle = "rgba(255,235,238,.55)"; g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); s.p.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); g.stroke(); g.restore()}
    g.globalAlpha = 1;
  }

  return {END, IMPACT: HIT + FLY, HIT,
    // Положение мяча: x, y, диаметр, скорость вращения, поверх ли всего
    ball(t, v){
      const S = spot(v), T = target(v);
      if (t < HIT) return {...S, spin: 0, top: false};
      let u = (t - HIT)/FLY;
      if (u < 1) {const s = S.s/(1 - u*(1 - S.s/T.s)), w = (s - S.s)/(T.s - S.s), k = Math.max(w, u*.55*(1 - w)); return {x: mix(S.x, T.x, k), y: mix(S.y, T.y, k) - Math.sin(u*3.14)*v.b*.10, s, spin: 9, top: true}}
      u = t - HIT - FLY; if (u < HOLD) return {...T, spin: .5, top: true, squash: Math.sin(u/HOLD*3.14)*.05};
      u = clamp((u - HOLD)/BACK); const e = 1 - Math.pow(1 - u, 3), bounce = Math.sin(clamp((u - .45)/.55)*3.14)*.13;
      return {x: mix(T.x, v.x, e), y: mix(T.y, v.y, e) - Math.sin(u*3.14)*v.b*.12, s: mix(T.s, v.b, e)*(1 - bounce), spin: -5*(1 - u) + .5, top: u < .5};
    },
    draw(t, v){
      if (seed !== v.w || t === 0) prepare(v);
      if (t < HIT + FLY + .1) drawMan(setup(man, v), t, v);
      if (t > HIT) drawFx(setup(fx, v), t, v);
    }};
};
