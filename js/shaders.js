/* GLSL for the night world. Classic script: sets window.SHADERS.

   Credits
   - Aurora: adapted from "Auroras" by nimitz, 2017 (https://www.shadertoy.com/view/XtGGRt),
     licence CC BY-NC-SA 3.0 Unported. Changes: ported to a sky dome in three.js, step count
     reduced and made a quality setting, colour and fade tuned, intensity made a uniform.
     This adapted aurora code stays under CC BY-NC-SA 3.0.
   - Everything else in this file (stars, moon, snow, sparkle, grade, bauble) was written for this deck. */
(function () {
  "use strict";
  var S = (window.SHADERS = {});

  S.noise = /* glsl */ `
    float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
    float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    float hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
  `;

  /* ---------------- sky dome ---------------- */
  S.skyVert = /* glsl */ `
    varying vec3 vDir;
    void main(){
      vDir = position;
      vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
      gl_Position = p.xyww;            // always at the far plane
    }`;

  S.skyFrag = /* glsl */ `
    precision highp float;
    varying vec3 vDir;
    uniform float uTime, uAurora, uDusk, uStars, uMoon;
    uniform vec3 uMoonDir;
    ` + S.noise + `
    // ---- aurora, after nimitz (CC BY-NC-SA 3.0), see header ----
    mat2 mm2(in float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
    const mat2 m2 = mat2(0.95534, 0.29552, -0.29552, 0.95534);
    float tri(in float x){ return clamp(abs(fract(x) - .5), 0.01, 0.49); }
    vec2 tri2(in vec2 p){ return vec2(tri(p.x) + tri(p.y), tri(p.y + tri(p.x))); }
    float triNoise2d(in vec2 p, float spd){
      float z = 1.8, z2 = 2.5, rz = 0.;
      p *= mm2(p.x * 0.06);
      vec2 bp = p;
      for (float i = 0.; i < 5.; i++){
        vec2 dg = tri2(bp * 1.85) * .75;
        dg *= mm2(uTime * spd);
        p -= dg / z2;
        bp *= 1.3; z2 *= .45; z *= .42;
        p *= 1.21 + (rz - 1.0) * .02;
        rz += tri(p.x + tri(p.y)) * z;
        p *= -m2;
      }
      return clamp(1. / pow(rz * 29., 1.3), 0., .55);
    }
    vec3 aurora(vec3 ro, vec3 rd){
      vec4 col = vec4(0.), avg = vec4(0.);
      float jit = hash12(gl_FragCoord.xy);
      const float N = float(AURORA_STEPS);
      float k = 50. / N;                                   // the original takes 50 steps
      for (float j = 0.; j < N; j++){
        float i = j * k;
        float of = 0.006 * jit * smoothstep(0., 15., i);
        float pt = ((.8 + pow(i, 1.4) * .002) - ro.y) / (rd.y * 2. + 0.4);
        pt -= of;
        vec3 bpos = ro + pt * rd;
        float rzt = triNoise2d(bpos.zx, 0.06);
        vec4 c2 = vec4(0., 0., 0., rzt);
        c2.rgb = (sin(1. - vec3(2.15, -.5, 1.2) + i * 0.043) * 0.5 + 0.5) * rzt;
        avg = mix(avg, c2, .5);
        col += avg * exp2(-i * 0.065 - 2.5) * smoothstep(0., 5., i) * k;
      }
      col *= clamp(rd.y * 15. + .4, 0., 1.);
      return col.rgb * 1.8;
    }
    // ---- stars: two layers of hashed cells on the dome ----
    float starLayer(vec3 rd, float scale, float thresh){
      vec3 p = rd * scale; vec3 ip = floor(p); vec3 fp = fract(p) - .5;
      float h = hash13(ip);
      float tw = .75 + .25 * sin(uTime * (1.5 + 4. * hash13(ip + 7.)) + h * 40.);
      return smoothstep(.22, 0., length(fp)) * step(thresh, h) * tw * (0.4 + 2.2 * hash13(ip + 3.));
    }
    void main(){
      vec3 rd = normalize(vDir);
      float h = clamp(rd.y, 0., 1.);
      // night
      vec3 nZen = vec3(0.006, 0.012, 0.035), nMid = vec3(0.012, 0.028, 0.075), nHor = vec3(0.030, 0.055, 0.115);
      // blue hour
      vec3 dZen = vec3(0.008, 0.020, 0.070), dMid = vec3(0.030, 0.065, 0.160), dHor = vec3(0.230, 0.110, 0.105);
      vec3 zen = mix(nZen, dZen, uDusk), mid = mix(nMid, dMid, uDusk), hor = mix(nHor, dHor, uDusk);
      vec3 col = mix(hor, mid, smoothstep(0., mix(.22, .16, uDusk), h));
      col = mix(col, zen, smoothstep(.12, .75, h));
      col += hor * uDusk * exp(-h * 22.) * .5;                         // last light on the horizon
      // stars
      float st = starLayer(rd, 190., .955) + starLayer(rd, 90., .972) * 1.6;
      col += vec3(.85, .92, 1.) * st * uStars * smoothstep(-.02, .25, rd.y) * (1. - .7 * uDusk);
      // faint milky band
      float band = fbm(rd.xz * 3. + rd.y * 2.) * smoothstep(.55, .0, abs(dot(rd, normalize(vec3(.5, .55, -.6))) ));
      col += vec3(.05, .07, .12) * band * .35 * uStars * (1. - uDusk);
      // moon
      float md = dot(rd, normalize(uMoonDir));
      float disc = smoothstep(0.99905, 0.99925, md);
      vec2 mp = (rd.xy - normalize(uMoonDir).xy) * 26.;
      float mare = fbm(mp * 1.7 + 3.) * .55 + fbm(mp * 5.) * .2;
      vec3 moon = vec3(1.0, .95, .82) * (1.2 - mare * .8) * 1.35;
      col = mix(col, moon, disc * uMoon);
      float mdc = max(md, 0.);
      col += vec3(.75, .82, 1.) * (pow(mdc, 1400.) * .5 + pow(mdc, 160.) * .10 + pow(mdc, 14.) * .03) * uMoon * (1. - disc);
      // aurora
      if (uAurora > 0.001 && rd.y > -0.02){
        vec3 a = aurora(vec3(0., 0., -6.7), normalize(vec3(rd.x, abs(rd.y) + .02, rd.z)));
        col += a * uAurora * smoothstep(-.02, .08, rd.y);
      }
      // ground haze below the horizon so the dome never shows an edge
      col = mix(col, hor * .8, smoothstep(0., -.25, rd.y));
      gl_FragColor = vec4(col, 1.);
    }`;

  /* ---------------- falling snow: points wrapped around the camera ---------------- */
  S.snowVert = /* glsl */ `
    attribute vec4 aSeed;
    uniform float uTime, uBox, uSize, uPx, uGust;
    uniform vec3 uCam, uWind;
    uniform vec3 uLampPos[3]; uniform vec3 uLampCol[3];
    varying float vA; varying vec3 vTint;
    void main(){
      vec3 p = aSeed.xyz * uBox;
      float sp = .55 + .9 * aSeed.w;
      p += vec3(uWind.x, uWind.y, uWind.z) * uTime * sp;
      p.x += sin(uTime * .7 + aSeed.w * 40.) * .22 + uGust * sin(uTime * 3. + aSeed.y * 9.) * .6;
      p.z += cos(uTime * .6 + aSeed.w * 31.) * .22;
      p = mod(p - uCam + uBox * .5, uBox) - uBox * .5 + uCam;
      vec4 mv = viewMatrix * vec4(p, 1.);
      gl_Position = projectionMatrix * mv;
      float d = -mv.z;
      gl_PointSize = min(uSize * uPx * (.55 + .9 * aSeed.w) / max(d, .35), 46. * uPx);
      vA = smoothstep(uBox * .5, uBox * .28, d) * smoothstep(.25, 1.4, d);
      vTint = vec3(.72, .82, 1.);
      for (int i = 0; i < 3; i++){ vec3 dl = p - uLampPos[i]; vTint += uLampCol[i] / (1. + dot(dl, dl) * .35); }
    }`;
  S.snowFrag = /* glsl */ `
    precision highp float;
    uniform float uOpacity;
    varying float vA; varying vec3 vTint;
    void main(){
      float r = length(gl_PointCoord - .5);
      float a = smoothstep(.5, .08, r) * vA * uOpacity;
      if (a < .004) discard;
      gl_FragColor = vec4(vTint * 1.15, a);
    }`;

  /* ---------------- grade: dim, side scrim, vignette, grain, whiteout wipe ---------------- */
  S.gradeFrag = /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uTime, uDim, uWipe, uGrain, uVig, uScrimL, uScrimR, uScrimB;
    varying vec2 vUv;
    ` + S.noise + `
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float dark = uDim;
      dark = max(dark, uScrimL * smoothstep(.62, .12, vUv.x));
      dark = max(dark, uScrimR * smoothstep(.38, .88, vUv.x));
      dark = max(dark, uScrimB * smoothstep(.55, .0, vUv.y));
      c *= 1. - dark;
      c += vec3(.004, .008, .02) * dark;                       // lifted, tinted blacks: night, not ink
      float v = length((vUv - .5) * vec2(1.25, 1.));
      c *= 1. - uVig * smoothstep(.35, .95, v);
      float n = fbm(vUv * vec2(2.2, 5.) + vec2(uTime * 1.3, uTime * .4));
      float m = smoothstep(0., .5, uWipe * 1.5 - n * .5);
      c = mix(c, vec3(.78, .86, 1.) * 1.1, m);
      c += (hash12(vUv * vec2(1920., 1080.) + fract(uTime) * 91.7) - .5) * uGrain;
      gl_FragColor = vec4(max(c, 0.), 1.);
    }`;
  S.passVert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

  /* ---------------- glass bauble, drawn on a quad in screen space ---------------- */
  S.baubleFrag = /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform vec3 uColor; uniform float uTime, uAlpha, uSeed;
    ` + S.noise + `
    void main(){
      vec2 p = (vUv - .5) * 2.;                  // unit disc
      float r2 = dot(p, p);
      if (r2 > 1.) discard;
      vec3 n = vec3(p, sqrt(1. - r2));
      vec3 v = vec3(0., 0., 1.);
      vec3 l1 = normalize(vec3(-.55, .65, .52)), l2 = normalize(vec3(.7, -.2, .35));
      float ndl = max(dot(n, l1), 0.);
      float fres = pow(1. - n.z, 2.6);
      vec3 base = uColor * (.20 + .75 * ndl);
      // what the glass mirrors: a horizon, a band of sky, a few coloured lamps drifting past
      vec3 rf = reflect(-v, n);
      float sky = smoothstep(-.15, .6, rf.y);
      vec3 env = mix(vec3(.02, .03, .07), vec3(.10, .22, .42), sky);
      float lamps = 0.; vec3 lampCol = vec3(0.);
      for (int i = 0; i < 4; i++){
        float fi = float(i);
        vec2 lp = vec2(-.75 + .5 * fi + .12 * sin(uTime * .5 + fi * 2. + uSeed), .32 + .08 * sin(fi * 3.1 + uSeed));
        float d = length(rf.xy - lp);
        vec3 lc = i == 0 ? vec3(1., .3, .25) : i == 1 ? vec3(1., .78, .2) : i == 2 ? vec3(.3, .85, .55) : vec3(.35, .7, 1.);
        lampCol += lc * smoothstep(.11, .0, d) * 2.2;
      }
      vec3 h1 = reflect(-l1, n); float s1 = pow(max(h1.z, 0.), 60.);
      vec3 h2 = reflect(-l2, n); float s2 = pow(max(h2.z, 0.), 24.) * .25;
      vec3 col = base + env * (.25 + .9 * fres) + lampCol * (.35 + fres) + vec3(1., .97, .9) * (s1 * 1.6 + s2);
      col *= 1. - .35 * smoothstep(.55, 1., r2) * (1. - fres);      // limb darkening keeps the text field calm
      float edge = smoothstep(1., .985, r2);
      gl_FragColor = vec4(col, edge * uAlpha);
    }`;
})();
