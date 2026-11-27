/* Walking the village (three.js + Lenis).
   Scroll walks you down a mud path through a Bangladeshi village in 3D. Each section of the page is a
   nakshi kantha by the roadside: on a frame beside the woman stitching it, drying on a line, as a boat's
   sail, strung between trees, on a bamboo fence, as a mela banner, on a hut wall. Stop at one and its
   panel comes up flat and readable; walk on and the path loops back home.
   The sky, sun, clouds, rain and fog stay in index.html; the village lights itself from NOKSHI.sky. */
(function () {
  'use strict';
  var NK = window.NOKSHI, THREE = window.THREE;
  if (!NK || NK.reduce || !THREE || !window.Lenis) return;

  var canvas = document.getElementById('world'), renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { return; } // no WebGL: the page stays a plain stack

  var root = document.documentElement, body = document.body;
  root.classList.add('loop3d');
  NK.horizon = .5;
  dispatchEvent(new Event('resize')); // re-place the sun against the new horizon

  var small = Math.min(innerWidth, innerHeight) < 600;
  var pixelRatio = Math.min(devicePixelRatio || 1, small ? 1.75 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = !small;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd8ecf5, 20, 120);
  var FOV = 52, camera = new THREE.PerspectiveCamera(FOV, 1, .1, 160);

  var SPACE = 26, TAU = Math.PI * 2;
  var seed = 11;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  /* ── stitched textures, painted once on canvases ── */
  var CREAM = '#F6EDD3', KODOM = '#EDC04A', RED = '#E2553A';
  var maxAniso = renderer.capabilities.getMaxAnisotropy();
  function paint(w, h, fn, repeat) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function stitch(g, col, width, dash) { g.strokeStyle = col; g.lineWidth = width; g.setLineDash(dash); g.lineCap = 'round'; }
  function speckle(g, w, h, n, cols) { for (var i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = .08 + rnd() * .1; g.beginPath(); g.arc(rnd() * w, rnd() * h, 2 + rnd() * 14, 0, TAU); g.fill(); } g.globalAlpha = 1; }

  var T = {
    ground: paint(512, 512, function (g, w, h) {
      g.fillStyle = '#4F8A36'; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 140, ['#3d7429', '#5f9c40', '#6E9E3A']);
      stitch(g, 'rgba(246,237,211,.28)', 2.4, [12, 10]);
      for (var y = 32; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y - 8, w * .7, y + 8, w, y); g.stroke(); }
    }, true),
    road: paint(512, 512, function (g, w, h) {
      g.fillStyle = '#A9774C'; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 320, ['#8a5c38', '#c08d5e', '#7a5232']);
      stitch(g, KODOM, 11, [52, 44]);
      g.beginPath(); g.moveTo(20, 0); g.lineTo(20, h); g.moveTo(w - 20, 0); g.lineTo(w - 20, h); g.stroke();
      stitch(g, 'rgba(60,35,15,.35)', 4, [16, 20]);
      g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    }, true),
    wall: paint(256, 256, function (g, w, h) {
      g.fillStyle = '#B9764A'; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 40, ['#a0623a', '#c98a5a']);
      g.fillStyle = '#8A5634'; g.fillRect(0, h - 40, w, 40);
      stitch(g, CREAM, 3, [10, 8]);
      g.beginPath(); g.moveTo(0, 70); g.lineTo(w, 70); g.moveTo(0, h - 44); g.lineTo(w, h - 44); g.stroke();
      for (var x = 32; x < w; x += 64) flower(g, x, 110, 14, CREAM, 2);
    }, true),
    straw: paint(256, 256, function (g, w, h) {
      g.fillStyle = '#D7A443'; g.fillRect(0, 0, w, h);
      stitch(g, 'rgba(110,70,20,.55)', 3, [14, 9]);
      for (var x = 6; x < w; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 4, h); g.stroke(); }
      stitch(g, 'rgba(255,240,200,.35)', 2, [6, 12]);
      for (x = 12; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 3, h); g.stroke(); }
    }, true),
    bamboo: paint(64, 256, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#7d5f28'); gr.addColorStop(.45, '#d9b65e'); gr.addColorStop(1, '#8a6a2e');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(60,38,12,.7)'; g.fillRect(0, 120, w, 6); g.fillRect(0, 250, w, 6);
    }, true),
    frond: paint(256, 64, function (g, w, h) { // palm frond along +x: midrib and leaflets
      g.strokeStyle = '#2F7A31'; g.lineWidth = 7; g.lineCap = 'round';
      for (var x = 14; x < w - 8; x += 9) { var l = (h / 2 - 4) * Math.sin(Math.PI * x / w) + 4; g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + 12, h / 2 - l); g.moveTo(x, h / 2); g.lineTo(x + 12, h / 2 + l); g.stroke(); }
      g.strokeStyle = '#4C9C42'; g.lineWidth = 3;
      for (x = 18; x < w - 8; x += 18) { l = (h / 2 - 6) * Math.sin(Math.PI * x / w); g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + 10, h / 2 - l); g.stroke(); }
      stitch(g, CREAM, 2.5, [7, 6]); g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    }),
    banana: paint(256, 96, function (g, w, h) {
      g.fillStyle = '#4C9C42'; g.beginPath(); g.moveTo(0, h / 2); g.quadraticCurveTo(w * .45, -h * .1, w, h / 2); g.quadraticCurveTo(w * .45, h * 1.1, 0, h / 2); g.fill();
      g.strokeStyle = 'rgba(30,79,37,.6)'; g.lineWidth = 2;
      for (var x = 20; x < w - 10; x += 14) { g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + 10, h * .12); g.moveTo(x, h / 2); g.lineTo(x + 10, h * .88); g.stroke(); }
      stitch(g, CREAM, 3, [8, 6]); g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    }),
    grass: paint(64, 64, function (g, w, h) {
      for (var i = 0; i < 9; i++) { var x = 6 + i * 6.5; g.strokeStyle = i % 2 ? '#7cc265' : '#5DAA4E'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (i - 4) * 1.5, h * .5, x + (i - 4) * 3, 4 + rnd() * 16); g.stroke(); }
    }),
    mat: paint(256, 160, function (g, w, h) {
      g.fillStyle = '#C9A15A'; g.fillRect(0, 0, w, h);
      stitch(g, '#8a6a2e', 3, [14, 8]);
      for (var y = 20; y < h; y += 16) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); }
      stitch(g, RED, 5, [12, 8]); g.strokeRect(8, 8, w - 16, h - 16);
    })
  };
  T.ground.repeat.set(1, 1);
  function flower(g, x, y, r, col, lw) {
    g.save(); g.translate(x, y); stitch(g, col, lw, [3, 3]);
    for (var i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.ellipse(0, -r * .55, r * .22, r * .45, 0, 0, TAU); g.stroke(); }
    g.setLineDash([]); g.fillStyle = RED; g.beginPath(); g.arc(0, 0, r * .18, 0, TAU); g.fill(); g.restore();
  }
  function imageTexture(svgEl) {
    var t = new THREE.Texture(), img = new Image();
    img.onload = function () { t.image = img; t.needsUpdate = true; };
    img.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(svgEl));
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* ── wind: leaves, fronds and grass sway on the GPU; aSway is 0 at the root, 1 at the tip ── */
  var U = { uTime: { value: 0 }, uWind: { value: 1 } };
  function windy(mat) {
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uTime = U.uTime; sh.uniforms.uWind = U.uWind;
      sh.vertexShader = 'attribute float aSway;\nuniform float uTime;\nuniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'vec4 wq = modelMatrix * vec4(transformed, 1.0);',
        '#ifdef USE_INSTANCING',
        'wq = modelMatrix * instanceMatrix * vec4(transformed, 1.0);',
        '#endif',
        'float ph = uTime * 1.6 + wq.x * .31 + wq.z * .23;',
        'transformed.x += sin(ph) * aSway * .13 * uWind;',
        'transformed.z += cos(ph * .8) * aSway * .09 * uWind;'
      ].join('\n'));
    };
    return mat;
  }
  // a kantha moving in the breeze: hung from its top edge, or billowing as a sail
  function clothMaterial(tex, w, h, mode, amp) {
    var mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .32, side: THREE.DoubleSide, roughness: .95, flatShading: true });
    mat.userData.amp = { value: amp }; mat.userData.base = amp;
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uTime = U.uTime; sh.uniforms.uWind = U.uWind; sh.uniforms.uAmp = mat.userData.amp;
      sh.uniforms.uSize = { value: new THREE.Vector2(w, h) }; sh.uniforms.uMode = { value: mode };
      sh.vertexShader = 'uniform float uTime;\nuniform float uWind;\nuniform float uAmp;\nuniform vec2 uSize;\nuniform float uMode;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'vec2 q = position.xy / uSize + .5;',
        'float wv = sin(q.x * 7.0 + uTime * 2.1 + q.y * 3.0) * .5 + sin(q.y * 6.0 - uTime * 1.6) * .35 + sin(q.x * 13.0 + uTime * 3.3) * .15;',
        'if (uMode < .5) transformed.z += uAmp * uWind * (1.0 - q.y) * wv;',
        'else transformed.z += uAmp * sin(q.x * 3.1416) * sin(q.y * 3.1416) * (1.6 + .25 * wv * uWind);'
      ].join('\n'));
    };
    return mat;
  }

  /* ── materials ── */
  function std(o) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: .92 }, o)); }
  var MAT = {
    trunk: std({ color: 0x6e4f30, flatShading: true }),
    leaf0: std({ color: 0x2F7A31, flatShading: true }), leaf1: std({ color: 0x3E8E3A, flatShading: true }), leaf2: std({ color: 0x24552B, flatShading: true }),
    frond: windy(std({ map: T.frond, alphaTest: .5, side: THREE.DoubleSide })),
    banana: windy(std({ map: T.banana, alphaTest: .5, side: THREE.DoubleSide })),
    grass: windy(std({ map: T.grass, alphaTest: .5, side: THREE.DoubleSide, emissive: 0x1d4a16 })),
    straw: std({ map: T.straw }), wall: std({ map: T.wall }), plinth: std({ color: 0x8A5634 }), door: std({ color: 0x3E2416 }),
    bamboo: std({ map: T.bamboo }), rope: std({ color: 0xd8c9a0 }), wood: std({ color: 0x5B3A22 }),
    water: std({ color: 0x3a86a3, roughness: .1, metalness: .2 }), lily: std({ color: 0x3E8E3A }), shapla: std({ color: 0xF29BB5 }),
    coconut: std({ color: 0x6B8E23 }), kodom: std({ color: 0xF5C842 }),
    mat: std({ map: T.mat }), lamp: new THREE.MeshBasicMaterial({ color: 0xffd27a }), metal: std({ color: 0x4a4f55, metalness: .5, roughness: .5 })
  };
  T.ground.repeat.set(260 / 6, 1); T.road.repeat.set(1, 1);

  /* ── static village, merged per material so the GPU draws it in a handful of calls ── */
  var bins = {};
  var dummy = new THREE.Object3D();
  function M(x, y, z, ry, rx, rz, s) {
    dummy.position.set(x, y, z); dummy.rotation.set(rx || 0, ry || 0, rz || 0); dummy.scale.setScalar(s || 1); dummy.updateMatrix();
    return dummy.matrix.clone();
  }
  function add(key, geo, m, sway) { (bins[key] = bins[key] || []).push({ g: geo, m: m, sway: sway }); }
  function merge(parts) {
    var pos = [], nor = [], uv = [], sw = [];
    parts.forEach(function (p) {
      var g = p.g.index ? p.g.toNonIndexed() : p.g.clone(), P = g.attributes.position.array;
      for (var i = 0; i < P.length; i += 3) sw.push(p.sway ? p.sway(P[i], P[i + 1], P[i + 2]) : 0);
      g.applyMatrix4(p.m);
      P = g.attributes.position.array;
      var Nn = g.attributes.normal.array, Uv = g.attributes.uv ? g.attributes.uv.array : null;
      for (i = 0; i < P.length; i++) { pos.push(P[i]); nor.push(Nn[i]); }
      for (i = 0; i < P.length / 3 * 2; i++) uv.push(Uv ? Uv[i] : 0);
    });
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.setAttribute('aSway', new THREE.Float32BufferAttribute(sw, 1));
    return out;
  }
  function mul(a, b) { return a.clone().multiply(b); }

  // shared shapes
  var G = {
    icoA: new THREE.IcosahedronGeometry(1, 0), icoB: new THREE.IcosahedronGeometry(1, 1),
    trunk: new THREE.CylinderGeometry(.12, .2, 1, 6).translate(0, .5, 0),
    box: new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0),
    roof: new THREE.ConeGeometry(.75, 1, 4, 1).rotateY(Math.PI / 4).translate(0, .5, 0),
    frond: (function () { // a drooping palm frond along +x
      var g = new THREE.PlaneGeometry(3.4, .8, 8, 1).translate(1.7, 0, 0).rotateX(-Math.PI / 2), p = g.attributes.position;
      for (var i = 0; i < p.count; i++) { var x = p.getX(i); p.setY(i, .5 * x - .2 * x * x); }
      g.computeVertexNormals(); return g;
    })(),
    bleaf: (function () {
      var g = new THREE.PlaneGeometry(2.2, .8, 6, 1).translate(1.1, 0, 0).rotateX(-Math.PI / 2), p = g.attributes.position;
      for (var i = 0; i < p.count; i++) { var x = p.getX(i); p.setY(i, .9 * x - .32 * x * x); }
      g.computeVertexNormals(); return g;
    })(),
    hay: new THREE.LatheGeometry([[0, 0], [.95, 0], [1.05, .5], [.95, 1.2], [.6, 1.8], [.15, 2.1], [0, 2.15]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 10),
    disc: new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2),
    hull: (function () { // a country boat: long, narrow, ends swept up
      var g = new THREE.BoxGeometry(4, .5, 1, 12, 1, 2), p = g.attributes.position;
      for (var i = 0; i < p.count; i++) { var t = Math.abs(p.getX(i)) / 2; p.setZ(i, p.getZ(i) * (1 - t * t * .9)); p.setY(i, p.getY(i) + t * t * t * .7 + (p.getY(i) < 0 ? t * .15 : 0)); }
      g.computeVertexNormals(); return g;
    })(),
    chhoi: new THREE.CylinderGeometry(.55, .55, 1.3, 10, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2)
  };
  var swayY = function (s) { return function (x, y) { return clamp(y * s, 0, 1); }; };
  var swayX = function (s) { return function (x) { return clamp(x * s, 0, 1); }; };

  function roundTree(m, s) {
    var h = 1.6 + rnd() * 1.4;
    add('trunk', G.trunk, mul(m, M(0, 0, 0, 0, 0, 0, 1)).scale(new THREE.Vector3(1, h, 1)));
    for (var i = 0; i < 3; i++) {
      var r = (1.1 + rnd() * .8) * s;
      add('leaf' + (i % 3), rnd() < .5 ? G.icoA : G.icoB, mul(m, M((rnd() - .5) * 1.4, h + .6 + rnd() * 1.2, (rnd() - .5) * 1.2, rnd() * TAU, 0, 0, r)));
    }
  }
  function palm(m, h) {
    var lean = (rnd() - .5) * .5;
    add('trunk', G.trunk, mul(m, M(0, 0, 0, 0, 0, lean)).scale(new THREE.Vector3(.8, h, .8)));
    var top = new THREE.Vector3(0, h, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), lean);
    for (var i = 0; i < 9; i++) add('frond', G.frond, mul(m, M(top.x, top.y, 0, i * TAU / 9 + rnd() * .3, 0, 0)), swayX(.33));
    for (i = 0; i < 3; i++) add('coconut', G.icoA, mul(m, M(top.x + Math.cos(i * 2.1) * .2, top.y - .25, Math.sin(i * 2.1) * .2, 0, 0, 0, .16)));
  }
  function bananaTree(m) {
    var h = 1.4 + rnd() * .6;
    add('leaf1', G.trunk, mul(m, M(0, 0, 0)).scale(new THREE.Vector3(.85, h, .85)));
    for (var i = 0; i < 6; i++) add('banana', G.bleaf, mul(m, M(0, h, 0, i * TAU / 6 + rnd() * .4, 0, 0)), swayX(.5));
  }
  function hut(m, w, d, ht) {
    add('plinth', G.box, mul(m, M(0, 0, 0)).scale(new THREE.Vector3(w + .5, .3, d + .5)));
    add('wall', G.box, mul(m, M(0, .3, 0)).scale(new THREE.Vector3(w, ht, d)));
    add('door', G.box, mul(m, M(0, .3, d / 2)).scale(new THREE.Vector3(.8, 1.6, .06)));
    add('straw', G.roof, mul(m, M(0, .3 + ht, 0)).scale(new THREE.Vector3(w * 1.05 + .9, 1.9, d * 1.05 + .9)));
  }
  function haystack(m) {
    add('straw', G.hay, mul(m, M(0, 0, 0, rnd() * TAU, 0, 0, .8 + rnd() * .4)));
    add('trunk', G.trunk, mul(m, M(0, 1.5, 0)).scale(new THREE.Vector3(.25, 1.6, .25)));
  }
  function pond(m, r) {
    add('water', G.disc, mul(m, M(0, .03, 0, 0, 0, 0, r)));
    add('plinth', G.disc, mul(m, M(0, .015, 0, 0, 0, 0, r + .5)));
    for (var i = 0; i < 6; i++) {
      var a = rnd() * TAU, d = r * (.3 + rnd() * .6);
      add('lily', G.disc, mul(m, M(Math.cos(a) * d, .05, Math.sin(a) * d, 0, 0, 0, .3)));
      if (i % 2) add('shapla', G.icoA, mul(m, M(Math.cos(a) * d, .14, Math.sin(a) * d, 0, 0, 0, .1)));
    }
  }

  /* ── the cloths: each section of the page, painted as a kantha ── */
  var scenes = [].slice.call(document.querySelectorAll('.s3')), N = scenes.length, LOOP = N * SPACE;
  var BEND = 3.8;
  function sideOf(i) { return i % 2 ? -1 : 1; }
  function roadX(z) {
    var u = -z / SPACE, i = Math.floor(u), f = u - i;
    i = ((i % N) + N) % N;
    return lerp(sideOf(i), sideOf((i + 1) % N), (1 - Math.cos(f * Math.PI)) / 2) * BEND;
  }
  function roadGeometry(z0, z1, half) {
    var pos = [], uv = [], idx = [], s = 0, px = null, pz = 0, n = 0;
    for (var z = z0; z >= z1; z -= .5) {
      var x = roadX(z), dx = roadX(z - .25) - roadX(z + .25), dz = -.5, l = Math.hypot(dx, dz), rx = -dz / l, rz = dx / l;
      if (px !== null) s += Math.hypot(x - px, z - pz);
      px = x; pz = z;
      pos.push(x - rx * half, 0, z - rz * half, x + rx * half, 0, z + rz * half);
      uv.push(0, s / (half * 2), 1, s / (half * 2));
      if (n) { var a = (n - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      n++;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  }
  function clothColor(i) {
    var m = /(\d+),\s*(\d+),\s*(\d+)/.exec(scenes[i].querySelector('.panel').style.getPropertyValue('--pcloth') || '');
    return m ? 'rgb(' + m[1] + ',' + m[2] + ',' + m[3] + ')' : '#22305E';
  }
  function titleOf(i) {
    if (i === 0) return ['Shamim Reza', 'শামীম রেজা'];
    var h = scenes[i].querySelector('.stitch-h .vh'), b = scenes[i].querySelector('.bn');
    return [h ? h.textContent : '', b ? b.textContent : ''];
  }
  function kanthaTexture(i, w, h) {
    var W = 1024, H = Math.round(1024 * h / w), col = clothColor(i), tt = titleOf(i);
    var tex = paint(W, H, draw);
    function draw(g) {
      g.fillStyle = col; g.fillRect(0, 0, W, H);
      stitch(g, 'rgba(246,237,211,.13)', 2, [6, 6]);
      for (var y = 14; y < H; y += 22) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * .3, y - 5, W * .7, y + 5, W, y); g.stroke(); }
      stitch(g, CREAM, 5, [16, 11]); g.strokeRect(22, 22, W - 44, H - 44);
      stitch(g, KODOM, 4, [3, 10]); g.strokeRect(58, 58, W - 116, H - 116);
      stitch(g, RED, 4, [10, 8]); g.beginPath();
      for (var x = 70; x < W - 70; x += 28) { g.moveTo(x, 40); g.lineTo(x + 14, 30); g.lineTo(x + 28, 40); g.moveTo(x, H - 40); g.lineTo(x + 14, H - 50); g.lineTo(x + 28, H - 40); }
      g.stroke();
      [[60, 60], [W - 60, 60], [60, H - 60], [W - 60, H - 60]].forEach(function (p) { flower(g, p[0], p[1], 34, KODOM, 3); });
      g.save(); g.globalAlpha = .28; g.translate(W / 2, H * .62);
      for (var r = 0; r < 16; r++) { g.rotate(TAU / 16); stitch(g, CREAM, 4, [8, 6]); g.beginPath(); g.ellipse(0, -Math.min(W, H) * .2, 26, 60, 0, 0, TAU); g.stroke(); }
      g.restore();
      g.textAlign = 'center'; g.setLineDash([]);
      g.font = '700 ' + Math.round(W * .1) + 'px Kalam, cursive';
      g.lineWidth = 6; g.strokeStyle = KODOM; g.setLineDash([7, 6]); g.strokeText(tt[0], W / 2, H * .36);
      g.fillStyle = CREAM; g.fillText(tt[0], W / 2, H * .36);
      g.setLineDash([]); g.font = Math.round(W * .055) + 'px "Tiro Bangla", serif'; g.fillStyle = KODOM; g.fillText(tt[1], W / 2, H * .36 + W * .09);
    }
    // repaint once the stitched fonts have arrived
    if (document.fonts) document.fonts.ready.then(function () { draw(tex.image.getContext('2d')); tex.needsUpdate = true; });
    return tex;
  }
  function cloth(i, w, h, mode, amp) {
    var mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 36, 24), clothMaterial(kanthaTexture(i, w, h), w, h, mode, amp));
    mesh.castShadow = true;
    mesh.userData.cloth = true;
    return mesh;
  }
  function mesh(geo, mat, m) { var o = new THREE.Mesh(geo, mat); if (m) o.applyMatrix4(m); o.castShadow = o.receiveShadow = true; return o; }
  function pole(x, z, h, mat) { var o = mesh(new THREE.CylinderGeometry(.07, .08, h, 7).translate(0, h / 2, 0), mat || MAT.bamboo); o.position.set(x, 0, z); return o; }
  function rope(a, b, sag) {
    var mid = a.clone().lerp(b, .5); mid.y -= sag;
    return mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 16, .018, 4), MAT.rope);
  }
  // each builder returns a group (local +z faces the road) and its cloth
  var BUILD = [
    function (i) { // the woman stitching the kantha on a low frame, on her mat
      var g = new THREE.Group(), c = cloth(i, 2.6, 1.9, 0, .02);
      c.position.set(0, 1.15, 0); c.rotation.x = -.22; g.add(c);
      var fr = new THREE.Group(); fr.position.copy(c.position); fr.rotation.copy(c.rotation); g.add(fr);
      [[0, .97, 2.8, .07], [0, -.97, 2.8, .07], [-1.33, 0, .07, 2], [1.33, 0, .07, 2]].forEach(function (b) { fr.add(mesh(new THREE.BoxGeometry(b[2], b[3], .08), MAT.wood, M(b[0], b[1], 0))); });
      [[-1.2, .4], [1.2, .4]].forEach(function (p) { g.add(mesh(new THREE.BoxGeometry(.08, .8, .08), MAT.wood, M(p[0], .4, p[1]))); });
      var matm = mesh(new THREE.PlaneGeometry(5, 3).rotateX(-Math.PI / 2), MAT.mat, M(-.6, .02, .6)); g.add(matm);
      var woman = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.46), new THREE.MeshStandardMaterial({ map: imageTexture(document.getElementById('artWoman')), transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: 1 }));
      woman.position.set(-1.8, .73, .75); woman.castShadow = true; g.add(woman);
      var basket = new THREE.Mesh(new THREE.PlaneGeometry(.62, .42), new THREE.MeshStandardMaterial({ map: imageTexture(document.getElementById('artBasket')), transparent: true, alphaTest: .4, side: THREE.DoubleSide }));
      basket.position.set(1.8, .21, 1); g.add(basket);
      return { g: g, c: c };
    },
    function (i) { // drying on a line between bamboo poles
      var g = new THREE.Group(), w = 3, h = 2, c = cloth(i, w, h, 0, .12);
      g.add(pole(-2.2, 0, 2.9), pole(2.2, 0, 2.9));
      g.add(rope(new THREE.Vector3(-2.2, 2.82, 0), new THREE.Vector3(2.2, 2.82, 0), .25));
      c.position.set(0, 2.6 - h / 2, .02); g.add(c);
      [-1.3, 0, 1.3].forEach(function (x) { g.add(mesh(new THREE.BoxGeometry(.05, .14, .06), MAT.wood, M(x, 2.62, .04))); });
      return { g: g, c: c };
    },
    function (i) { // the sail of a country boat on a pond
      var g = new THREE.Group(), w = 2.6, h = 3.2, c = cloth(i, w, h, 1, .22), boat = new THREE.Group();
      boat.add(mesh(G.hull, MAT.wood, M(0, .25, -.2, Math.PI / 2 + .25)));
      boat.add(mesh(G.chhoi, MAT.straw, M(.25, .5, .8, .25)));
      boat.add(mesh(new THREE.CylinderGeometry(.05, .06, 4.6, 6).translate(0, 2.3, 0), MAT.wood, M(0, .3, -.4)));
      boat.add(mesh(new THREE.CylinderGeometry(.035, .035, w + .3, 5).rotateZ(Math.PI / 2), MAT.wood, M(0, 4.25, -.36)));
      c.position.set(0, 4.2 - h / 2, -.32); boat.add(c);
      boat.userData.bob = true; g.add(boat);
      var water = new THREE.Group(); pondInto(water, 4.2); water.position.set(0, 0, -.4); g.add(water);
      return { g: g, c: c };
    },
    function (i) { // strung between two kodom trees
      var g = new THREE.Group(), w = 3, h = 1.8, c = cloth(i, w, h, 0, .1);
      [-2.4, 2.4].forEach(function (x) {
        g.add(mesh(new THREE.CylinderGeometry(.14, .22, 3, 6).translate(0, 1.5, 0), MAT.trunk, M(x, 0, -.2)));
        for (var k = 0; k < 3; k++) g.add(mesh(G.icoB, MAT['leaf' + k], M(x + (k - 1) * .5, 3.6 + (k % 2) * .5, -.3, k, 0, 0, 1.2)));
        for (k = 0; k < 4; k++) g.add(mesh(G.icoA, MAT.kodom, M(x + Math.cos(k * 1.7) * 1.1, 3.2 + k * .25, .6 + Math.sin(k) * .3, 0, 0, 0, .12)));
      });
      g.add(rope(new THREE.Vector3(-2.3, 2.75, -.05), new THREE.Vector3(2.3, 2.75, -.05), .18));
      c.position.set(0, 2.6 - h / 2, 0); g.add(c);
      return { g: g, c: c };
    },
    function (i) { // over a bamboo fence
      var g = new THREE.Group(), w = 3, h = 1.5, c = cloth(i, w, h, 0, .05);
      for (var x = -4; x <= 4.01; x += .8) g.add(pole(x, -.1, 2.1));
      [.6, 1.95].forEach(function (y) { g.add(mesh(new THREE.CylinderGeometry(.05, .05, 8.4, 6).rotateZ(Math.PI / 2), MAT.bamboo, M(0, y, -.02))); });
      c.position.set(0, 1.95 - h / 2, .06); g.add(c);
      return { g: g, c: c };
    },
    function (i) { // a mela banner between two palms, with bunting
      var g = new THREE.Group(), w = 3.2, h = 1.9, c = cloth(i, w, h, 0, .1), colors = [0xE2553A, 0xEDC04A, 0x8EC9E8, 0x8FD18B, 0xF29BB5];
      [-2.8, 2.8].forEach(function (x) {
        var tr = new THREE.Group(); tr.position.set(x, 0, -.3);
        tr.add(mesh(new THREE.CylinderGeometry(.13, .18, 5.2, 6).translate(0, 2.6, 0), MAT.trunk));
        for (var k = 0; k < 9; k++) tr.add(mesh(G.frond, MAT.frond, M(0, 5.2, 0, k * TAU / 9)));
        g.add(tr);
      });
      var a = new THREE.Vector3(-2.75, 3.4, -.2), b = new THREE.Vector3(2.75, 3.4, -.2), mid = a.clone().lerp(b, .5); mid.y -= .5;
      var curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      g.add(mesh(new THREE.TubeGeometry(curve, 16, .015, 4), MAT.rope));
      for (var k = 1; k < 14; k++) {
        var p = curve.getPoint(k / 14), tri = new THREE.BufferGeometry();
        tri.setAttribute('position', new THREE.Float32BufferAttribute([-.14, 0, 0, .14, 0, 0, 0, -.32, 0], 3)); tri.computeVertexNormals();
        g.add(mesh(tri, std({ color: colors[k % 5], side: THREE.DoubleSide }), M(p.x, p.y, p.z)));
      }
      g.add(rope(new THREE.Vector3(-2.75, 3.1, -.2), new THREE.Vector3(-w / 2, 2.85, 0), 0), rope(new THREE.Vector3(2.75, 3.1, -.2), new THREE.Vector3(w / 2, 2.85, 0), 0));
      c.position.set(0, 2.85 - h / 2, 0); g.add(c);
      return { g: g, c: c };
    },
    function (i) { // on the wall of a hut, under a hurricane lamp
      var g = new THREE.Group(), w = 2.6, h = 1.7, c = cloth(i, w, h, 0, .02), hb = new THREE.Group();
      [[MAT.plinth, 0, 6.5, .3, 4.5], [MAT.wall, .3, 6, 2.6, 4], [MAT.straw, 2.9, 7.4, 2.2, 5.4]].forEach(function (b) {
        var o = mesh(b[0] === MAT.straw ? G.roof : G.box, b[0]); o.position.y = b[1]; o.scale.set(b[2], b[3], b[4]); hb.add(o);
      });
      hb.position.set(0, 0, -2.05); g.add(hb);
      c.position.set(-.3, 1.65, .02); g.add(c);
      var lamp = new THREE.Group(); lamp.position.set(2.4, 2.25, .25);
      lamp.add(mesh(new THREE.CylinderGeometry(.09, .11, .26, 8), MAT.lamp), mesh(new THREE.CylinderGeometry(.13, .13, .04, 8), MAT.metal, M(0, .15, 0)), mesh(new THREE.CylinderGeometry(.13, .13, .05, 8), MAT.metal, M(0, -.15, 0)));
      lamp.userData.lamp = true; g.add(lamp);
      return { g: g, c: c };
    }
  ];
  function pondInto(group, r) {
    group.add(mesh(G.disc, MAT.plinth, M(0, .015, 0, 0, 0, 0, r + .5)), mesh(G.disc, MAT.water, M(0, .04, 0, 0, 0, 0, r)));
    for (var k = 0; k < 7; k++) { var a = k * .9, d = r * (.45 + (k % 3) * .15); group.add(mesh(G.disc, MAT.lily, M(Math.cos(a) * d, .06, Math.sin(a) * d, 0, 0, 0, .28))); }
  }

  // place the cloths down the road, alternating sides, turned towards someone walking up
  var world = new THREE.Group(), spots = [];
  for (var si = 0; si < N; si++) {
    var side = sideOf(si), b = BUILD[si % BUILD.length](si);
    b.g.position.set(roadX(-si * SPACE) + side * 4.3, 0, -si * SPACE); b.g.rotation.y = -side * .55;
    world.add(b.g);
    spots.push({ side: side, cloth: b.c, z: -si * SPACE });
  }
  world.updateMatrixWorld(true);
  spots.forEach(function (s) {
    var c = s.cloth, p = c.geometry.parameters;
    s.center = c.getWorldPosition(new THREE.Vector3());
    s.normal = new THREE.Vector3(0, 0, 1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion()));
    s.w = p.width; s.h = p.height;
  });

  // the village around them
  function clearOf(x, z) {
    var dx = x - roadX(z);
    for (var i = 0; i < N; i++) { var s = spots[i]; if (Math.abs(z - s.z) < 9 && dx * s.side > 0 && Math.abs(dx) < 11) return false; }
    return Math.abs(dx) > 3;
  }
  for (var z = 0; z > -LOOP; z -= 2.6 + rnd() * 2.4) {
    for (var sd = -1; sd <= 1; sd += 2) {
      var zz = z - rnd() * 2, off = sd * (3.2 + Math.pow(rnd(), 1.6) * 30), x = roadX(zz) + off;
      if (!clearOf(x, zz) || rnd() < .25) continue;
      var m = M(x, 0, zz, rnd() * TAU), r = rnd();
      if (r < .38) roundTree(m, 1);
      else if (r < .62) palm(m, 4 + rnd() * 3);
      else if (r < .76) bananaTree(m);
      else if (r < .86 && Math.abs(off) > 6) hut(M(x, 0, zz, sd > 0 ? -Math.PI / 2 + (rnd() - .5) * .6 : Math.PI / 2 + (rnd() - .5) * .6), 3.4 + rnd(), 2.6 + rnd(), 2);
      else if (r < .94) haystack(m);
      else if (Math.abs(off) > 8) pond(m, 2.5 + rnd() * 2);
    }
    for (sd = -1; sd <= 1; sd += 2) roundTree(M(roadX(z) + sd * (34 + rnd() * 26), 0, z - rnd() * 2, rnd() * TAU), 1.6 + rnd() * 1.4); // the tree line
  }
  var village = new THREE.Group();
  Object.keys(bins).forEach(function (k) {
    var o = new THREE.Mesh(merge(bins[k]), MAT[k]);
    o.castShadow = k !== 'water' && k !== 'lily'; o.receiveShadow = true; o.frustumCulled = false;
    village.add(o);
  });
  world.add(village);
  // grass tufts and flowers, instanced
  var tuft = new THREE.PlaneGeometry(.5, .45).translate(0, .225, 0);
  tuft = merge([{ g: tuft, m: new THREE.Matrix4(), sway: swayY(2.2) }, { g: tuft, m: M(0, 0, 0, Math.PI / 2), sway: swayY(2.2) }]);
  var TUFTS = small ? 1800 : 4000, grass = new THREE.InstancedMesh(tuft, MAT.grass, TUFTS);
  for (var t = 0; t < TUFTS; t++) {
    var gz = -rnd() * LOOP, gx = roadX(gz) + (rnd() < .5 ? -1 : 1) * (1.9 + Math.pow(rnd(), 1.4) * 28);
    grass.setMatrixAt(t, M(gx, 0, gz, rnd() * TAU, 0, 0, .7 + rnd() * .8));
  }
  grass.frustumCulled = false; grass.receiveShadow = true;
  world.add(grass);

  // the loop: the village is laid three times end to end, so walking past the last cloth leads home
  scene.add(world);
  [-1, 1].forEach(function (k) { var copy = world.clone(true); copy.position.z = k * LOOP; scene.add(copy); });
  var bobbers = [], lamps = [];
  scene.traverse(function (o) { if (o.userData.bob) bobbers.push(o); if (o.userData.lamp) lamps.push(o); });

  var ground = new THREE.Mesh(new THREE.PlaneGeometry(260, LOOP + 200).rotateX(-Math.PI / 2), std({ map: T.ground, roughness: 1 }));
  ground.position.z = -LOOP / 2 - 30; ground.receiveShadow = true;
  T.ground.repeat.set(260 / 6, (LOOP + 200) / 6);
  var road = new THREE.Mesh(roadGeometry(100, -LOOP - 100, 1.6), std({ map: T.road, roughness: 1 }));
  road.position.y = .015; road.receiveShadow = true;
  scene.add(ground, road);

  /* ── light, from the page's sky ── */
  var hemi = new THREE.HemisphereLight(0xcfe7f7, 0x3d5a2a, 1.4), sun = new THREE.DirectionalLight(0xfff2d0, 2.6), moon = new THREE.DirectionalLight(0x8fa8ff, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 120 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  var lampLight = new THREE.PointLight(0xffb347, 0, 12, 1.6);
  scene.add(hemi, sun, sun.target, moon, moon.target, lampLight);
  var sunDir = new THREE.Vector3(0, 1, -.3), night = 0;
  NK.onSky = function (s) {
    var el = Math.max(s.e, 3) * Math.PI / 180, az = clamp(s.h, -1.1, 1.1) * Math.PI / 2;
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    var up = smooth(-3, 12, s.e) * (1 - s.grey * .75);
    sun.intensity = 3 * up;
    sun.color.set('#fff3e0').lerp(new THREE.Color('#ffa060'), clamp(s.golden * 2, 0, 1));
    sun.castShadow = renderer.shadowMap.enabled && up > .05;
    hemi.intensity = (.25 + 1.25 * s.day) * (1 - s.dark * .4);
    hemi.color.set(s.mid); hemi.groundColor.set('#3d5a2a').multiplyScalar(.4 + .6 * s.day);
    moon.intensity = .55 * s.night * (1 - s.grey);
    night = s.night;
    scene.fog.color.set(s.bot);
    scene.fog.near = 26 - s.fog * 18; scene.fog.far = 150 - s.fog * 100;
    MAT.lamp.color.set(night > .3 ? '#ffd27a' : '#c9b28a');
    U.uWind.value = 1 + s.wind * 1.6 + (s.rain ? .5 : 0);
  };
  if (NK.sky) NK.onSky(NK.sky);

  /* ── scroll: Lenis makes it glide, and loops it (infinite) ── */
  var spacer = document.createElement('div');
  spacer.setAttribute('aria-hidden', 'true');
  body.appendChild(spacer);
  history.scrollRestoration = 'manual';
  var lenis = new Lenis({ infinite: true, syncTouch: true, lerp: .075, wheelMultiplier: .9, touchMultiplier: 1.6 });
  var W, H, TRAVEL, LEAD, TAIL, total, seg = [], TOP = 72, BOT = 92, last = null;
  function measure() {
    W = innerWidth; H = innerHeight; TRAVEL = H * 1.25; LEAD = H * .1; TAIL = H * .25;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    var avail = H - TOP - BOT, at = 0, was = last;
    seg = scenes.map(function (el) {
      var h = el.offsetHeight, w = el.offsetWidth, pan = Math.max(0, h - avail);
      var g = { start: at, w: w, h: h, pan: pan, top: pan ? TOP : TOP + (avail - h) / 2 };
      g.len = LEAD + pan + TAIL + TRAVEL; at += g.len;
      return g;
    });
    total = at;
    spacer.style.height = (total + H) + 'px';
    lenis.resize();
    // panels change height as fonts arrive: stay at the same cloth
    if (was) lenis.scrollTo(seg[was.i].start + Math.min(was.s, seg[was.i].len - 1), { immediate: true, force: true });
  }
  function state(pos) {
    pos = ((pos % total) + total) % total;
    for (var i = 0; i < N - 1 && pos >= seg[i].start + seg[i].len; i++);
    var g = seg[i], s = pos - g.start, dw = LEAD + g.pan + TAIL;
    if (s < dw) return { i: i, s: s, t: 0, pan: clamp(s - LEAD, 0, g.pan) };
    return { i: i, s: s, t: clamp((s - dw) / TRAVEL, 0, 1), pan: g.pan };
  }

  /* ── camera: stand before a cloth, turn back to the path, walk, turn to the next ── */
  var tanHalf = Math.tan(FOV / 2 * Math.PI / 180);
  function viewOf(i, zShift) {
    var s = spots[i], aspect = W / H;
    var d = Math.max(5.2, Math.max(s.h * .62 / tanHalf, s.w * .6 / (tanHalf * aspect)) * 1.45);
    var pos = s.center.clone().addScaledVector(s.normal, d);
    pos.y = clamp(pos.y, 1.3, s.center.y + .9); pos.z += zShift || 0;
    var tgt = s.center.clone(); tgt.y += .25; tgt.z += zShift || 0;
    return { pos: pos, tgt: tgt };
  }
  function walkAt(z, out) { out.pos.set(roadX(z), 1.62 + Math.abs(Math.sin(z * 1.1)) * .05, z); out.tgt.set(roadX(z - 10), 1.4, z - 12); return out; }
  var A = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() }, B = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() }, Wk = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  var camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
  function pose(st) {
    var a = viewOf(st.i), wrap = st.i === N - 1 ? -LOOP : 0, b = viewOf((st.i + 1) % N, wrap);
    if (st.t === 0) { camPos.copy(a.pos); camTgt.copy(a.tgt); return; }
    var e = (1 - Math.cos(st.t * Math.PI)) / 2, k = Math.min(1, Math.sin(st.t * Math.PI) * 2.2);
    A.pos.lerpVectors(a.pos, b.pos, e); A.tgt.lerpVectors(a.tgt, b.tgt, e);
    walkAt(lerp(a.pos.z, b.pos.z, e), Wk);
    camPos.lerpVectors(A.pos, Wk.pos, k); camTgt.lerpVectors(A.tgt, Wk.tgt, k);
  }

  /* ── the readable panel over the cloth you are standing at ── */
  var held = scenes.map(function () { return { hover: false, focus: false, amp: 1 }; });
  scenes.forEach(function (el, j) {
    el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') held[j].hover = true; });
    el.addEventListener('pointerleave', function () { held[j].hover = false; });
    el.addEventListener('focusin', function () { held[j].focus = true; });
    el.addEventListener('focusout', function () { held[j].focus = false; });
  });
  function overlay(st) {
    var t = U.uTime.value, gust = clamp(.6 + (U.uWind.value - 1) * .4, .6, 1.4);
    scenes.forEach(function (el, j) {
      var g = seg[j], o = 0, h = held[j];
      if (j === st.i) o = 1 - smooth(0, .07, st.t);
      else if (j === (st.i + 1) % N) o = smooth(.94, 1, st.t);
      el.style.opacity = o.toFixed(3);
      el.classList.toggle('on', o > .02);
      if (o <= .02) return;
      var pan = j === st.i ? st.pan : 0;
      h.amp += ((h.hover || h.focus ? .15 : 1) - h.amp) * .05;
      var w = gust * h.amp * o;
      var rx = (Math.sin(t * .9 + j) * 1 + Math.sin(t * 2.3 + j * 3) * .25) * w;
      var ry = (Math.sin(t * .63 + j * 2) * 2.4 + Math.sin(t * 1.7) * .6) * w;
      var rz = Math.sin(t * .47 + j) * .3 * w;
      el.style.transform = 'translate(' + ((W - g.w) / 2).toFixed(1) + 'px,' + (g.top - pan + (1 - o) * 26 + Math.sin(t * 1.1 + j) * 5 * w).toFixed(1) + 'px) perspective(1500px) rotateX(' + rx.toFixed(3) + 'deg) rotateY(' + ry.toFixed(3) + 'deg) rotateZ(' + rz.toFixed(3) + 'deg) scale(' + (.96 + o * .04).toFixed(3) + ')';
      el.style.setProperty('--fold', ((t * 38 * gust) % 640).toFixed(1) + 'px');
      el.style.setProperty('--fold-o', (.35 + .65 * w).toFixed(2));
    });
  }

  /* ── navigation: links to a section and keyboard focus walk you there ── */
  function sceneOf(node) { for (var i = 0; i < N; i++) if (scenes[i].contains(node)) return i; return -1; }
  function goTo(i, smoothly) { lenis.scrollTo(seg[i].start, smoothly ? { duration: 2.4 } : { immediate: true, force: true }); }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]'), el = a && document.getElementById(a.getAttribute('href').slice(1)), i = el ? sceneOf(el) : -1;
    if (i < 0) return;
    e.preventDefault(); goTo(i, true);
  });
  document.addEventListener('focusin', function (e) {
    var i = sceneOf(e.target);
    if (i >= 0) setTimeout(function () { if (!last || last.i !== i || last.t !== 0) goTo(i, false); });
  });

  measure();
  addEventListener('resize', measure);
  if ('ResizeObserver' in window) {
    var pending = false, ro = new ResizeObserver(function () { if (!pending) { pending = true; requestAnimationFrame(function () { pending = false; measure(); }); } });
    scenes.forEach(function (el) { ro.observe(el); });
  }
  var start = location.hash && document.getElementById(location.hash.slice(1));
  if (start && sceneOf(start) > 0) { goTo(sceneOf(start), false); last = state(seg[sceneOf(start)].start); }

  var skyPan = document.getElementById('skyPan'), fwd = new THREE.Vector3(), clock = new THREE.Clock(), lastPos = -1, idle = 0;
  var slowT = 0, slowN = 0, lastTime = 0;
  function frame(time) {
    requestAnimationFrame(frame);
    lenis.raf(time);
    // too slow while walking: step the resolution down, never below 1
    if (lastTime && idle === 0 && pixelRatio > 1) {
      slowT += time - lastTime; slowN++;
      if (slowN === 90) {
        if (slowT / slowN > 26) { pixelRatio = Math.max(1, pixelRatio - .25); renderer.setPixelRatio(pixelRatio); renderer.setSize(W, H, false); }
        slowT = slowN = 0;
      }
    }
    lastTime = time;
    var pos = lenis.scroll, moving = pos !== lastPos;
    lastPos = pos;
    // standing still: the breeze keeps moving, but at half the frame rate
    idle = moving ? 0 : idle + 1;
    if (idle > 30 && idle % 2) return;
    var st = last = state(pos), dt = Math.min(.05, clock.getDelta());
    U.uTime.value += dt * (idle > 30 ? 2 : 1);
    pose(st);
    camera.position.copy(camPos); camera.lookAt(camTgt);
    // keep the sun's shadow box around wherever you are
    sun.position.copy(camPos).addScaledVector(sunDir, 60); sun.target.position.copy(camPos).add(new THREE.Vector3(0, 0, -8));
    moon.position.copy(camPos).add(new THREE.Vector3(-30, 50, 20)); moon.target.position.copy(camPos);
    sun.target.updateMatrixWorld(); moon.target.updateMatrixWorld();
    // the hut lamp nearest you lights up at night
    var lp = null, best = 1e9;
    lamps.forEach(function (l) { var p = l.getWorldPosition(fwd), d = p.distanceToSquared(camPos); if (d < best) { best = d; lp = p.clone(); } });
    if (lp) { lampLight.position.copy(lp); lampLight.intensity = night * 4 * (.92 + Math.sin(time / 90) * .08); }
    bobbers.forEach(function (o, k) { o.position.y = Math.sin(time / 900 + k) * .06; o.rotation.z = Math.sin(time / 1300 + k) * .025; });
    // the painted sky turns with you
    camera.getWorldDirection(fwd);
    var heading = clamp(Math.atan2(fwd.x, -fwd.z), -1.2, 1.2);
    skyPan.style.transform = 'translateX(' + (-Math.tan(heading) * (H / 2) / tanHalf).toFixed(1) + 'px)';
    overlay(st);
    if (NK.setChapter) NK.setChapter(st.t < .5 ? st.i : (st.i + 1) % N);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
})();
