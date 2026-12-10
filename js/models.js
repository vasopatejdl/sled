/* Stylised 3D models for the night world, built from code: no files to load.
   Classic script: adds factories to window.SledModels. Units are metres; +X is forward,
   +Y up; sleds are symmetric about z = 0 and stand with the runner underside on y = 0,
   the flat part of the runner centred on x = 0.

   Every sled exposes in userData: runnerMaterial (shared by its two runners; world.js bends
   them in the vertex shader), struts (Groups at each station), strutX, body (everything the
   struts carry), runnerHalf, track, runnerB, runnerH, deckY. */
(function () {
  "use strict";
  var T = window.THREE; if (!T) return;
  var M = (window.SledModels = window.SledModels || {});
  var V3 = function (x, y, z) { return new T.Vector3(x, y, z); };
  var UP = V3(0, 1, 0);
  function std(color, rough, metal, extra) { return new T.MeshStandardMaterial(Object.assign({ color: color, roughness: rough == null ? .7 : rough, metalness: metal || 0 }, extra || {})); }
  function mesh(geo, m) { var o = new T.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; return o; }
  function at(o, x, y, z) { o.position.set(x, y, z); return o; }
  function box(w, h, d, m, r) { return mesh(r ? new T.RoundedBoxGeometry(w, h, d, 3, r) : new T.BoxGeometry(w, h, d), m); }
  function ball(r, m, sx, sy, sz) { var o = mesh(new T.SphereGeometry(r, 24, 16), m); if (sx) o.scale.set(sx, sy, sz); return o; }
  function limb(a, b, r, m) {               // a capsule from a to b
    var d = b.clone().sub(a), o = mesh(new T.CapsuleGeometry(r, d.length(), 6, 14), m);
    o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(UP, d.clone().normalize()); return o;
  }
  function rod(a, b, r, m) { var d = b.clone().sub(a), o = mesh(new T.CylinderGeometry(r, r, d.length(), 10), m); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(UP, d.clone().normalize()); return o; }
  function tube(pts, r, m, seg) { return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), seg || 40, r, 8, false), m); }
  function canvasTex(w, h, draw) { var c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }

  var COL = { red: 0xc5162e, redD: 0x8e0f22, santa: 0xe0233c, brass: 0xe0a526, pine: 0x17795a, blue: 0x1b6cb0, blueL: 0x86b9e4, wood: 0xc8975c, woodD: 0x9a6c38, skin: 0xf2c7a2, dark: 0x1a2233, snow: 0xeaf1fb, fur: 0xf4f1ea };
  function runnerMat() { return new T.MeshStandardMaterial({ color: 0xdde6f2, metalness: .25, roughness: .45 }); }

  /* a runner: a side profile (points along the underside, in x-y) swept to a bar b wide and h deep */
  function runner(path, b, h, z, m) {
    var n = path.length, up = [], lo = [];
    for (var i = 0; i < n; i++) {
      var p = path[i], a = path[Math.max(0, i - 1)], c = path[Math.min(n - 1, i + 1)], tx = c.x - a.x, ty = c.y - a.y, l = Math.hypot(tx, ty) || 1;
      lo.push(new T.Vector2(p.x, p.y)); up.push(new T.Vector2(p.x - ty / l * h, p.y + tx / l * h));
    }
    var s = new T.Shape(lo.concat(up.reverse()));
    var g = new T.ExtrudeGeometry(s, { depth: b - .012, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 2, curveSegments: 1 });
    g.translate(0, 0, z - (b - .012) / 2); g.computeVertexNormals();
    return mesh(g, m);
  }
  function arc(cx, cy, r0, r1, a0, a1, n) { var out = []; for (var i = 0; i <= n; i++) { var t = i / n, a = (a0 + (a1 - a0) * t) * Math.PI / 180, r = r0 + (r1 - r0) * t; out.push(new T.Vector2(cx + r * Math.cos(a), cy + r * Math.sin(a))); } return out; }
  function flat(x0, x1, n) { var out = []; for (var i = 0; i <= n; i++) out.push(new T.Vector2(x0 + (x1 - x0) * i / n, 0)); return out; }
  function finish(g, ud) { g.userData = Object.assign(g.userData || {}, ud); g.userData.bbox = new T.Box3().setFromObject(g); return g; }
  function present(color, ribbon, s) {
    var g = new T.Group(), rm = std(ribbon, .5);
    g.add(box(s, s, s, std(color, .55), s * .06), box(s * 1.02, s * 1.02, s * .16, rm), box(s * .16, s * 1.02, s * 1.02, rm));
    var bow = mesh(new T.TorusGeometry(s * .14, s * .045, 8, 16), rm); bow.position.set(-s * .12, s * .56, 0); bow.rotation.y = Math.PI / 2;
    var bow2 = bow.clone(); bow2.position.x = s * .12; g.add(bow, bow2); return g;
  }
  M.present = function (o) { o = o || {}; return present(o.color || COL.brass, o.ribbon || COL.red, o.size || .3); };

  /* ---------------- Santa's sleigh ---------------- */
  M.sleigh = function () {
    var g = new T.Group(), rm = runnerMat(), brass = std(COL.brass, .32, .85), red = std(COL.red, .38, .1), redD = std(COL.redD, .5, .1);
    var path = arc(-1.6, .25, .25, .25, 180, 270, 8).concat(flat(-1.6, 1.6, 72).slice(1), arc(1.6, .46, .46, .46, -90, 60, 22).slice(1), arc(1.6, .46, .46, .15, 60, 320, 36).slice(1));
    var track = 1.1, b = .07, h = .06;
    g.add(runner(path, b, h, track / 2, rm), runner(path, b, h, -track / 2, rm));
    var strutX = [-1.25, 1.25], struts = strutX.map(function (x) {
      var s = new T.Group(); s.position.set(x, 0, 0);
      [1, -1].forEach(function (k) {
        var z = k * track / 2;
        s.add(tube([V3(0, h, z), V3(.05 * Math.sign(-x), .2, z), V3(0, .36, z * .92), V3(0, .5, z * .84)], .028, brass, 16));
        s.add(tube([V3(0, .5, z * .84), V3(Math.sign(-x) * .22, .34, z * .9), V3(Math.sign(-x) * .42, h, z)], .02, brass, 16));
      });
      s.add(rod(V3(0, .47, -track * .43), V3(0, .47, track * .43), .024, brass));
      g.add(s); return s;
    });
    // the tub: two side panels and a shell (back, floor, dash) between them
    var body = new T.Group(); g.add(body);
    var outer = new T.Path();                       // back scroll tip, down the back, along the floor, up the dash
    outer.moveTo(-1.63, 1.52); outer.bezierCurveTo(-1.50, 1.30, -1.44, .92, -1.36, .74); outer.quadraticCurveTo(-1.30, .5, -1.08, .5);
    outer.lineTo(1.02, .5); outer.quadraticCurveTo(1.27, .5, 1.33, .74); outer.bezierCurveTo(1.38, .95, 1.44, 1.10, 1.60, 1.20);
    var op = outer.getPoints(14), side = new T.Shape();
    side.moveTo(op[0].x, op[0].y); op.slice(1).forEach(function (p) { side.lineTo(p.x, p.y); });
    side.bezierCurveTo(1.68, 1.30, 1.60, 1.42, 1.47, 1.36);          // dash scroll
    side.bezierCurveTo(1.30, 1.26, 1.10, .98, .70, .96); side.lineTo(-.20, .96);
    side.bezierCurveTo(-.75, .98, -1.08, 1.22, -1.26, 1.60);          // sweep up to the back
    side.bezierCurveTo(-1.36, 1.80, -1.62, 1.82, -1.66, 1.64); side.bezierCurveTo(-1.67, 1.58, -1.65, 1.54, -1.63, 1.52);
    var W2 = .47, pg = new T.ExtrudeGeometry(side, { depth: .035, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2, curveSegments: 14 });
    [1, -1].forEach(function (k) { var p = mesh(pg, red); p.position.z = k * W2 - (k > 0 ? 0 : .035); body.add(p); });
    var inner = op.map(function (p, i) { var a = op[Math.max(0, i - 1)], c = op[Math.min(op.length - 1, i + 1)], tx = c.x - a.x, ty = c.y - a.y, l = Math.hypot(tx, ty) || 1; return new T.Vector2(p.x - ty / l * .05, p.y + tx / l * .05); });
    var shell = mesh(new T.ExtrudeGeometry(new T.Shape(op.concat(inner.reverse())), { depth: W2 * 2, bevelEnabled: false }), redD); shell.position.z = -W2; body.add(shell);
    // brass rails along the rim and a swoosh on each flank
    var rim = side.getPoints(14).slice(op.length - 1), trimPts = function (z) { return rim.map(function (p) { return V3(p.x, p.y, z); }); };
    [1, -1].forEach(function (k) {
      body.add(tube(trimPts(k * (W2 + .03)), .024, brass, 90));
      body.add(tube([V3(-1.30, .78, k * (W2 + .055)), V3(-.6, .64, k * (W2 + .055)), V3(.4, .66, k * (W2 + .055)), V3(1.22, .86, k * (W2 + .055))], .016, brass, 40));
    });
    body.add(at(box(.5, .08, W2 * 1.9, redD, .02), .3, .88, 0));   // seat
    // sack and presents
    var sack = new T.Group(), green = std(COL.pine, .85);
    sack.add(at(ball(.5, green, 1.12, 1.18, .86), -.66, 1.22, 0));
    var neck = mesh(new T.ConeGeometry(.2, .34, 16), green); neck.position.set(-.92, 1.86, 0); neck.rotation.z = .5; sack.add(neck);
    var tie = mesh(new T.TorusGeometry(.105, .028, 8, 20), brass); tie.position.set(-.86, 1.76, 0); tie.rotation.set(Math.PI / 2, .5, 0); sack.add(tie);
    [[COL.brass, COL.red, .3, -.26, 1.56, .2, .3], [COL.blue, 0xffffff, .26, -.5, 1.78, -.18, -.25], [COL.santa, COL.brass, .22, -.1, 1.34, -.22, .5]].forEach(function (p) {
      var pr = present(p[0], p[1], p[2]); pr.position.set(p[3], p[4], p[5]); pr.rotation.set(.2, p[6], .25); sack.add(pr);
    });
    body.add(sack);
    // Santa
    var santa = new T.Group(), coat = std(COL.santa, .7), fur = std(COL.fur, .95), skin = std(COL.skin, .7), dk = std(COL.dark, .6);
    santa.add(at(ball(.36, coat, 1, 1.08, .95), .3, 1.24, 0));
    var belt = mesh(new T.CylinderGeometry(.352, .365, .09, 28), dk); belt.position.set(.3, 1.14, 0); santa.add(belt);
    santa.add(at(box(.05, .11, .12, brass, .012), .655, 1.14, 0));
    var hem = mesh(new T.TorusGeometry(.33, .05, 10, 28), fur); hem.position.set(.3, .98, 0); hem.rotation.x = Math.PI / 2; santa.add(hem);
    var head = new T.Group(); head.position.set(.36, 1.72, 0); santa.add(head);
    head.add(ball(.17, skin));
    head.add(at(ball(.17, fur, 1.0, 1.15, .98), .07, -.13, 0));                // beard
    head.add(at(ball(.07, fur, 1.4, .6, 1.1), .15, -.035, .06), at(ball(.07, fur, 1.4, .6, 1.1), .15, -.035, -.06)); // moustache
    head.add(at(ball(.04, std(0xe79a80, .6)), .175, .0, 0));                   // nose
    head.add(at(ball(.018, dk), .15, .055, .065), at(ball(.018, dk), .15, .055, -.065));
    var hat = new T.Group(); hat.position.set(-.02, .1, 0); hat.rotation.z = .42; head.add(hat);
    hat.add(at(mesh(new T.ConeGeometry(.165, .36, 20), coat), 0, .19, 0));
    var brim = mesh(new T.TorusGeometry(.16, .05, 10, 24), fur); brim.rotation.x = Math.PI / 2; brim.position.y = .02; hat.add(brim);
    hat.add(at(ball(.065, fur), -.02, .40, 0));
    var hands = [];
    [1, -1].forEach(function (k) {
      var sh = V3(.36, 1.44, k * .3), hd = V3(.86, 1.26, k * .2);
      santa.add(limb(sh, hd, .085, coat)); santa.add(at(ball(.095, fur, 1, .7, 1), hd.x - .05, hd.y + .02, hd.z)); santa.add(at(ball(.085, std(COL.pine, .8)), hd.x + .04, hd.y - .01, hd.z)); hands.push(V3(hd.x + .08, hd.y, hd.z));
    });
    body.add(santa);
    // lantern on the dash
    var lp = V3(1.5, 1.56, 0);
    body.add(rod(V3(1.5, 1.34, 0), V3(1.5, 1.47, 0), .018, brass));
    var glass = mesh(new T.CylinderGeometry(.055, .065, .13, 12), new T.MeshStandardMaterial({ color: 0xffc070, emissive: 0xff9a3a, emissiveIntensity: 2.2, roughness: .3 })); glass.position.copy(lp); glass.castShadow = false; body.add(glass);
    body.add(at(mesh(new T.ConeGeometry(.085, .07, 12), brass), lp.x, lp.y + .1, 0));
    return finish(g, { runnerMaterial: rm, struts: struts, strutX: strutX, body: body, runnerHalf: 1.6, track: track, runnerB: b, runnerH: h, deckY: .5, santa: santa, sack: sack, lantern: glass, lanternPos: lp, reinPoints: hands });
  };

  /* ---------------- the explorer's sledge (Nansen type) ---------------- */
  M.pulk = function () {
    var g = new T.Group(), rm = runnerMat(), wood = std(COL.wood, .7), woodD = std(COL.woodD, .75), lash = std(0x2a2118, .9);
    var path = arc(-1.4, .5, .5, .5, 252, 270, 4).concat(flat(-1.4, 1.4, 70).slice(1), arc(1.4, .8, .8, .8, -90, -35, 16).slice(1));
    var track = .5, b = .09, h = .035;
    g.add(runner(path, b, h, track / 2, rm), runner(path, b, h, -track / 2, rm));
    var strutX = [-1.1, 0, 1.1], railY = .215, struts = strutX.map(function (x) {
      var s = new T.Group(); s.position.set(x, 0, 0);
      [1, -1].forEach(function (k) { s.add(at(box(.035, railY - h, .035, woodD, .006), 0, (railY + h) / 2, k * track / 2)); s.add(at(box(.06, .035, .06, lash, .01), 0, h + .02, k * track / 2), at(box(.06, .035, .06, lash, .01), 0, railY - .025, k * track / 2)); });
      s.add(at(box(.035, .03, track + .06, woodD, .006), 0, railY - .02, 0));
      g.add(s); return s;
    });
    var body = new T.Group(); g.add(body);
    [1, -1].forEach(function (k) {
      body.add(at(box(2.95, .032, .04, wood, .008), .1, railY + .012, k * track / 2));
      body.add(tube([V3(1.55, railY + .012, k * track / 2), V3(1.85, .27, k * track / 2), V3(2.03, .345, k * track / 2)], .017, wood, 12));
    });
    body.add(tube([V3(2.03, .345, track / 2), V3(2.12, .36, 0), V3(2.03, .345, -track / 2)], .017, wood, 12));   // the bow
    for (var i = -3; i <= 3; i++) body.add(at(box(.05, .014, track - .02, wood), i * .4, railY + .034, 0));          // deck slats
    // cargo
    var blue = std(COL.blue, .85), blueL = std(COL.blueL, .85), sand = std(0xd8c9a0, .9);
    function bag(r, len, m, x, y, sy) { var o = mesh(new T.CapsuleGeometry(r, len, 8, 20), m); o.rotation.z = Math.PI / 2; o.scale.set(sy, 1, 1); o.position.set(x, y, 0); return o; }
    body.add(bag(.235, 1.05, blue, -.38, .47, .84), bag(.2, .5, blueL, .78, .44, .86), bag(.105, .9, sand, -.3, .72, 1));
    [-.78, -.38, .02, .62, .94].forEach(function (x, i) { var r = i < 3 ? .242 : .206, t = mesh(new T.TorusGeometry(r, .013, 6, 26), lash); t.rotation.y = Math.PI / 2; t.scale.set(1, .85, 1); t.position.set(x, i < 3 ? .47 : .44, 0); body.add(t); });
    body.add(tube([V3(-.9, .66, .12), V3(-.38, .8, -.08), V3(.1, .64, .12), V3(.6, .6, -.1), V3(1.0, .5, .1)], .012, lash, 30));
    body.add(rod(V3(-.9, .8, -.17), V3(.55, .66, -.19), .016, woodD));                                                 // shovel
    var blade = box(.26, .012, .2, std(0x8f9aa8, .4, .7), .004); blade.position.set(.66, .65, -.19); blade.rotation.z = -.1; body.add(blade);
    // flag
    body.add(rod(V3(-1.3, railY, 0), V3(-1.3, 1.32, 0), .012, woodD));
    var fg = new T.PlaneGeometry(.44, .27, 14, 8); fg.translate(.22, 0, 0);
    var flag = mesh(fg, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8, map: canvasTex(176, 108, function (x, w, hh) { x.fillStyle = "#fff"; x.fillRect(0, 0, w, hh); x.fillStyle = "#003580"; x.fillRect(w * .28, 0, w * .17, hh); x.fillRect(0, hh * .36, w, hh * .28); }) }));
    flag.position.set(-1.29, 1.17, 0); body.add(flag);
    return finish(g, { runnerMaterial: rm, struts: struts, strutX: strutX, body: body, runnerHalf: 1.4, track: track, runnerB: b, runnerH: h, deckY: railY, flag: flag, hitch: V3(2.1, .36, 0) });
  };

  /* ---------------- the kids' sled, and the kid ---------------- */
  M.kidSled = function () {
    var g = new T.Group(), rm = runnerMat(), wood = std(COL.wood, .5), woodD = std(COL.woodD, .6);
    var path = arc(-.5, .1, .1, .1, 235, 270, 4).concat(flat(-.5, .5, 64).slice(1), arc(.5, .128, .128, .128, -90, 92, 22).slice(1));
    var track = .36, b = .035, h = .028, deckY = .245;
    g.add(runner(path, b, h, track / 2, rm), runner(path, b, h, -track / 2, rm));
    var strutX = [-.38, .38], struts = strutX.map(function (x) {
      var s = new T.Group(); s.position.set(x, 0, 0);
      [1, -1].forEach(function (k) { s.add(at(box(.03, deckY - h, .03, woodD, .005), 0, (deckY + h) / 2, k * track / 2)); });
      s.add(at(box(.03, .026, track + .03, woodD, .005), 0, deckY - .016, 0));
      g.add(s); return s;
    });
    var body = new T.Group(); g.add(body);
    [1, -1].forEach(function (k) { body.add(at(box(1.06, .03, .034, woodD, .006), -.02, deckY + .012, k * track / 2)); });
    for (var i = 0; i < 5; i++) body.add(at(box(1.0, .016, .062, wood, .007), -.03, deckY + .036, (i - 2) * .078));
    body.add(at(box(.036, .02, track + .05, woodD, .005), .44, deckY + .03, 0));
    body.add(tube([V3(.5, deckY + .02, .15), V3(.72, .2, .1), V3(.78, .12, 0), V3(.72, .2, -.1), V3(.5, deckY + .02, -.15)], .008, std(0xe9dfc8, .9), 30));
    return finish(g, { runnerMaterial: rm, struts: struts, strutX: strutX, body: body, runnerHalf: .5, track: track, runnerB: b, runnerH: h, deckY: deckY, deckTop: deckY + .045 });
  };
  M.kid = function () {
    var g = new T.Group(), jacket = std(COL.pine, .8), trousers = std(0x22304e, .85), skin = std(COL.skin, .7), redM = std(COL.red, .8), fur = std(COL.fur, .95), dk = std(COL.dark, .6), gold = std(0xf4b41a, .8, 0, { side: T.DoubleSide });
    g.add(at(mesh(new T.CapsuleGeometry(.115, .15, 6, 16), jacket), -.08, .25, 0));
    [1, -1].forEach(function (k) {
      g.add(limb(V3(-.04, .1, k * .07), V3(.19, .2, k * .085), .058, trousers)); g.add(limb(V3(.19, .2, k * .085), V3(.34, .06, k * .085), .05, trousers));
      g.add(at(box(.13, .075, .085, std(0x6b4423, .8), .025), .38, .045, k * .085));
    });
    var head = new T.Group(); head.position.set(-.06, .5, 0); g.add(head);
    head.add(ball(.105, skin));
    var cap = mesh(new T.SphereGeometry(.112, 24, 12, 0, Math.PI * 2, 0, Math.PI * .5), redM); cap.position.y = .012; cap.rotation.z = .12; head.add(cap);
    var band = mesh(new T.TorusGeometry(.108, .024, 8, 24), fur); band.rotation.x = Math.PI / 2; band.rotation.y = -.12; band.position.y = .018; head.add(band);
    head.add(at(ball(.042, fur), -.02, .135, 0));
    head.add(at(ball(.013, dk), .092, .0, .04), at(ball(.013, dk), .092, .0, -.04));
    var smile = mesh(new T.TorusGeometry(.036, .007, 6, 14, Math.PI), dk); smile.position.set(.094, -.03, 0); smile.rotation.set(0, Math.PI / 2, Math.PI); head.add(smile);
    var arms = [1, -1].map(function (k) {
      var a = new T.Group(); a.position.set(-.07, .37, k * .12);
      a.add(limb(V3(0, 0, 0), V3(-.01, .19, k * .15), .04, jacket)); a.add(at(ball(.046, redM), -.012, .245, k * .19)); g.add(a); return a;
    });
    var wrap = mesh(new T.TorusGeometry(.085, .03, 8, 20), gold); wrap.rotation.x = Math.PI / 2; wrap.position.set(-.07, .395, 0); g.add(wrap);
    var sg = new T.PlaneGeometry(.44, .055, 18, 1); sg.translate(-.22, 0, 0);
    var scarf = mesh(sg, gold); scarf.position.set(-.14, .40, .03); scarf.rotation.x = -.5; g.add(scarf);
    g.userData = { arms: arms, scarf: scarf, head: head };
    return g;
  };

  /* ---------------- the cottage ---------------- */
  M.house = function () {
    var g = new T.Group(), HX = 3.4, HZ = 4, WH = 2.6, RISE = 2.6, s = RISE / HX, EAVE = .45;
    var boards = canvasTex(256, 256, function (x, w, h) { x.fillStyle = "#a8262b"; x.fillRect(0, 0, w, h); for (var i = 0; i < 16; i++) { x.fillStyle = i % 2 ? "rgba(0,0,0,.16)" : "rgba(255,255,255,.05)"; x.fillRect(i * 16, 0, 2, h); x.fillStyle = "rgba(0,0,0," + (.03 + .05 * ((i * 7) % 3)) + ")"; x.fillRect(i * 16 + 2, 0, 14, h); } });
    boards.wrapS = boards.wrapT = T.RepeatWrapping; boards.repeat.set(4, 1);
    var wall = std(0xffffff, .85, 0, { map: boards }), white = std(0xf1ede4, .7), roofM = std(0x232b3d, .8), snow = std(COL.snow, .92), stone = std(0x4a4d57, .9);
    g.add(at(box(HX * 2, WH, HZ * 2, wall), 0, WH / 2, 0));
    var gs = new T.Shape(); gs.moveTo(-HX, WH); gs.lineTo(HX, WH); gs.lineTo(0, WH + RISE); gs.closePath();
    var gable = mesh(new T.ExtrudeGeometry(gs, { depth: HZ * 2, bevelEnabled: false }), std(0xa8262b, .85)); gable.position.z = -HZ; g.add(gable);
    g.add(at(box(HX * 2 + .12, .24, HZ * 2 + .12, stone), 0, .12, 0));
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) { g.add(at(box(.16, WH, .16, white), c[0] * (HX + .01), WH / 2, c[1] * (HZ + .01))); });
    // roof and its snow: bands in the x-y plane, extruded along the ridge
    var ex = HX + EAVE, ey = WH - EAVE * s, len = HZ * 2 + .9;
    function band(x0, y0, apex, th, bevel) {
      var sh = new T.Shape(); sh.moveTo(-x0, y0); sh.lineTo(0, apex); sh.lineTo(x0, y0); sh.lineTo(x0, y0 + th); sh.lineTo(0, apex + th); sh.lineTo(-x0, y0 + th); sh.closePath();
      var geo = new T.ExtrudeGeometry(sh, bevel ? { depth: len + .16, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4 } : { depth: len, bevelEnabled: false });
      geo.translate(0, 0, -(len + (bevel ? .16 : 0)) / 2); return geo;
    }
    g.add(mesh(band(ex, ey, WH + RISE, .2), roofM));
    g.add(mesh(band(ex + .06, ey + .24, WH + RISE + .2, .3, .07), snow));
    var ridgeY = WH + RISE + .2 + .3 + .07;
    // verge boards on both gables
    [1, -1].forEach(function (kz) { [1, -1].forEach(function (kx) { var v = rod(V3(kx * ex, ey + .06, kz * (len / 2 - .02)), V3(0, WH + RISE + .08, kz * (len / 2 - .02)), .07, white); g.add(v); }); });
    // icicles along the eaves
    var ice = new T.MeshStandardMaterial({ color: 0xdff0ff, roughness: .15, metalness: .1, transparent: true, opacity: .85 }), ig = new T.ConeGeometry(.035, 1, 6); ig.translate(0, -.5, 0);
    var icicles = new T.InstancedMesh(ig, ice, 90), d = new T.Object3D(), n = 0;
    [1, -1].forEach(function (kx) { for (var i = 0; i < 45; i++) { var r = Math.abs(Math.sin(i * 12.9898 + kx * 4.1) * 43758.5453) % 1; d.position.set(kx * (ex + .08), ey + .22, -len / 2 + (i + .5) * len / 45); d.scale.set(1, .12 + r * .42, 1); d.updateMatrix(); icicles.setMatrixAt(n++, d.matrix); } });
    g.add(icicles);
    // chimney, down the slope from the ridge
    var CX = 2.3, CZ = 2.4, bricks = canvasTex(128, 128, function (x, w, h) { x.fillStyle = "#8f2f33"; x.fillRect(0, 0, w, h); x.fillStyle = "rgba(20,8,10,.55)"; for (var r = 0; r < 8; r++) { x.fillRect(0, r * 16, w, 2); for (var c = 0; c < 4; c++) x.fillRect(c * 32 + (r % 2 ? 16 : 0), r * 16, 2, 16); } });
    bricks.wrapS = bricks.wrapT = T.RepeatWrapping; bricks.repeat.set(1, 2);
    g.add(at(box(.72, 2.7, .72, std(0xffffff, .9, 0, { map: bricks })), CX, 4.75, CZ), at(box(.86, .12, .86, stone), CX, 6.12, CZ), at(box(.9, .2, .9, snow, .09), CX, 6.26, CZ));
    // windows and door
    var glass = new T.MeshStandardMaterial({ color: 0xffc878, emissive: 0xffa040, emissiveIntensity: 1.5, roughness: .4 });
    function windowAt(x, y, z, w, h, ry) {
      var wg = new T.Group(); wg.position.set(x, y, z); wg.rotation.y = ry;
      var pane = mesh(new T.PlaneGeometry(w, h), glass); pane.castShadow = false; wg.add(pane);
      wg.add(at(box(w + .16, .09, .07, white), 0, h / 2 + .04, 0), at(box(w + .2, .1, .1, white), 0, -h / 2 - .05, .01), at(box(.09, h + .1, .07, white), -w / 2 - .04, 0, 0), at(box(.09, h + .1, .07, white), w / 2 + .04, 0, 0), at(box(.05, h, .04, white), 0, 0, 0), at(box(w, .05, .04, white), 0, .06, 0));
      wg.add(at(box(w + .22, .08, .16, snow, .035), 0, -h / 2 - .0, .06)); g.add(wg);
    }
    [1, -1].forEach(function (kz) { var ry = kz > 0 ? 0 : Math.PI; windowAt(-1.7, 1.45, kz * (HZ + .02), 1.05, 1.25, ry); windowAt(1.7, 1.45, kz * (HZ + .02), 1.05, 1.25, ry); windowAt(0, 3.55, kz * (HZ + .02), .7, .8, ry); });
    [1, -1].forEach(function (kx) { var ry = kx * Math.PI / 2; windowAt(kx * (HX + .02), 1.45, -2.2, 1.05, 1.25, ry); windowAt(kx * (HX + .02), 1.45, .6, 1.05, 1.25, ry); });
    g.add(at(box(.08, 2.05, 1.0, std(0x3b2a20, .7)), HX + .03, 1.27, 2.9), at(box(.1, 2.2, 1.16, white), HX + .01, 1.3, 2.9));
    // fairy lights along both verges and both eaves
    var cols = [[2.2, .22, .16], [2.0, 1.15, .12], [.15, 1.7, .55], [.2, .75, 2.2]], pts = [];
    [1, -1].forEach(function (kz) { [1, -1].forEach(function (kx) { for (var i = 0; i < 13; i++) { var t = (i + .5) / 13; pts.push(V3(kx * ex * (1 - t), ey + (WH + RISE - ey) * t - .1 - Math.sin(((i % 4) + .5) / 4 * Math.PI) * .0, kz * (len / 2 + .06))); } }); });
    [1, -1].forEach(function (kx) { for (var i = 0; i < 22; i++) pts.push(V3(kx * (ex + .12), ey + .0 - Math.abs(Math.sin(i * 1.3)) * .05, -len / 2 + (i + .5) * len / 22)); });
    var bulbs = new T.InstancedMesh(new T.SphereGeometry(.055, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff }), pts.length), bc = new T.Color(), bulbColors = [];
    pts.forEach(function (p, i) { d.position.copy(p); d.scale.set(1, 1.3, 1); d.updateMatrix(); bulbs.setMatrixAt(i, d.matrix); var c = cols[i % 4]; bc.setRGB(c[0], c[1], c[2]); bulbs.setColorAt(i, bc); bulbColors.push(c); });
    bulbs.castShadow = false; g.add(bulbs);
    return finish(g, { ridgeY: ridgeY, ridgeZ: [-len / 2, len / 2], roofPitch: Math.atan(s), halfSpanX: HX, wallHeight: WH, chimneyTop: V3(CX, 6.36, CZ), windowMaterial: glass, bulbs: bulbs, bulbColors: bulbColors });
  };

  /* ---------------- reindeer ---------------- */
  M.reindeer = function (o) {
    o = o || {};
    var g = new T.Group(), coat = std(0x8a5a34, .9), pale = std(0xd9c3a2, .95), dk = std(0x2a1c14, .7), bone = std(0xe2d2ae, .6), redS = std(COL.red, .6), brass = std(COL.brass, .3, .85);
    var b = mesh(new T.CapsuleGeometry(.27, .78, 8, 18), coat); b.rotation.z = Math.PI / 2; b.position.set(0, .98, 0); b.scale.set(1.08, 1, .92); g.add(b);
    g.add(at(ball(.25, pale, .8, 1.05, .85), .42, .9, 0));                                 // chest ruff
    g.add(at(ball(.07, pale, 1.2, 1.4, 1), -.68, 1.08, 0));                                // tail
    g.add(limb(V3(.46, 1.06, 0), V3(.72, 1.5, 0), .125, coat));
    var head = new T.Group(); head.position.set(.72, 1.5, 0); g.add(head);
    head.add(at(ball(.15, coat, 1.15, .95, .9), .08, .1, 0));
    head.add(limb(V3(.14, .08, 0), V3(.33, -.02, 0), .075, coat));
    var nose = at(ball(.058, o.lead ? new T.MeshStandardMaterial({ color: 0xff2010, emissive: 0xff1808, emissiveIntensity: 2.6, roughness: .3 }) : dk), .4, -.03, 0); head.add(nose);
    [1, -1].forEach(function (k) {
      head.add(at(ball(.022, dk), .2, .15, k * .1));
      var ear = mesh(new T.ConeGeometry(.045, .15, 8), coat); ear.position.set(.0, .2, k * .14); ear.rotation.x = k * 1.1; head.add(ear);
      head.add(tube([V3(.02, .2, k * .07), V3(-.06, .42, k * .16), V3(-.02, .66, k * .26), V3(.1, .84, k * .3)], .02, bone, 20));
      head.add(tube([V3(-.05, .44, k * .17), V3(.12, .5, k * .2), V3(.22, .6, k * .2)], .016, bone, 10));
      head.add(tube([V3(-.03, .62, k * .25), V3(-.18, .74, k * .3), V3(-.2, .88, k * .33)], .016, bone, 10));
      head.add(tube([V3(.05, .78, k * .29), V3(.02, .92, k * .34)], .014, bone, 6));
    });
    var legs = {};
    [["fl", .36, .15], ["fr", .36, -.15], ["bl", -.42, .15], ["br", -.42, -.15]].forEach(function (L) {
      var lg = new T.Group(); lg.position.set(L[1], .86, L[2]);
      lg.add(limb(V3(0, 0, 0), V3(.02, -.42, 0), .065, coat), limb(V3(.02, -.42, 0), V3(0, -.78, 0), .042, coat));
      var hoof = mesh(new T.CylinderGeometry(.05, .058, .08, 10), dk); hoof.position.set(0, -.82, 0); lg.add(hoof);
      g.add(lg); legs[L[0]] = lg;
    });
    var collar = mesh(new T.TorusGeometry(.2, .035, 8, 24), redS); collar.position.set(.52, 1.18, 0); collar.rotation.set(0, Math.PI / 2, .5); collar.scale.set(1, 1.15, 1); g.add(collar);
    var girth = mesh(new T.TorusGeometry(.285, .028, 8, 28), redS); girth.position.set(.12, .98, 0); girth.rotation.y = Math.PI / 2; g.add(girth);
    [-.1, 0, .1].forEach(function (z) { g.add(at(ball(.03, brass), .6, 1.0 + Math.abs(z) * .25, z)); });
    g.userData = { legs: legs, head: head, harnessPoint: V3(.5, 1.36, 0), nose: nose };
    return g;
  };

  /* ---------------- the explorer ---------------- */
  M.skier = function () {
    var g = new T.Group(), parka = std(COL.blue, .85), dk = std(0x1c2436, .85), fur = std(0xe9dfc8, 1), skin = std(COL.skin, .7), ski = std(COL.woodD, .6), mit = std(0x3a2a20, .9);
    var limbs = {};
    [["legL", .09, .18], ["legR", -.09, -.18]].forEach(function (L) {
      var lg = new T.Group(); lg.position.set(0, .94, L[1]); lg.rotation.z = L[2];
      lg.add(limb(V3(0, 0, 0), V3(.03, -.82, 0), .08, dk)); lg.add(at(box(.3, .1, .11, mit, .03), .08, -.87, 0));
      var skg = new T.Group(); skg.position.set(.03, -.93, 0); skg.rotation.z = -L[2]; lg.add(skg);
      skg.add(at(box(1.8, .022, .085, ski, .01), .15, 0, 0)); var tip = box(.2, .022, .085, ski, .01); tip.position.set(1.12, .03, 0); tip.rotation.z = .35; skg.add(tip);
      g.add(lg); limbs[L[0]] = lg; limbs[L[0] === "legL" ? "skiL" : "skiR"] = skg;
    });
    var top = new T.Group(); top.position.set(0, .94, 0); top.rotation.z = -.36; g.add(top);     // lean into the harness
    top.add(at(mesh(new T.CapsuleGeometry(.2, .42, 8, 18), parka), 0, .36, 0));
    var hem = mesh(new T.CylinderGeometry(.215, .235, .2, 20), parka); hem.position.y = .08; top.add(hem);
    var belt = mesh(new T.TorusGeometry(.215, .028, 8, 24), dk); belt.rotation.x = Math.PI / 2; belt.position.y = .2; top.add(belt);
    var head = new T.Group(); head.position.set(.02, .84, 0); head.rotation.z = .22; top.add(head);
    head.add(ball(.165, parka, 1, 1.05, 1)); head.add(at(ball(.115, skin), .07, -.01, 0));
    var ruff = mesh(new T.TorusGeometry(.125, .042, 10, 24), fur); ruff.rotation.y = Math.PI / 2; ruff.position.set(.09, -.01, 0); head.add(ruff);
    head.add(at(box(.04, .05, .17, std(0x101622, .2, .6), .015), .175, .02, 0));              // goggles
    [["armL", .24, .35], ["armR", -.24, -.5]].forEach(function (A) {
      var a = new T.Group(); a.position.set(.02, .62, A[1]); a.rotation.z = A[2];
      a.add(limb(V3(0, 0, 0), V3(.36, -.3, 0), .068, parka)); a.add(at(ball(.075, mit), .4, -.33, 0));
      a.add(rod(V3(.42, -.28, 0), V3(-.1, -1.5, A[1] > 0 ? .08 : -.08), .012, dk));
      top.add(a); limbs[A[0]] = a;
    });
    top.add(at(box(.2, .34, .3, std(0x7a5a2c, .9), .05), -.24, .42, 0));                      // pack
    g.userData = { limbs: limbs, hitch: V3(-.16, 1.02, 0) };
    return g;
  };

  /* ---------------- trees, snowman, lantern ---------------- */
  var pineCache = null;
  M.pineParts = function () {
    if (pineCache) return pineCache;
    var parts = [], green = new T.Color(0x175f48), green2 = new T.Color(0x1f7a5a), white = new T.Color(0xe6eefa), brown = new T.Color(0x5a3d24);
    function tint(geo, c) { var n = geo.attributes.position.count, a = new Float32Array(n * 3); for (var i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } geo.setAttribute("color", new T.BufferAttribute(a, 3)); return geo.toNonIndexed(); }
    var tr = new T.CylinderGeometry(.09, .13, .7, 6); tr.translate(0, .35, 0); parts.push(tint(tr, brown));
    for (var i = 0; i < 4; i++) {
      var r = 1.15 - i * .24, h = 1.25 - i * .08, y = .55 + i * .78;
      var c = new T.ConeGeometry(r, h, 8, 1, true); c.translate(0, y + h / 2, 0); parts.push(tint(c, i % 2 ? green2 : green));
      var sn = new T.ConeGeometry(r * .72, h * .66, 8, 1, true); sn.translate(0, y + h * .38 + h * .33, 0); sn.scale(1.02, 1, 1.02); parts.push(tint(sn, white));
    }
    var geo = T.BufferGeometryUtils.mergeGeometries(parts); geo.computeVertexNormals();
    pineCache = [{ geometry: geo, material: new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, flatShading: true }) }];
    return pineCache;
  };
  M.pine = function (o) { var p = M.pineParts()[0], m = mesh(p.geometry, p.material), g = new T.Group(); m.scale.setScalar(((o && o.height) || 4) / 4); g.add(m); return g; };
  M.snowman = function () {
    var g = new T.Group(), sn = std(0xf3f7fd, .95), dk = std(0x151a24, .7);
    g.add(at(ball(.42, sn, 1, .92, 1), 0, .38, 0), at(ball(.31, sn, 1, .94, 1), 0, .92, 0), at(ball(.22, sn), 0, 1.33, 0));
    var nose = mesh(new T.ConeGeometry(.04, .24, 8), std(0xf08a1c, .7)); nose.rotation.z = -Math.PI / 2; nose.position.set(.3, 1.33, 0); g.add(nose);
    [1, -1].forEach(function (k) { g.add(at(ball(.026, dk), .19, 1.4, k * .08)); g.add(tube([V3(0, .98, k * .28), V3(.05, 1.12, k * .5), V3(.12, 1.3, k * .68)], .015, std(0x4a3524, .9), 8)); });
    for (var i = -2; i <= 2; i++) g.add(at(ball(.016, dk), .2 - Math.abs(i) * .012, 1.25 + Math.abs(i) * .022, i * .04));
    g.add(at(mesh(new T.CylinderGeometry(.24, .24, .03, 20), dk), 0, 1.5, 0), at(mesh(new T.CylinderGeometry(.15, .16, .24, 20), dk), 0, 1.63, 0));
    var sc = mesh(new T.TorusGeometry(.2, .05, 8, 20), std(COL.red, .9)); sc.rotation.x = Math.PI / 2; sc.position.y = 1.14; g.add(sc);
    g.add(at(box(.07, .3, .1, std(COL.red, .9), .02), .17, .98, .12));
    return g;
  };
  M.lanternPost = function (o) {
    var h = (o && o.height) || 2.2, g = new T.Group(), wood = std(0x5a3d24, .9), iron = std(0x1c2028, .5, .6);
    g.add(at(box(.1, h, .1, wood, .02), 0, h / 2, 0), at(box(.5, .08, .08, wood, .02), .2, h - .12, 0), at(box(.14, .1, .14, std(COL.snow, .95), .04), 0, h + .04, 0));
    g.add(rod(V3(.4, h - .16, 0), V3(.4, h - .3, 0), .008, iron));
    var lamp = mesh(new T.CylinderGeometry(.07, .085, .18, 8), new T.MeshStandardMaterial({ color: 0xffc070, emissive: 0xff9a3a, emissiveIntensity: 2.4, roughness: .3 })); lamp.position.set(.4, h - .4, 0); lamp.castShadow = false; g.add(lamp);
    g.add(at(mesh(new T.ConeGeometry(.12, .09, 8), iron), .4, h - .27, 0), at(mesh(new T.CylinderGeometry(.09, .09, .02, 8), iron), .4, h - .5, 0));
    g.userData = { lampPos: V3(.4, h - .4, 0) };
    return g;
  };
  M.sledsReady = M.propsReady = Promise.resolve();
})();
