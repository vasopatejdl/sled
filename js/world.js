/* The night world behind the slides: one three.js scene with four sets
   (A village roof, B polar plateau, C sledging hill, D line-up), a sky dome, falling snow,
   bloom and a grade pass. The deck calls World.go(shotName, step) on every slide and step.
   Classic script; needs vendor/three/three.bundle.js, js/shaders.js and the model scripts. */
(function () {
  "use strict";
  var T = window.THREE, S = window.SHADERS, M = (window.SledModels = window.SledModels || {});
  var W = (window.World = { ok: false, quality: 2 });
  if (!T) return;

  var V3 = function (x, y, z) { return new T.Vector3(x, y, z); };
  var clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var smooth = function (a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var easeIO = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };

  /* ---------- value noise (CPU), used for terrain ---------- */
  function h2(x, y) { var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(h2(xi, yi), h2(xi + 1, yi), u), lerp(h2(xi, yi + 1), h2(xi + 1, yi + 1), u), v);
  }
  function fbm(x, y, o) { var a = .5, s = 0; for (var i = 0; i < (o || 4); i++) { s += a * vnoise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= .5; } return s; }

  /* ---------- where the sets stand ---------- */
  var OA = V3(0, 0, 0), OB = V3(600, 0, 0), OC = V3(-600, 0, 0), OD = V3(0, 0, 600);
  var MOON = V3(0.50, 0.40, -0.77).normalize();

  /* height functions, in set-local coordinates */
  function hA(x, z) {                       // village: a knoll for the house, ground falling away behind it
    var r = Math.sqrt(x * x + z * z);
    var roll = (fbm(x * .018 + 3, z * .018 + 1, 4) - .5) * 9 + (fbm(x * .08, z * .08, 3) - .5) * 1.2;
    var fall = -Math.max(0, -z - 6) * 0.085 + Math.max(0, z - 10) * 0.02;
    return lerp(0, roll + fall, smooth(5.5, 16, r));
  }
  function sastrugi(x, z) {                 // wind-carved ridges: long ramp to windward, sharp crest, steep lee
    var warp = (fbm(x * .11, z * .07, 3) - .5) * 1.4;
    var P = 2.4, u = ((x - 1.2 + warp * smooth(2.5, 7, Math.abs(z) + Math.abs(x) * .4)) / P);
    u = u - Math.floor(u);                  // 0 just past a crest
    var prof = u < .16 ? smooth(.16, 0, u) * .15 + (1 - smooth(0, .16, u)) * .85 : Math.pow((u - .16) / .84, 1.7);
    var alongZ = .55 + .45 * fbm(x * .05 + 9, z * .35, 2);
    var hero = 1 - smooth(1.2, 3.2, Math.abs(z));
    return prof * .46 * lerp(alongZ, 1, hero);
  }
  function hB(x, z) {
    var far = (fbm(x * .012, z * .012, 3) - .5) * 3.0;
    var r = Math.sqrt(x * x + z * z);
    return sastrugi(x, z) - .46 + far * smooth(14, 60, r) + (fbm(x * .5, z * .5, 2) - .5) * .05;
  }
  var DIP_R = 5;
  function hillProfile(x) {                 // the sledging track, travelling +x: slope, dip, run-out
    var y;
    if (x < 0) { var xl = -2.9; y = x > xl ? x * x / (2 * DIP_R) : xl * xl / (2 * DIP_R) + (xl - x) * (-xl / DIP_R); }
    else { var xr = 1.3; y = x < xr ? x * x / (2 * DIP_R) : xr * xr / (2 * DIP_R) + (x - xr) * (xr / DIP_R) * smooth(26, 2, x); }
    y -= .13 * Math.exp(-Math.pow(x / .30, 2));       // the hollow that many sleds have worn into the bottom
    if (x < -24) y -= Math.pow(-24 - x, 2) * .012;    // the hill rounds off at the top
    return y;
  }
  function hC(x, z) {
    var lane = smooth(1.2, 4.5, Math.abs(z));
    return hillProfile(x) + lane * ((fbm(x * .09, z * .09, 3) - .45) * 2.2 + .15) + (fbm(x * .6, z * .6, 2) - .5) * .04 * lane;
  }
  function hD(x, z) { return (fbm(x * .05, z * .05, 3) - .5) * 1.6 * smooth(7, 22, Math.sqrt(x * x + z * z)); }

  /* ---------- materials ---------- */
  function snowMaterial() {
    var m = new T.MeshStandardMaterial({ color: 0xe6eefa, roughness: .9, metalness: 0 });
    m.onBeforeCompile = function (sh) {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace("#include <fog_vertex>", "#include <fog_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;\nfloat hsp(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }")
        .replace("#include <dithering_fragment>", [
          "#include <dithering_fragment>",
          "vec2 cell = floor(vWP.xz * 55.); float hh = hsp(cell);",
          "vec3 vd = normalize(cameraPosition - vWP);",
          "float gl = step(.9965, hh) * pow(max(sin(dot(vd, vec3(31., 17., 23.)) * 9. + hh * 60.), 0.), 6.);",
          "gl_FragColor.rgb += vec3(.8, .9, 1.) * gl * 1.6 * smoothstep(60., 4., length(cameraPosition - vWP));"
        ].join("\n"));
    };
    return m;
  }
  function terrain(hf, size, seg, patch) {
    var g = new T.Group(), mat = snowMaterial();
    function mesh(sx, sz, nx, nz, cx, cz, lower) {
      var geo = new T.PlaneGeometry(sx, sz, nx, nz); geo.rotateX(-Math.PI / 2);
      var p = geo.attributes.position;
      for (var i = 0; i < p.count; i++) {
        var x = p.getX(i) + cx, z = p.getZ(i) + cz, y = hf(x, z);
        if (lower && patch) { var inx = 1 - smooth(patch.x * .5 - 1.2, patch.x * .5 - .2, Math.abs(x - patch.cx)), inz = 1 - smooth(patch.z * .5 - 1.2, patch.z * .5 - .2, Math.abs(z - (patch.cz || 0))); y -= .22 * inx * inz; }
        p.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      var m = new T.Mesh(geo, mat); m.receiveShadow = true; return m;
    }
    g.add(mesh(size, size, seg, seg, 0, 0, true));
    if (patch) g.add(mesh(patch.x, patch.z, Math.round(patch.x / patch.res), Math.round(patch.z / patch.res), patch.cx, patch.cz || 0, false));
    return g;
  }

  /* the runner bends in the vertex shader: y += A * clamp(x/half)^2 + B, and glows where the moment is high */
  function patchRunner(mat) {
    var u = { uA: { value: 0 }, uB: { value: 0 }, uHalf: { value: 1 }, uStress: { value: 0 }, uGlow: { value: 0 } };
    mat.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uA, uB, uHalf;\nvarying float vBx;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat bx = clamp(position.x / uHalf, -1., 1.);\ntransformed.y += uA * bx * bx + uB;\nvBx = position.x / uHalf;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uStress, uGlow;\nvarying float vBx;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat mom = clamp(1. - abs(vBx), 0., 1.);\ntotalEmissiveRadiance += vec3(1., .36, .08) * mom * mom * uStress * .55 + vec3(.55, .7, 1.) * uGlow * .6;");
    };
    mat.customProgramCacheKey = function () { return "runner"; };
    mat.userData.bend = u;
    return u;
  }

  /* ---------- models, with stand-ins if a model script is missing ---------- */
  function standIn(len, track, col) {
    var g = new T.Group(), rm = new T.MeshStandardMaterial({ color: 0xdde6f2, metalness: .25, roughness: .45 });
    [1, -1].forEach(function (s) { var r = new T.Mesh(new T.BoxGeometry(len, .06, .07, 64, 1, 1), rm); r.position.set(0, .03, s * track / 2); g.add(r); });
    var b = new T.Group(), bm = new T.Mesh(new T.BoxGeometry(len * .8, .5, track * .9), new T.MeshStandardMaterial({ color: col })); bm.position.y = .75; b.add(bm); g.add(b);
    g.userData = { runnerMaterial: rm, body: b, struts: [], strutX: [-len * .39, len * .39], runnerHalf: len / 2, track: track, runnerH: .06, runnerB: .07, deckY: .5, standIn: true };
    g.children.forEach(function (c) { if (c.isMesh) c.geometry.translate(c.position.x, c.position.y, c.position.z), c.position.set(0, 0, 0); });
    return g;
  }
  function make(name, fallback) { try { if (M[name]) return M[name].apply(M, Array.prototype.slice.call(arguments, 2)); } catch (e) { console.warn("model " + name, e); } return fallback ? fallback() : new T.Group(); }
  function prepSled(sled) {
    var ud = sled.userData;
    ud.bend = patchRunner(ud.runnerMaterial);
    ud.ghostMats = [];
    if (ud.body) ud.body.traverse(function (o) { if (o.isMesh || o.isLine) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (ud.ghostMats.indexOf(m) < 0) { m.userData.baseOpacity = m.opacity; m.userData.baseTransparent = m.transparent; ud.ghostMats.push(m); } }); } });
    (ud.struts || []).forEach(function (s) { s.userData.y0 = s.position.y; });
    if (ud.body) ud.body.userData.y0 = ud.body.position.y;
    sled.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    return sled;
  }
  function ghost(sled, k) {              // k = 1 solid, 0 nearly gone
    var ud = sled.userData; if (ud.ghostK === k) return; ud.ghostK = k;
    ud.ghostMats.forEach(function (m) {
      var solid = k > .995;
      m.transparent = solid ? m.userData.baseTransparent : true;
      m.opacity = m.userData.baseOpacity * lerp(.34, 1, k);
      m.depthWrite = k > .6; m.needsUpdate = true;
    });
  }
  /* A: quadratic coefficient, B: offset. Struts and body ride on the runner at their own x. */
  function bend(sled, A, B, half, stress) {
    var ud = sled.userData, u = ud.bend; u.uA.value = A; u.uB.value = B; u.uHalf.value = half; u.uStress.value = stress || 0;
    var dys = (ud.strutX || []).map(function (x) { var bx = clamp(x / half, -1, 1); return A * bx * bx + B; });
    (ud.struts || []).forEach(function (s, i) { s.position.y = s.userData.y0 + (dys[i] || 0); });
    if (ud.body && dys.length) {
      var first = dys[0], last = dys[dys.length - 1], x0 = ud.strutX[0], x1 = ud.strutX[ud.strutX.length - 1];
      ud.body.position.y = ud.body.userData.y0 + (first + last) / 2;
      ud.body.rotation.z = Math.atan2(last - first, x1 - x0);
    }
  }

  /* ---------- diagram language in 3D: solid arrow = load, hollow arrow = reaction ---------- */
  var IVORY = 0xfff4dc, NIGHT = 0x08111f;
  function arrowGeo(len, w) {             // tip at the origin, pointing down
    var hw = w * 3.1, hl = w * 5.2, s = new T.Shape();
    s.moveTo(-w, len); s.lineTo(w, len); s.lineTo(w, hl); s.lineTo(hw, hl); s.lineTo(0, 0); s.lineTo(-hw, hl); s.lineTo(-w, hl); s.closePath();
    return new T.ShapeGeometry(s);
  }
  function arrow(len, w, hollow) {
    var g = new T.Group(), k = w * .55;
    var outer = new T.Mesh(arrowGeo(len + k * 2.6, w + k), new T.MeshBasicMaterial({ color: hollow ? IVORY : NIGHT, side: T.DoubleSide, transparent: true, depthTest: false, toneMapped: false }));
    outer.position.y = -k * 1.5;
    var inner = new T.Mesh(arrowGeo(len, w), new T.MeshBasicMaterial({ color: hollow ? NIGHT : IVORY, side: T.DoubleSide, transparent: true, depthTest: false, toneMapped: false }));
    inner.position.z = .002; inner.renderOrder = 2; outer.renderOrder = 1;
    g.add(outer, inner); g.userData.mats = [outer.material, inner.material];
    return g;
  }
  function label(text, size) {
    var c = document.createElement("canvas"); c.width = 256; c.height = 128;
    var tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    function draw() {
      var x = c.getContext("2d"); x.clearRect(0, 0, 256, 128);
      x.font = "italic 92px KaTeX_Math, 'Times New Roman', serif"; x.textAlign = "center"; x.textBaseline = "middle";
      x.lineWidth = 12; x.strokeStyle = "#08111f"; x.lineJoin = "round"; x.strokeText(text, 128, 66);
      x.fillStyle = "#fff4dc"; x.fillText(text, 128, 66); tex.needsUpdate = true;
    }
    draw(); if (document.fonts && document.fonts.load) document.fonts.load("italic 92px KaTeX_Math").then(draw, function () {});
    var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
    sp.scale.set(size * 2, size, 1); sp.renderOrder = 3; return sp;
  }
  function setAlpha(obj, a) { obj.visible = a > .01; obj.traverse(function (o) { if (o.material) o.material.opacity = a; }); }

  /* ---------- world state ---------- */
  var renderer, composer, bloom, grade, scene, overlay, hud, hudCam, camera, sky, snow, moonLight, fill, hemi;
  var sets = {}, cur = null, shotName = null, step = 0, tEnter = 0, tStep = 0, tAct = null, actStart = 0, clockT = 0, still = false, stillT = null;
  var cam = { pos: V3(0, 5, 20), look: V3(), fov: 32 }, from = null, to = null, tween = 1, tweenDur = 1.3;
  var env = { dim: 0, sl: 0, sr: 0, sb: 0, aurora: 0, dusk: 0, moon: 1, stars: 1, snow: 1, wind: 0 }, envFrom = null, envTo = null;
  var wipe = { t: -1, pending: null };
  var lamps = [V3(1e5, 0, 0), V3(1e5, 0, 0), V3(1e5, 0, 0)], lampCols = [new T.Color(0), new T.Color(0), new T.Color(0)];
  var baubles = [], stageScale = 1, bgOnly = false;

  /* ---------- sets ---------- */
  function scatter(n, fn) { var out = []; for (var i = 0, k = 0; out.length < n && k < n * 30; k++) { var p = fn(k); if (p) out.push(p); } return out; }

  function village(g, hf, count, region) {
    var body = new T.BoxGeometry(1, 1, 1); body.translate(0, .5, 0);
    var roofS = new T.Shape(); roofS.moveTo(-.62, 0); roofS.lineTo(0, .62); roofS.lineTo(.62, 0); roofS.closePath();
    var roof = new T.ExtrudeGeometry(roofS, { depth: 1.12, bevelEnabled: false }); roof.translate(0, 1, -.56);
    var win = new T.PlaneGeometry(.2, .26);
    var bodies = new T.InstancedMesh(body, new T.MeshStandardMaterial({ color: 0x7c1f25, roughness: .9 }), count);
    var roofs = new T.InstancedMesh(roof, new T.MeshStandardMaterial({ color: 0xdfe9f7, roughness: .9 }), count);
    var wins = new T.InstancedMesh(win, new T.MeshBasicMaterial({ color: new T.Color(3.2, 2.0, .8), side: T.DoubleSide }), count * 3);
    var d = new T.Object3D(), pts = scatter(count, region), wi = 0, cols = [0x7c1f25, 0x8a2a22, 0x6b2a2e, 0x5a3a2a, 0x7a6a3a];
    pts.forEach(function (p, i) {
      var w = 5 + h2(i, 1) * 3, hgt = 2.6 + h2(i, 2) * .8, dp = 6 + h2(i, 3) * 3, rot = (h2(i, 4) - .5) * 1.2;
      d.position.set(p.x, hf(p.x, p.z) - .3, p.z); d.rotation.set(0, rot, 0); d.scale.set(w, hgt, dp); d.updateMatrix();
      bodies.setMatrixAt(i, d.matrix); bodies.setColorAt(i, new T.Color(cols[i % cols.length]));
      d.scale.set(w, hgt, dp); roofs.setMatrixAt(i, d.matrix);
      for (var k = 0; k < 3; k++) {
        if (h2(i, 10 + k) < .25) { d.scale.set(0, 0, 0); d.updateMatrix(); wins.setMatrixAt(wi++, d.matrix); continue; }
        var o = new T.Vector3((k - 1) * w * .28, hgt * .55, dp * .505).applyAxisAngle(V3(0, 1, 0), rot);
        d.position.set(p.x + o.x, hf(p.x, p.z) - .3 + o.y, p.z + o.z); d.rotation.set(0, rot, 0); d.scale.set(4.2, 3.6, 1); d.updateMatrix(); wins.setMatrixAt(wi++, d.matrix);
      }
    });
    bodies.instanceMatrix.needsUpdate = roofs.instanceMatrix.needsUpdate = wins.instanceMatrix.needsUpdate = true;
    g.add(bodies, roofs, wins);
  }
  function forest(g, hf, count, region) {
    var parts = null; try { parts = M.pineParts && M.pineParts(); } catch (e) {}
    if (!parts) { var cg = new T.ConeGeometry(1.1, 4, 7); cg.translate(0, 2.4, 0); parts = [{ geometry: cg, material: new T.MeshStandardMaterial({ color: 0x175c45, roughness: .9, flatShading: true }) }]; }
    if (!Array.isArray(parts)) parts = [parts];
    var pts = scatter(count, region), d = new T.Object3D();
    parts.forEach(function (pt) {
      var im = new T.InstancedMesh(pt.geometry, pt.material, pts.length);
      pts.forEach(function (p, i) { var s = (.7 + h2(i, 5) * .9) * (p.s || 1); d.position.set(p.x, hf(p.x, p.z) - .15, p.z); d.rotation.set(0, h2(i, 6) * 6.3, 0); d.scale.set(s, s * (.9 + h2(i, 7) * .3), s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
      im.instanceMatrix.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; g.add(im);
    });
  }
  function reins(a, b, sag) { var pts = []; for (var i = 0; i <= 12; i++) { var t = i / 12; pts.push(V3(lerp(a.x, b.x, t), lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * sag, lerp(a.z, b.z, t))); } return new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0xe0a526 })); }
  function puff(n) {                      // a burst of snow, driven by one uniform: age
    var geo = new T.BufferGeometry(), dir = new Float32Array(n * 3), pos = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) { var a = h2(i, 1) * 6.283, up = .35 + h2(i, 2) * 1.0, sp = .6 + h2(i, 3) * 2.4; dir[i * 3] = Math.cos(a) * sp; dir[i * 3 + 1] = up * sp; dir[i * 3 + 2] = Math.sin(a) * sp * .8; }
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aDir", new T.BufferAttribute(dir, 3));
    var mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uAge: { value: 9 }, uPx: { value: 1 } },
      vertexShader: "attribute vec3 aDir; uniform float uAge, uPx; varying float vA; void main(){ vec3 p = aDir * uAge * (1. - .25 * uAge) + vec3(0., -2.2 * uAge * uAge, 0.); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * 150. * (1. + uAge) / -mv.z; vA = smoothstep(1.3, .1, uAge) * step(0., uAge); }",
      fragmentShader: "varying float vA; void main(){ float r = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, r) * vA * .55; if (a < .01) discard; gl_FragColor = vec4(vec3(.85, .92, 1.) * 1.2, a); }" });
    var p = new T.Points(geo, mat); p.frustumCulled = false; return p;
  }

  function buildA() {
    var g = new T.Group(), ov = new T.Group(); g.position.copy(OA);
    g.add(terrain(hA, 420, 180, null));
    var house = make("house", function () { var h = new T.Group(); var b = new T.Mesh(new T.BoxGeometry(6.8, 2.6, 8), new T.MeshStandardMaterial({ color: 0xa8262b })); b.position.y = 1.3; var s = new T.Shape(); s.moveTo(-3.8, 2.6); s.lineTo(0, 5.3); s.lineTo(3.8, 2.6); s.closePath(); var r = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 8.6, bevelEnabled: false }), new T.MeshStandardMaterial({ color: 0xe6eefa })); r.position.z = -4.3; h.add(b, r); h.userData = { ridgeY: 5.3 }; return h; });
    house.rotation.y = Math.PI; g.add(house);
    house.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    var ridgeY = house.userData.ridgeY || 5.3;
    var rig = new T.Group(); g.add(rig);
    var sleigh = prepSled(make("sleigh", function () { return standIn(3.2, 1.1, 0xc5162e); })); rig.add(sleigh);
    var su = sleigh.userData, deer = [];
    [[4.1, .55, false], [4.1, -.55, false], [6.5, .55, true], [6.5, -.55, false]].forEach(function (d, i) {
      var r = make("reindeer", function () { var q = new T.Group(); var b = new T.Mesh(new T.CapsuleGeometry(.3, 1.0, 4, 10), new T.MeshStandardMaterial({ color: 0x96633a })); b.rotation.z = Math.PI / 2; b.position.y = 1; q.add(b); q.userData = {}; return q; }, { lead: d[2] });
      r.position.set(d[0], .35, d[1]); r.userData.phase = i * 1.3; r.traverse(function (o) { if (o.isMesh) o.castShadow = true; }); rig.add(r); deer.push(r);
    });
    var hands = su.reinPoints || [V3(.7, 1.25, .18), V3(.7, 1.25, -.18)];
    [0, 1].forEach(function (i) { var d = deer[i], hp = (d.userData.harnessPoint || V3(.6, 1.25, 0)).clone().add(d.position); rig.add(reins(hands[i] || hands[0], hp, .12)); var d2 = deer[i + 2], hp2 = (d2.userData.harnessPoint || V3(.6, 1.25, 0)).clone().add(d2.position); rig.add(reins(hp, hp2, .08)); });
    var lantern = new T.PointLight(0xffb060, 0, 14, 1.6); lantern.position.copy(su.lanternPos || V3(1.3, 1.2, 0)); rig.add(lantern);
    var windowGlow = new T.PointLight(0xffb866, 26, 22, 1.7); windowGlow.position.set(0, 1.6, 6.2); g.add(windowGlow);
    var burst = puff(140); burst.position.set(0, ridgeY, 0); g.add(burst);
    village(g, hA, 70, function (k) { var x = -4 + h2(k, 1) * 190, z = -24 - h2(k, 2) * 180; if (x < 16 && z > -36) return null; return { x: x, z: z }; });
    forest(g, hA, 90, function (k) { var x = (h2(k, 21) - .5) * 180, z = 26 - h2(k, 22) * 120; var r = Math.sqrt(x * x + z * z); if (r < 9 || (z > 4 && Math.abs(x + 2) < 9)) return null; return { x: x, z: z }; });
    // diagram
    var z = su.track / 2 + .12, sx = su.strutX || [-1.25, 1.25], top = (su.runnerH || .06) + .02;
    var aL = arrow(1.0, .045, false), aR = arrow(1.0, .045, false), aRx = arrow(1.05, .045, true);
    aRx.rotation.z = Math.PI;
    var lL = label("F/2", .42), lR = label("F/2", .42), lF = label("F", .42);
    ov.add(aL, aR, aRx, lL, lR, lF); ov.matrixAutoUpdate = false;
    var S0 = V3(-17, ridgeY + 7.5, 0);
    function settle(tau) { var ds = .04, dv = .14, zt = 2.6, om = 9.5; return ds * (1 - Math.exp(-zt * tau) * Math.cos(om * tau)) + dv * Math.exp(-zt * tau) * Math.sin(om * tau); }
    function gallop(speed, amp, t) { deer.forEach(function (d) { var L = d.userData.legs, ph = t * speed + d.userData.phase; if (L) { L.fl.rotation.z = Math.sin(ph) * amp; L.fr.rotation.z = Math.sin(ph + 1.2) * amp; L.bl.rotation.z = Math.sin(ph + 3.1) * amp; L.br.rotation.z = Math.sin(ph + 4.3) * amp; } if (d.userData.head) d.userData.head.rotation.z = Math.sin(ph * .5) * .06; d.position.y = .35 + Math.sin(ph * .5) * .06 * (amp > .3 ? 2 : 1); }); }
    function fbd(a, press, delta) {
      ov.matrix.copy(sleigh.matrixWorld); ov.matrixWorldNeedsUpdate = true; setAlpha(ov, a);
      var e0 = -delta * Math.pow(clamp(sx[0] / su.runnerHalf, -1, 1), 2), pr = press * .1;
      aL.position.set(sx[0], top + e0 + .03, z); aR.position.set(sx[1], top + e0 + .03, z);
      aRx.position.set(0, -.04, z);
      lL.position.set(sx[0] - .5, top + .95, z); lR.position.set(sx[1] + .5, top + .95, z); lF.position.set(.42, -.72, z);
    }
    return {
      group: g, overlay: ov, hero: V3(0, ridgeY, 0), ridgeY: ridgeY,
      act: function (name, ts, st, tst, ph) {
        var delta = 0, press = 0, gk = 1, ar = 0;
        rig.rotation.set(0, 0, 0); rig.scale.setScalar(1); burst.material.uniforms.uAge.value = 9; lantern.intensity = 9;
        if (name === "flyby") {
          // an ellipse that crosses the moon as the title camera sees it
          var th = ts * .3 + 1.42, C = V3(28.5, 30.6, -27.8), R = 30, D = 12, rx = .91, rz = .41, fx = .41, fz = -.91;
          rig.position.set(C.x - Math.cos(th) * R * rx + Math.sin(th) * D * fx, C.y + Math.sin(th * 2 + .4) * 2.0, C.z - Math.cos(th) * R * rz + Math.sin(th) * D * fz);
          var tx = Math.sin(th) * R * rx + Math.cos(th) * D * fx, tz = Math.sin(th) * R * rz + Math.cos(th) * D * fz, ty = Math.cos(th * 2 + .4) * 4.0;
          rig.rotation.y = Math.atan2(-tz, tx); rig.rotation.z = Math.atan2(ty, Math.sqrt(tx * tx + tz * tz)) * .7; rig.scale.setScalar(2);
          gallop(9, .55, ts); bend(sleigh, 0, 0, 1, 0);
        } else {
          var t0 = 2.6, tau = ts - t0; if (ph != null && st >= 4) tau = 99;
          if (name === "touchdown" && tau < 0) {
            var u = clamp(ts / t0, 0, 1), e = easeOut(u);
            rig.position.set(lerp(S0.x, 0, e), ridgeY + (S0.y - ridgeY) * Math.pow(1 - u, 1.8), 0);
            rig.rotation.z = -.16 * (1 - u) + .05 * Math.sin(u * 3.1);
            gallop(8, .5, ts);
          } else {
            if (name !== "touchdown") tau = 99;
            rig.position.set(0, ridgeY + .04, 0); delta = settle(tau);
            rig.rotation.z = .035 * Math.exp(-1.3 * tau) * Math.sin(4.2 * tau);
            burst.material.uniforms.uAge.value = tau; gallop(1.6, .12, ts);
            if (name === "touchdown" && st >= 4) { var k = smooth(0, .7, tst); press = .5 - .5 * Math.cos((ph != null ? ph : tst) * 2.4); delta = lerp(delta, .04 + .06 * press, k); gk = 1 - k; ar = k; }
            if (name === "press") { press = .5 - .5 * Math.cos((ph != null ? ph : ts) * 2.4); delta = .04 + .06 * press; gk = 0; ar = 1; }
          }
          bend(sleigh, -delta, 0, su.runnerHalf, ar * (.35 + .65 * press) + (name === "touchdown" ? Math.exp(-2 * Math.max(tau, 0)) * .9 * (tau > 0 ? 1 : 0) : 0));
        }
        var team = name !== "press"; deer.forEach(function (d) { d.visible = team; }); rig.children.forEach(function (c) { if (c.isLine) c.visible = team; });
        ghost(sleigh, gk); rig.updateMatrixWorld(true); fbd(ar, press, delta);
        lamps[0].copy(lantern.getWorldPosition(V3())); lampCols[0].setRGB(1.6, .9, .35);
        lamps[1].set(OA.x, 1.8, OA.z + 6); lampCols[1].setRGB(1.2, .7, .3); lampCols[2].setRGB(0, 0, 0);
      }
    };
  }

  function twoPoint(obj, hf, x, half, lift) {     // stand a sled on the ground at two points, x +- half
    var y0 = hf(x - half, 0), y1 = hf(x + half, 0);
    obj.position.set(x, (y0 + y1) / 2 + (lift || 0), 0); obj.rotation.z = Math.atan2(y1 - y0, 2 * half);
  }

  function buildB() {
    var g = new T.Group(), ov = new T.Group(); g.position.copy(OB);
    g.add(terrain(hB, 520, 200, { x: 30, z: 14, res: .07, cx: 2 }));
    var sled = prepSled(make("pulk", function () { return standIn(2.8, .5, 0x1b6cb0); })); g.add(sled);
    var su = sled.userData, half = 1.2; twoPoint(sled, hB, 0, half, 0);
    var man = make("skier", function () { var q = new T.Group(), b = new T.Mesh(new T.CapsuleGeometry(.25, 1.1, 4, 10), new T.MeshStandardMaterial({ color: 0x1b6cb0 })); b.position.y = .9; q.add(b); q.userData = {}; return q; });
    man.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    var mx = 3.5; man.position.set(mx, hB(mx, 0) + .02, 0); g.add(man);
    var hitchS = (su.hitch || V3(1.9, .3, 0)).clone(), hitchM = (man.userData.hitch || V3(-.25, 1.0, 0)).clone();
    var trace = reins(V3(), V3(1, 0, 0), 0); trace.material.color.set(0xd8c9a0); g.add(trace);
    var z = su.track / 2 + .12, top = (su.runnerH || .03) + .02;
    var aF = arrow(.95, .04, false), r1 = arrow(.62, .036, true), r2 = arrow(.62, .036, true); r1.rotation.z = r2.rotation.z = Math.PI;
    var lF = label("F", .4); ov.add(aF, r1, r2, lF); ov.matrixAutoUpdate = false;
    return {
      group: g, overlay: ov, hero: V3(0, .3, 0), key: V3(-.80, .26, -.42).normalize(), keyInt: 2.6,
      act: function (name, ts, st, tst, ph) {
        var press = 0, delta = .035, gk = 1, ar = 0, L = man.userData.limbs, ph = ts * 1.5;
        if (L) { L.legL.rotation.z = Math.sin(ph) * .16; L.legR.rotation.z = -Math.sin(ph) * .16; if (L.skiL) { L.skiL.rotation.z = -L.legL.rotation.z; L.skiR.rotation.z = -L.legR.rotation.z; } L.armL.rotation.z = .1 - Math.sin(ph) * .22; L.armR.rotation.z = -.1 + Math.sin(ph) * .22; }
        man.rotation.z = -.05 + Math.sin(ph * 2) * .015;
        if (su.flag) { var p = su.flag.geometry.attributes.position, b0 = su.flag.userData.base || (su.flag.userData.base = p.array.slice()); for (var i = 0; i < p.count; i++) { var bx = b0[i * 3], by = b0[i * 3 + 1]; p.setZ(i, b0[i * 3 + 2] + Math.sin(bx * 9 - ts * 7 + by * 4) * .035 * Math.min(1, Math.abs(bx - b0[0]) * 6)); } p.needsUpdate = true; }
        if ((name === "haul" && st >= 4) || name === "press") { var k = name === "press" ? 1 : smooth(0, .7, tst); press = .5 - .5 * Math.cos((ph != null ? ph : name === "press" ? ts : tst) * 2.4); delta = lerp(delta, .05 + .11 * press, k); gk = 1 - k; ar = k; }
        bend(sled, delta, -delta, half, ar * (.3 + .7 * press)); ghost(sled, gk);
        sled.updateMatrixWorld(true);
        var a = hitchS.clone().applyMatrix4(sled.matrix), b = hitchM.clone().add(man.position), pa = trace.geometry.attributes.position;
        for (var j = 0; j <= 12; j++) { var t = j / 12; pa.setXYZ(j, lerp(a.x, b.x, t), lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * .05, lerp(a.z, b.z, t)); } pa.needsUpdate = true;
        ov.matrix.copy(sled.matrixWorld); ov.matrixWorldNeedsUpdate = true; setAlpha(ov, ar);
        aF.position.set(0, top - delta + .02, z); r1.position.set(-half, -.02, z); r2.position.set(half, -.02, z); lF.position.set(.34, top + .9, z);
        lampCols[0].setRGB(0, 0, 0); lampCols[1].setRGB(0, 0, 0); lampCols[2].setRGB(0, 0, 0);
      }
    };
  }

  function buildC() {
    var g = new T.Group(), ov = new T.Group(); g.position.copy(OC);
    g.add(terrain(hC, 420, 180, { x: 44, z: 9, res: .06, cx: -8 }));
    var sled = prepSled(make("kidSled", function () { return standIn(1.0, .36, 0xc8975c); })); g.add(sled);
    var su = sled.userData, half = .46;
    var kid = make("kid"); kid.position.y = (su.deckTop || (su.deckY || .26) + .03); if (su.body) su.body.add(kid); else sled.add(kid);
    prepSled(sled);                        // again, so the kid fades with the body
    var posts = [];
    [[-13, 2.3], [-7.5, -2.3], [-2.6, 2.2], [3.4, -2.2], [9, 2.3]].forEach(function (p, i) {
      var post = make("lanternPost", function () { var q = new T.Group(), m = new T.Mesh(new T.CylinderGeometry(.05, .06, 2.2, 8), new T.MeshStandardMaterial({ color: 0x6b4423 })); m.position.y = 1.1; var l = new T.Mesh(new T.SphereGeometry(.14, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(4, 2.2, .8) })); l.position.y = 2.2; q.add(m, l); q.userData = { lampPos: V3(0, 2.2, 0) }; return q; }, { height: 2.2 });
      post.position.set(p[0], hC(p[0], p[1]) - .05, p[1]); post.rotation.y = p[1] > 0 ? Math.PI : 0; g.add(post); posts.push(post);
      if (i >= 1 && i <= 3) { var pl = new T.PointLight(0xffa850, 4.5, 13, 1.7); pl.position.copy(post.position).add(post.userData.lampPos || V3(0, 2, 0)); g.add(pl); post.userData.light = pl; }
    });
    var sm = make("snowman"); sm.position.set(3.6, hC(3.6, -3.4), -3.4); sm.rotation.y = -1.9; g.add(sm);
    forest(g, hC, 80, function (k) { var x = (h2(k, 31) - .5) * 170, z = (h2(k, 32) - .5) * 150; if (Math.abs(z) < 6.5 || (z > 0 && z < 22 && Math.abs(x) < 16)) return null; return { x: x, z: z }; });
    village(g, hC, 26, function (k) { var x = 30 + h2(k, 41) * 130, z = -20 - h2(k, 42) * 120; return { x: x, z: z }; });
    var z = su.track / 2 + .07, top = (su.runnerH || .025) + .01;
    var aF = arrow(.44, .02, false), r1 = arrow(.3, .017, true), r2 = arrow(.3, .017, true); r1.rotation.z = r2.rotation.z = Math.PI;
    var lF = label("F", .2), lG = label("2.3 g", .2); ov.add(aF, r1, r2, lF, lG); ov.matrixAutoUpdate = false;
    // one run: s(t) from the top of the slope through the dip and up the run-out
    var X0 = -15, X1 = 6.5, LOOP = 6.2;
    function runX(t) { var u = clamp(t / 4.3, 0, 1); return t < 4.3 ? lerp(X0, 0, u * u * (1.9 - .9 * u) ) + 0 : lerp(0, X1, 1 - Math.pow(1 - clamp((t - 4.3) / 1.9, 0, 1), 2.2)); }
    return {
      group: g, overlay: ov, hero: V3(0, .3, 0), key: V3(.55, .30, -.65).normalize(), keyInt: .75,
      act: function (name, ts, st, tst, ph) {
        var hold = name === "hold" || name === "press" || (name === "run" && st >= 3), x = 0, load = 1, gk = 1, ar = 0, press = 0, fade = 1;
        if (!hold) { var tl = ts % LOOP; x = runX(tl); fade = smooth(0, .35, tl) * smooth(LOOP, LOOP - .5, tl); load = 1 + 1.3 * Math.exp(-Math.pow(x / .9, 2)); }
        twoPoint(sled, hC, x, half, 0);
        var delta = .012 + .028 * Math.exp(-Math.pow(x / .5, 2)) * (load - 1) / 1.3;
        if (hold) { var k = name === "run" ? smooth(0, .6, tst) : 1; press = .5 - .5 * Math.cos((ph != null ? ph : name === "run" ? tst : ts) * 2.4); delta = .02 + .045 * press; load = 2.3; if (name !== "hold") { gk = 1 - k * (st >= 4 || name === "press" ? 1 : 0); ar = k; } }
        bend(sled, delta, -delta, half, hold ? ar * (.3 + .7 * press) : (load - 1) * .5); ghost(sled, Math.min(gk, hold ? 1 : fade < .98 ? Math.max(fade, .02) : 1));
        var arms = kid.userData.arms; if (arms) arms.forEach(function (a, i) { a.rotation.x = Math.sin(ts * 9 + i * 2) * .25; });
        var sc = kid.userData.scarf; if (sc && sc.geometry) { var p = sc.geometry.attributes.position, b0 = sc.userData.base || (sc.userData.base = p.array.slice()); for (var i = 0; i < p.count; i++) { var bx = b0[i * 3]; p.setY(i, b0[i * 3 + 1] + Math.sin(bx * 8 + ts * 12) * .03 * Math.min(1, Math.abs(bx) * 3)); } p.needsUpdate = true; }
        sled.updateMatrixWorld(true); ov.matrix.copy(sled.matrixWorld); ov.matrixWorldNeedsUpdate = true; setAlpha(ov, ar);
        aF.position.set(0, top - delta + .01, z); r1.position.set(-half, -.01, z); r2.position.set(half, -.01, z);
        lF.position.set(.16, top + .42, z); lG.position.set(.3, top + .22, z); lG.visible = false;
        posts.forEach(function (p, i) { if (p.userData.light && i - 1 < 3) { lamps[i - 1].copy(p.userData.light.getWorldPosition(V3())); lampCols[i - 1].setRGB(1.5, .8, .3); } });
      }
    };
  }

  function buildD() {
    var g = new T.Group(); g.position.copy(OD);
    g.add(terrain(hD, 200, 90, null));
    var a = prepSled(make("sleigh", function () { return standIn(3.2, 1.1, 0xc5162e); })); a.position.set(-4.6, 0, 0);
    var b = prepSled(make("pulk", function () { return standIn(2.8, .5, 0x1b6cb0); })); b.position.set(.5, 0, 0);
    var c = prepSled(make("kidSled", function () { return standIn(1.0, .36, 0xc8975c); })); c.position.set(4.3, 0, 0);
    var kid = make("kid"); kid.position.y = (c.userData.deckTop || (c.userData.deckY || .26) + .03); if (c.userData.body) c.userData.body.add(kid); else c.add(kid);
    g.add(a, b, c);
    var l1 = new T.PointLight(0xff7a5a, 9, 12, 1.6); l1.position.set(-4.6, 3.2, 3.5);
    var l2 = new T.PointLight(0x6ab8ff, 7, 12, 1.6); l2.position.set(.5, 3, 3.5);
    var l3 = new T.PointLight(0xffc04a, 4, 10, 1.6); l3.position.set(4.3, 2.6, 3);
    g.add(l1, l2, l3);
    forest(g, hD, 46, function (k) { var x = (h2(k, 51) - .5) * 120, z = -16 - h2(k, 52) * 60; return { x: x, z: z }; });
    return {
      group: g, hero: V3(0, .6, 0),
      act: function (name, ts) {
        var part = name === "part";
        [a, b, c].forEach(function (s) { bend(s, 0, 0, 1, 0); s.userData.bend.uGlow.value = 0; });
        a.visible = b.visible = !part; kid.visible = !part; c.userData.bend.uGlow.value = part ? 1.0 + .35 * Math.sin(ts * 2.2) : 0;
        ghost(c, part ? .3 : 1);
        lampCols[0].setRGB(0, 0, 0); lampCols[1].setRGB(0, 0, 0); lampCols[2].setRGB(0, 0, 0);
      }
    };
  }

  /* ---------- shots: one per kind of slide ---------- */
  var E0 = { dim: 0, sl: 0, sr: 0, sb: 0, aurora: 0, dusk: 0, moon: 1, stars: 1, snow: 1, wind: 0 };
  function sh(set, pos, look, fov, act, e, extra) { return Object.assign({ set: set, pos: pos, look: look, fov: fov, act: act, env: Object.assign({}, E0, e || {}) }, extra || {}); }
  var SHOTS = W.SHOTS = {
    title:      sh("A", [-9, 2.4, 30], [1.2, 11.0, 0], 36, "flyby", { sl: .55, aurora: .0 }, { stillT: 0 }),
    close:      sh("A", [-9, 2.4, 30], [-.5, 10.2, 0], 40, "flyby", { sl: .6, aurora: .3 }, { stillT: .35 }),
    part:       sh("D", [6.3, .8, 3.9], [3.55, .75, 0], 24, "part", { sl: .86, dim: .1 }, { orbit: .2 }),
    lineup:     sh("D", [0, 1.2, 16.5], [-.2, 3.3, 0], 27, "lineup", { dim: .0 }),
    ridge:      sh("A", [-1.6, 6.5, 15.5], [-2.3, 6.3, 0], 31, "touchdown", { sl: .82 }, { relY: true, y0: 5.3 }),
    ridgeBoard: sh("A", [-14, 8.2, 31], [-10, 15.5, 0], 36, "parked", { dim: .5, sb: .75 }, { relY: true, y0: 5.3 }),
    ridgePress: sh("A", [4.7, 5.7, 13.5], [3.0, 6.9, 0], 26, "press", { sr: .93, dim: .15 }, { relY: true, y0: 5.3 }),
    villageAir: sh("A", [-30, 30, 34], [40, 16, -70], 42, "parked", { dim: .35, sl: .35 }),
    plateau:    sh("B", [-1.3, 1.25, 11.8], [-.6, 1.2, 0], 27, "haul", { sl: .9, aurora: .72, moon: 0, stars: 1.2, wind: 1, snow: .7 }),
    plateauBoard: sh("B", [-9, 1.6, 19], [-6, 7.4, 0], 38, "still", { dim: .66, sb: .7, aurora: .6, moon: 0, stars: 1.2, wind: 1, snow: .7 }),
    dip:        sh("C", [-1.25, .95, 5.6], [-.95, .52, 0], 27, "run", { sl: .84, dusk: 1, moon: 0, stars: .6, snow: .8 }),
    dipBoard:   sh("C", [1.5, 2.6, 15], [6, 7.2, -4], 38, "hold", { dim: .55, sb: .7, dusk: 1, moon: 0, stars: .6, snow: .8 }),
    compare:    sh("D", [0, 1.1, 17], [0, 5.5, 0], 30, "lineup", { dim: .45 }),
    board:      sh("A", [-14, 8.2, 31], [-10, 16.5, 0], 36, "parked", { dim: .62, sb: .75 }, { relY: true, y0: 5.3 })
  };

  function activate(name) {
    Object.keys(sets).forEach(function (k) { var on = k === name; sets[k].group.visible = on; if (sets[k].overlay) sets[k].overlay.visible = on; });
    cur = sets[name];
    var o = cur.group.position;
    moonLight.target.position.copy(o).add(cur.hero); moonLight.position.copy(moonLight.target.position).add((cur.key || MOON).clone().multiplyScalar(60));
    fill.position.copy(o).add(V3(-6, 9, 22)); fill.target.position.copy(o).add(cur.hero);
  }
  function shotCam(s) {
    var o = sets[s.set].group.position, dy = s.relY ? (sets.A.ridgeY - (s.y0 || 5.3)) : 0;
    return { pos: V3(s.pos[0], s.pos[1] + dy, s.pos[2]).add(o), look: V3(s.look[0], s.look[1] + dy, s.look[2]).add(o), fov: s.fov };
  }

  W.go = function (name, st, immediate, start) {
    if (!W.ok) return;
    var s = SHOTS[name] || SHOTS.board, same = name === shotName;
    if (same) { actStart = start || 0; W.setStep(st || 0); return; }
    step = st || 0; actStart = start || 0;
    function began() { tAct = step >= actStart ? clockT : null; }
    var prev = shotName ? SHOTS[shotName] : null; shotName = name;
    var target = shotCam(s), setChange = !prev || prev.set !== s.set;
    function cut() { activate(s.set); cam.pos.copy(target.pos); cam.look.copy(target.look); cam.fov = target.fov; Object.assign(env, s.env); tween = 1; tEnter = clockT; tStep = clockT; began(); }
    if (immediate || still || !prev) { cut(); wipe.t = -1; return; }
    if (setChange) { wipe.t = 0; wipe.pending = cut; }
    else { from = { pos: cam.pos.clone(), look: cam.look.clone(), fov: cam.fov }; to = target; envFrom = Object.assign({}, env); envTo = s.env; tween = 0; tweenDur = 1.5; tEnter = clockT; tStep = clockT; began(); }
  };
  W.setStep = function (st) { if (st !== step) { step = st; tStep = clockT; } if (tAct == null && step >= actStart) tAct = clockT; if (step < actStart) tAct = null; };

  /* baubles: glass spheres drawn in screen space behind the index formulas */
  W.setBaubles = function (els) {
    if (!W.ok) return;
    baubles.forEach(function (b) { hud.remove(b.mesh); });
    baubles = (els || []).map(function (el, i) {
      var c = new T.Color(getComputedStyle(el).getPropertyValue("--acc").trim() || "#c5162e");
      var m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthTest: false, uniforms: { uColor: { value: c }, uTime: { value: 0 }, uAlpha: { value: 0 }, uSeed: { value: i * 2.3 } }, vertexShader: S.passVert, fragmentShader: S.baubleFrag }));
      hud.add(m); return { el: el, mesh: m };
    });
  };

  function resize() {
    var st = document.getElementById("stage"), k = Math.min(innerWidth / 1920, innerHeight / 1080); stageScale = k;
    var pr = Math.min(window.devicePixelRatio || 1, W.quality >= 2 ? 1.5 : W.quality === 1 ? 1 : .75);
    if (still) { k = 1; pr = 1; }
    var w = Math.max(320, Math.round(1920 * k * pr)), h = Math.max(180, Math.round(1080 * k * pr));
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); composer.setSize(w, h);
    snow.material.uniforms.uPx.value = h / 1080;
    Object.keys(sets).forEach(function (n) { sets[n].group.traverse(function (o) { if (o.isPoints && o.material.uniforms && o.material.uniforms.uPx) o.material.uniforms.uPx.value = h / 1080; }); });
  }
  W.resize = function () { if (W.ok) resize(); };
  W.setQuality = function (q) {
    W.quality = q; if (!W.ok) return;
    bloom.enabled = q >= 1; sky.material.defines.AURORA_STEPS = q >= 2 ? 26 : q === 1 ? 16 : 10; sky.material.needsUpdate = true;
    renderer.shadowMap.enabled = q >= 1; resize();
  };

  var frames = 0, slow = 0, crawl = 0, last = 0;
  function frame(now) {
    if (!W.ok) return;
    if (!still) requestAnimationFrame(frame);
    var dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
    if (!still) { clockT += dt; if (dt > .030) slow++; if (dt > .12) crawl++; if (++frames >= 150) { if (crawl > 100 && W.quality === 0) { W.ok = false; if (W.onGiveUp) W.onGiveUp(); return; } if (slow > 85 && W.quality > 0) W.setQuality(W.quality - 1); frames = slow = crawl = 0; } }
    render();
  }
  function render() {
    var s = SHOTS[shotName]; if (!s || !cur) return;
    // whiteout wipe between sets
    var wv = 0;
    if (wipe.t >= 0) { wipe.t += 1 / 60; var up = .38, down = .7; if (wipe.pending && wipe.t >= up) { wipe.pending(); wipe.pending = null; } wv = wipe.t < up ? wipe.t / up : 1 - (wipe.t - up) / down; if (wipe.t > up + down) { wipe.t = -1; wv = 0; } }
    if (tween < 1) { tween = Math.min(1, tween + (1 / 60) / tweenDur); var e = easeIO(tween); cam.pos.lerpVectors(from.pos, to.pos, e); cam.look.lerpVectors(from.look, to.look, e); cam.fov = lerp(from.fov, to.fov, e); Object.keys(envTo).forEach(function (k) { env[k] = lerp(envFrom[k], envTo[k], e); }); }
    var ts = still && stillT != null ? stillT : (tAct == null ? 0 : clockT - tAct), tst = still ? 99 : clockT - tStep;
    if (still && stillT == null) ts = s.stillT != null ? s.stillT : 40;
    cur.act(s.act, ts, step, tst, still ? (stillT != null ? stillT : 1.309) : null);
    var o = cam.pos.clone();
    if (s.orbit && tween >= 1) { var a = Math.sin(ts * .35) * s.orbit, c = cam.look, dx = o.x - c.x, dz = o.z - c.z; o.x = c.x + dx * Math.cos(a) - dz * Math.sin(a); o.z = c.z + dx * Math.sin(a) + dz * Math.cos(a); }
    else if (!still) { o.x += Math.sin(clockT * .21) * .06; o.y += Math.sin(clockT * .17) * .035; }   // a hand on the camera
    camera.position.copy(o); camera.lookAt(cam.look); if (camera.fov !== cam.fov) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
    var su = sky.material.uniforms; su.uTime.value = clockT + 20; su.uAurora.value = env.aurora; su.uDusk.value = env.dusk; su.uMoon.value = env.moon; su.uStars.value = env.stars;
    var sn = snow.material.uniforms; sn.uTime.value = clockT + 50; sn.uCam.value.copy(camera.position); sn.uOpacity.value = env.snow * .9; sn.uWind.value.set(lerp(.5, 5.5, env.wind), lerp(-1.25, -.45, env.wind), .25); sn.uGust.value = env.wind;
    for (var i = 0; i < 3; i++) { sn.uLampPos.value[i].copy(lamps[i]); sn.uLampCol.value[i].set(lampCols[i].r, lampCols[i].g, lampCols[i].b); }
    moonLight.intensity = cur.keyInt != null ? cur.keyInt : 2.3; hemi.intensity = lerp(.9, .7, env.dusk) - env.aurora * .35;
    hemi.color.setRGB(lerp(.20, .34, env.dusk) + env.aurora * .0, lerp(.32, .42, env.dusk) + env.aurora * .22, lerp(.62, .72, env.dusk));
    scene.fog.color.setRGB(lerp(.025, .075, env.dusk), lerp(.045, .06, env.dusk), lerp(.10, .11, env.dusk)); scene.fog.density = lerp(.0085, .010, env.dusk);
    var gu = grade.uniforms; gu.uTime.value = clockT; gu.uDim.value = env.dim; gu.uScrimL.value = env.sl; gu.uScrimR.value = env.sr; gu.uScrimB.value = env.sb; gu.uWipe.value = wv;
    composer.render();
    renderer.autoClear = false; renderer.clearDepth();
    if (cur.overlay) renderer.render(overlay, camera);
    if (baubles.length && !bgOnly) {
      var sr = document.getElementById("stage").getBoundingClientRect(), k = sr.width / 1920;
      baubles.forEach(function (b) { var r = b.el.getBoundingClientRect(), on = b.el.offsetParent !== null && parseFloat(getComputedStyle(b.el.closest("[data-step]") || b.el).opacity) > .02; b.mesh.visible = on && r.width > 2; if (!b.mesh.visible) return; var d = r.width / k; b.mesh.scale.set(d, d, 1); b.mesh.position.set((r.left - sr.left) / k + d / 2, 1080 - ((r.top - sr.top) / k + d / 2), 0); b.mesh.material.uniforms.uTime.value = clockT; b.mesh.material.uniforms.uAlpha.value = parseFloat(getComputedStyle(b.el.closest("[data-step]") || b.el).opacity); });
      renderer.render(hud, hudCam);
    }
    renderer.autoClear = true;
  }
  W.renderNow = function () { if (W.ok) { render(); render(); } };
  /* average milliseconds per frame over n frames, GPU work included */
  W.bench = function (n) { var gl = renderer.getContext(), t = performance.now(); for (var i = 0; i < n; i++) { clockT += 1 / 60; render(); gl.finish(); } return (performance.now() - t) / n; };

  W.init = function (canvas, opts) {
    opts = opts || {}; still = !!opts.still; stillT = opts.t != null ? opts.t : null; bgOnly = !!opts.bgOnly;
    try {
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: still });
      if (!renderer.getContext()) throw new Error("no context");
    } catch (e) { console.warn("WebGL unavailable", e); return false; }
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NoToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); scene.fog = new T.FogExp2(0x070c1a, .0085);
    overlay = new T.Scene(); hud = new T.Scene(); hudCam = new T.OrthographicCamera(0, 1920, 1080, 0, -1, 1);
    camera = new T.PerspectiveCamera(32, 16 / 9, .1, 900);
    hemi = new T.HemisphereLight(0x3a5a9a, 0x141c30, 1.0); scene.add(hemi);
    moonLight = new T.DirectionalLight(0xbcd4ff, 2.3); moonLight.castShadow = true; moonLight.shadow.mapSize.set(2048, 2048);
    var sc = moonLight.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 5; sc.far = 140; moonLight.shadow.bias = -.0006; moonLight.shadow.normalBias = .03;
    scene.add(moonLight, moonLight.target);
    fill = new T.DirectionalLight(0x9db8ff, .85); scene.add(fill, fill.target);
    sky = new T.Mesh(new T.SphereGeometry(1, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false, defines: { AURORA_STEPS: 26 },
      uniforms: { uTime: { value: 0 }, uAurora: { value: 0 }, uDusk: { value: 0 }, uStars: { value: 1 }, uMoon: { value: 1 }, uMoonDir: { value: MOON } }, vertexShader: S.skyVert, fragmentShader: S.skyFrag }));
    sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
    var N = 9000, seed = new Float32Array(N * 4); for (var i = 0; i < N * 4; i++) seed[i] = Math.random();
    var sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(new Float32Array(N * 3), 3)); sg.setAttribute("aSeed", new T.BufferAttribute(seed, 4));
    snow = new T.Points(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: S.snowVert, fragmentShader: S.snowFrag,
      uniforms: { uTime: { value: 0 }, uBox: { value: 46 }, uSize: { value: 62 }, uPx: { value: 1 }, uGust: { value: 0 }, uOpacity: { value: 1 }, uCam: { value: V3() }, uWind: { value: V3(.5, -1.2, .25) },
        uLampPos: { value: [V3(), V3(), V3()] }, uLampCol: { value: [V3(), V3(), V3()] } } }));
    snow.frustumCulled = false; snow.renderOrder = 5; scene.add(snow);
    if (still) { var r = 1; var rnd = function () { r = (r * 16807) % 2147483647; return r / 2147483647; }; for (var j = 0; j < N * 4; j++) seed[j] = rnd(); }
    sets.A = buildA(); sets.B = buildB(); sets.C = buildC(); sets.D = buildD();
    Object.keys(sets).forEach(function (k) { scene.add(sets[k].group); if (sets[k].overlay) overlay.add(sets[k].overlay); });
    composer = new T.EffectComposer(renderer);
    composer.addPass(new T.RenderPass(scene, camera));
    bloom = new T.UnrealBloomPass(new T.Vector2(960, 540), .5, .7, 1.0); composer.addPass(bloom);
    grade = new T.ShaderPass({ uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uDim: { value: 0 }, uWipe: { value: 0 }, uGrain: { value: .035 }, uVig: { value: .42 }, uScrimL: { value: 0 }, uScrimR: { value: 0 }, uScrimB: { value: 0 } }, vertexShader: S.passVert, fragmentShader: S.gradeFrag });
    composer.addPass(grade);
    var out = new T.OutputPass(); composer.addPass(out); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    W.ok = true; resize(); addEventListener("resize", resize);
    if (!still) requestAnimationFrame(frame);
    return true;
  };
})();
