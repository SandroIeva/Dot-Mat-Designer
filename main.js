// ── Dot Matrix Block Pattern Designer ──

const mainCanvas = document.getElementById('mainCanvas');
const mainCtx = mainCanvas.getContext('2d');
const vp = document.getElementById('vp');

const tileCV = document.createElement('canvas');
const tileCX = tileCV.getContext('2d');

let shape = 'circle';
let colorKey = 'purple';
let baseSeed = Math.floor(Math.random() * 99999);
let zm = 1, px = 0, py = 0;
let panning = false, pmx, pmy, ppx, ppy;
let renderTimer = null;

// ── Colors ──
const COLORS = {
  purple: { hi:[175,130,255], mid:[110,65,200], dim:[28,20,65], label:'#7c3aed' },
  violet: { hi:[210,120,255], mid:[145,55,195], dim:[38,16,55], label:'#a032c8' },
  blue:   { hi:[100,140,255], mid:[50,80,205],  dim:[16,22,60], label:'#3250dc' },
  cyan:   { hi:[80,225,255],  mid:[25,155,205], dim:[8,38,55],  label:'#1eb4dc' },
  green:  { hi:[70,240,120],  mid:[25,165,65],  dim:[8,38,20],  label:'#1eb450' },
  fire:   { hi:[255,150,40],  mid:[215,75,15],  dim:[50,18,6],  label:'#dc5014' },
  pink:   { hi:[255,110,180], mid:[205,45,115], dim:[50,13,32], label:'#dc3282' },
  gold:   { hi:[255,210,60],  mid:[205,155,20], dim:[48,36,8],  label:'#dcaa1e' },
  white:  { hi:[230,230,245], mid:[155,155,175], dim:[32,32,40], label:'#bbbbc8' },
};

// ── Seeded RNG ──
function makeRng(s) {
  s = s | 0;
  return function() {
    s = (s + 0x6D2B79F5) | 0;
    var t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Block shapes (Tetris-like, constrained) ──
function getShapes(mw, mh) {
  var out = [];
  for (var w = 1; w <= mw; w++) {
    for (var h = 1; h <= mh; h++) {
      if (w === 1 && h === 1) continue;
      var cells = [];
      for (var dy = 0; dy < h; dy++)
        for (var dx = 0; dx < w; dx++)
          cells.push([dx, dy]);
      out.push(cells);
    }
  }
  if (mw >= 2 && mh >= 2) {
    out.push([[0,0],[1,0],[0,1]]);
    out.push([[0,0],[1,0],[1,1]]);
    out.push([[0,0],[0,1],[1,1]]);
    out.push([[1,0],[0,1],[1,1]]);
  }
  if (mw >= 3 && mh >= 2) {
    out.push([[0,0],[1,0],[2,0],[1,1]]);
    out.push([[0,0],[1,0],[2,0],[0,1]]);
    out.push([[0,0],[1,0],[2,0],[2,1]]);
    out.push([[0,0],[1,0],[1,1],[2,1]]);
    out.push([[1,0],[2,0],[0,1],[1,1]]);
  }
  if (mw >= 2 && mh >= 3) {
    out.push([[0,0],[0,1],[0,2],[1,1]]);
    out.push([[1,0],[1,1],[1,2],[0,1]]);
    out.push([[0,0],[0,1],[1,1],[1,2]]);
    out.push([[1,0],[1,1],[0,1],[0,2]]);
  }
  return out;
}

function genLayer(cols, rows, count, mw, mh, rng) {
  var grid = [];
  for (var i = 0; i < rows; i++) {
    grid[i] = [];
    for (var j = 0; j < cols; j++) grid[i][j] = 0;
  }
  var shapes = getShapes(mw, mh);
  if (shapes.length === 0) return grid;

  for (var n = 0; n < count; n++) {
    var si = Math.floor(rng() * shapes.length);
    var s = shapes[si];
    var bx = Math.floor(rng() * cols);
    var by = Math.floor(rng() * rows);
    var brt = 0.6 + rng() * 0.4;
    for (var k = 0; k < s.length; k++) {
      var xx = (bx + s[k][0]) % cols;
      var yy = (by + s[k][1]) % rows;
      if (brt > grid[yy][xx]) grid[yy][xx] = brt;
    }
  }
  return grid;
}

// ── Drawing ──
function dot(c, cx, cy, r) {
  if (r < 0.5) return;
  if (shape === 'circle') {
    c.beginPath(); c.arc(cx, cy, r, 0, 6.2832); c.fill();
  } else if (shape === 'square') {
    c.fillRect(cx - r, cy - r, r * 2, r * 2);
  } else if (shape === 'diamond') {
    c.beginPath(); c.moveTo(cx, cy - r); c.lineTo(cx + r, cy);
    c.lineTo(cx, cy + r); c.lineTo(cx - r, cy); c.closePath(); c.fill();
  }
}

function val(id) { return +document.getElementById(id).value; }

function makeTile(seed) {
  var ts = val('tileSize');
  var sp = val('spacing');
  var cols = ts, rows = ts;

  tileCV.width = cols * sp;
  tileCV.height = rows * sp;
  var c = tileCX;

  var bgColor = document.getElementById('bg').value;
  c.fillStyle = bgColor;
  c.fillRect(0, 0, tileCV.width, tileCV.height);

  var layer1 = genLayer(cols, rows, val('l1n'), val('l1w'), val('l1h'), makeRng(seed));
  var layer2 = genLayer(cols, rows, val('l2n'), val('l2w'), val('l2h'), makeRng(seed + 7777));

  var col = COLORS[colorKey];
  var maxR = sp * 0.45;
  var l1sp = val('l1s') / 100;
  var l1op = val('l1o') / 100;
  var l2sp = val('l2s') / 100;
  var l2op = val('l2o') / 100;
  var l3sp = val('l3s') / 100;
  var l3op = val('l3o') / 100;
  var glow = val('glow');

  for (var y = 0; y < rows; y++) {
    for (var x = 0; x < cols; x++) {
      var cx = x * sp + sp / 2;
      var cy = y * sp + sp / 2;
      var v1 = layer1[y][x];
      var v2 = layer2[y][x];

      if (v1 > 0) {
        var r = maxR * l1sp * (0.88 + v1 * 0.12);
        var clr = 'rgb(' + col.hi[0] + ',' + col.hi[1] + ',' + col.hi[2] + ')';
        c.shadowBlur = glow > 0 ? glow * 1.2 * v1 : 0;
        c.shadowColor = clr;
        c.fillStyle = clr;
        c.globalAlpha = l1op * (0.75 + v1 * 0.25);
        dot(c, cx, cy, r);
      } else if (v2 > 0) {
        var r2 = maxR * l2sp * (0.82 + v2 * 0.18);
        var clr2 = 'rgb(' + col.mid[0] + ',' + col.mid[1] + ',' + col.mid[2] + ')';
        c.shadowBlur = glow > 0 ? glow * 0.5 * v2 : 0;
        c.shadowColor = clr2;
        c.fillStyle = clr2;
        c.globalAlpha = l2op * (0.58 + v2 * 0.42);
        dot(c, cx, cy, r2);
      } else {
        c.shadowBlur = 0;
        var r3 = maxR * l3sp;
        c.fillStyle = 'rgb(' + col.dim[0] + ',' + col.dim[1] + ',' + col.dim[2] + ')';
        c.globalAlpha = l3op;
        dot(c, cx, cy, r3);
      }
      c.globalAlpha = 1;
    }
  }
  c.shadowBlur = 0;
}

function render() {
  try {
    var rx = val('repeatX');
    var ry = val('repeatY');
    var tv = val('tileVar') / 100;
    var border = document.getElementById('showBorder').checked;
    var ts = val('tileSize');

    var numVar = tv > 0 ? Math.max(2, Math.min(6, Math.ceil(tv * 6))) : 1;
    var tiles = [];
    for (var i = 0; i < numVar; i++) {
      makeTile(baseSeed + i * 13337);
      var copy = document.createElement('canvas');
      copy.width = tileCV.width;
      copy.height = tileCV.height;
      copy.getContext('2d').drawImage(tileCV, 0, 0);
      tiles.push(copy);
    }

    var tw = tileCV.width;
    var th = tileCV.height;
    mainCanvas.width = tw * rx;
    mainCanvas.height = th * ry;

    var bgColor = document.getElementById('bg').value;
    mainCtx.fillStyle = bgColor;
    mainCtx.fillRect(0, 0, mainCanvas.width, mainCanvas.height);

    var rng = makeRng(baseSeed + 99999);
    for (var ty = 0; ty < ry; ty++) {
      for (var tx = 0; tx < rx; tx++) {
        var vi = 0;
        var r1 = rng();
        var r2 = rng();
        if (tv > 0 && tiles.length > 1 && r1 < tv) {
          vi = Math.floor(r2 * tiles.length);
        }
        mainCtx.drawImage(tiles[vi], tx * tw, ty * th);
        if (border) {
          mainCtx.strokeStyle = 'rgba(124,58,237,0.2)';
          mainCtx.lineWidth = 1;
          mainCtx.strokeRect(tx * tw + 0.5, ty * th + 0.5, tw - 1, th - 1);
        }
      }
    }

    document.getElementById('badge').innerHTML =
      'Tile: <b>' + ts + '×' + ts + '</b> — Repeat: <b>' + rx + '×' + ry +
      '</b> — ' + mainCanvas.width + '×' + mainCanvas.height + 'px';

    applyTransform();
  } catch(e) {
    console.error('Render error:', e);
  }
}

function scheduleRender() {
  if (renderTimer) clearTimeout(renderTimer);
  renderTimer = setTimeout(render, 30);
}

// ── Zoom & Pan ──
function applyTransform() {
  mainCanvas.style.transform = 'translate(' + px + 'px,' + py + 'px) scale(' + zm + ')';
  document.getElementById('zl').textContent = Math.round(zm * 100) + '%';
}

function setZoom(nz, cx, cy) {
  var vr = vp.getBoundingClientRect();
  if (cx === undefined) cx = vr.width / 2;
  if (cy === undefined) cy = vr.height / 2;
  var old = zm;
  zm = Math.max(0.05, Math.min(10, nz));
  px = cx - (cx - px) * (zm / old);
  py = cy - (cy - py) * (zm / old);
  applyTransform();
}

function fitToView() {
  var vw = vp.clientWidth;
  var vh = vp.clientHeight;
  zm = Math.min(vw / mainCanvas.width, vh / mainCanvas.height) * 0.94;
  px = (vw - mainCanvas.width * zm) / 2;
  py = (vh - mainCanvas.height * zm) / 2;
  applyTransform();
}

document.getElementById('zi').onclick = function() { setZoom(zm * 1.35); };
document.getElementById('zo').onclick = function() { setZoom(zm / 1.35); };
document.getElementById('zf').onclick = fitToView;

vp.addEventListener('wheel', function(e) {
  e.preventDefault();
  var vr = vp.getBoundingClientRect();
  setZoom(zm * (e.deltaY > 0 ? 0.88 : 1.12), e.clientX - vr.left, e.clientY - vr.top);
}, { passive: false });

// Mouse pan
vp.addEventListener('mousedown', function(e) {
  if (e.target.closest('.zc') || e.target.closest('.fb')) return;
  panning = true; pmx = e.clientX; pmy = e.clientY; ppx = px; ppy = py;
});
window.addEventListener('mousemove', function(e) {
  if (!panning) return;
  px = ppx + (e.clientX - pmx);
  py = ppy + (e.clientY - pmy);
  applyTransform();
});
window.addEventListener('mouseup', function() { panning = false; });

// Touch pan (on viewport only)
var touchId = null;
vp.addEventListener('touchstart', function(e) {
  if (e.target.closest('.zc') || e.target.closest('.fb')) return;
  if (e.touches.length === 1) {
    var t = e.touches[0];
    touchId = t.identifier;
    pmx = t.clientX; pmy = t.clientY; ppx = px; ppy = py;
  }
}, { passive: true });
vp.addEventListener('touchmove', function(e) {
  if (touchId === null) return;
  for (var i = 0; i < e.touches.length; i++) {
    if (e.touches[i].identifier === touchId) {
      var t = e.touches[i];
      px = ppx + (t.clientX - pmx);
      py = ppy + (t.clientY - pmy);
      applyTransform();
      e.preventDefault();
      break;
    }
  }
}, { passive: false });
vp.addEventListener('touchend', function(e) {
  for (var i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === touchId) { touchId = null; break; }
  }
});

// Pinch to zoom
var lastPinchDist = 0;
vp.addEventListener('touchstart', function(e) {
  if (e.touches.length === 2) {
    var dx = e.touches[0].clientX - e.touches[1].clientX;
    var dy = e.touches[0].clientY - e.touches[1].clientY;
    lastPinchDist = Math.sqrt(dx*dx + dy*dy);
    touchId = null; // cancel pan
  }
}, { passive: true });
vp.addEventListener('touchmove', function(e) {
  if (e.touches.length === 2) {
    e.preventDefault();
    var dx = e.touches[0].clientX - e.touches[1].clientX;
    var dy = e.touches[0].clientY - e.touches[1].clientY;
    var dist = Math.sqrt(dx*dx + dy*dy);
    if (lastPinchDist > 0) {
      var ratio = dist / lastPinchDist;
      var vr = vp.getBoundingClientRect();
      var midX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - vr.left;
      var midY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - vr.top;
      setZoom(zm * ratio, midX, midY);
    }
    lastPinchDist = dist;
  }
}, { passive: false });
vp.addEventListener('touchend', function() { lastPinchDist = 0; });

// ── Mobile panel toggle ──
var sidebar = document.getElementById('sidebar');
document.getElementById('togglePanel').addEventListener('click', function() {
  sidebar.classList.toggle('open');
  this.textContent = sidebar.classList.contains('open') ? '✕ Close' : '☰ Controls';
});
// Close panel when generating on mobile
function closeMobilePanel() {
  if (window.innerWidth <= 768) {
    sidebar.classList.remove('open');
    document.getElementById('togglePanel').textContent = '☰ Controls';
  }
}

// ── UI Setup ──
function setupColors() {
  var row = document.getElementById('colorRow');
  row.innerHTML = '';
  var keys = Object.keys(COLORS);
  for (var i = 0; i < keys.length; i++) {
    (function(k) {
      var el = document.createElement('div');
      el.className = 'csw' + (k === colorKey ? ' active' : '');
      el.style.background = COLORS[k].label;
      el.onclick = function() {
        colorKey = k;
        var all = document.querySelectorAll('.csw');
        for (var j = 0; j < all.length; j++) all[j].classList.remove('active');
        el.classList.add('active');
        scheduleRender();
      };
      row.appendChild(el);
    })(keys[i]);
  }
}

var shapeBtns = document.querySelectorAll('.sbtn');
for (var i = 0; i < shapeBtns.length; i++) {
  (function(btn) {
    btn.onclick = function() {
      shape = btn.getAttribute('data-s');
      for (var j = 0; j < shapeBtns.length; j++) shapeBtns[j].classList.remove('active');
      btn.classList.add('active');
      scheduleRender();
    };
  })(shapeBtns[i]);
}

function bind(id, suf, fmt) {
  var el = document.getElementById(id);
  var vEl = document.getElementById('v_' + id);
  function up() {
    if (fmt) vEl.textContent = fmt(el.value);
    else vEl.textContent = el.value + (suf || '');
  }
  el.addEventListener('input', function() { up(); scheduleRender(); });
  up();
}

bind('tileSize', '', function(v) { return v + '×' + v; });
bind('spacing', '');
bind('repeatX', '');
bind('repeatY', '');
bind('tileVar', '%');
bind('l1n', '');
bind('l1w', '');
bind('l1h', '');
bind('l1s', '%');
bind('l1o', '%');
bind('l2n', '');
bind('l2w', '');
bind('l2h', '');
bind('l2s', '%');
bind('l2o', '%');
bind('l3s', '%');
bind('l3o', '%');
bind('glow', '');
document.getElementById('bg').addEventListener('change', scheduleRender);
document.getElementById('showBorder').addEventListener('change', scheduleRender);

document.getElementById('btnGen').onclick = function() {
  baseSeed = Math.floor(Math.random() * 99999);
  render();
  setTimeout(fitToView, 60);
  closeMobilePanel();
};

// ── Presets ──
var PRESETS = {
  reference: {tileSize:16,spacing:26,repeatX:4,repeatY:4,tileVar:35,l1n:10,l1w:3,l1h:3,l1s:90,l1o:95,l2n:12,l2w:3,l2h:3,l2s:55,l2o:68,l3s:20,l3o:22,glow:8,color:'purple',bg:'#050508'},
  tight:     {tileSize:12,spacing:22,repeatX:5,repeatY:5,tileVar:50,l1n:14,l1w:3,l1h:2,l1s:88,l1o:92,l2n:16,l2w:2,l2h:3,l2s:52,l2o:62,l3s:18,l3o:18,glow:5,color:'purple',bg:'#050508'},
  airy:      {tileSize:20,spacing:30,repeatX:3,repeatY:3,tileVar:25,l1n:7,l1w:3,l1h:3,l1s:92,l1o:95,l2n:8,l2w:2,l2h:2,l2s:58,l2o:72,l3s:22,l3o:26,glow:12,color:'blue',bg:'#08081a'},
  hd:        {tileSize:24,spacing:16,repeatX:4,repeatY:4,tileVar:40,l1n:16,l1w:3,l1h:3,l1s:85,l1o:92,l2n:20,l2w:3,l2h:2,l2s:50,l2o:60,l3s:16,l3o:15,glow:4,color:'cyan',bg:'#050508'},
  warm:      {tileSize:16,spacing:26,repeatX:4,repeatY:4,tileVar:40,l1n:10,l1w:3,l1h:3,l1s:88,l1o:94,l2n:12,l2w:3,l2h:2,l2s:54,l2o:66,l3s:20,l3o:20,glow:9,color:'fire',bg:'#0c0c0c'},
  mono:      {tileSize:16,spacing:28,repeatX:4,repeatY:4,tileVar:30,l1n:8,l1w:3,l1h:3,l1s:86,l1o:90,l2n:10,l2w:2,l2h:3,l2s:52,l2o:58,l3s:18,l3o:18,glow:10,color:'white',bg:'#000000'},
};

function applyPreset(name) {
  var p = PRESETS[name];
  if (!p) return;
  var ids = ['tileSize','spacing','repeatX','repeatY','tileVar','l1n','l1w','l1h','l1s','l1o','l2n','l2w','l2h','l2s','l2o','l3s','l3o','glow'];
  for (var i = 0; i < ids.length; i++) {
    var el = document.getElementById(ids[i]);
    if (el && p[ids[i]] !== undefined) el.value = p[ids[i]];
  }
  document.getElementById('bg').value = p.bg;
  colorKey = p.color;
  setupColors();
  for (var j = 0; j < ids.length; j++) {
    var el2 = document.getElementById(ids[j]);
    if (el2) el2.dispatchEvent(new Event('input'));
  }
  baseSeed = Math.floor(Math.random() * 99999);
  render();
  setTimeout(fitToView, 60);
  closeMobilePanel();
}

var pbtns = document.querySelectorAll('.pbtn');
for (var i = 0; i < pbtns.length; i++) {
  (function(btn) {
    btn.onclick = function() { applyPreset(btn.getAttribute('data-p')); };
  })(pbtns[i]);
}

// ── Download helpers ──
function downloadFile(filename, dataUrl) {
  var a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(function() { document.body.removeChild(a); }, 300);
}

function downloadBlob(filename, blob) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(function() { document.body.removeChild(a); URL.revokeObjectURL(url); }, 300);
}

// ── SVG generation ──
function buildSvgDots(cols, rows, sp, layer1, layer2) {
  var col = COLORS[colorKey];
  var maxR = sp * 0.45;
  var l1sp = val('l1s')/100, l1op = val('l1o')/100;
  var l2sp = val('l2s')/100, l2op = val('l2o')/100;
  var l3sp = val('l3s')/100, l3op = val('l3o')/100;
  var glowVal = val('glow');
  var parts = [];

  for (var y = 0; y < rows; y++) {
    for (var x = 0; x < cols; x++) {
      var cx = x * sp + sp / 2;
      var cy = y * sp + sp / 2;
      var v1 = layer1[y][x], v2 = layer2[y][x];
      var r, fill, opacity, flt;

      if (v1 > 0) {
        r = maxR * l1sp * (0.88 + v1 * 0.12);
        fill = 'rgb('+col.hi.join(',')+')';
        opacity = l1op * (0.75 + v1 * 0.25);
        flt = glowVal > 0 ? ' filter="url(#g1)"' : '';
      } else if (v2 > 0) {
        r = maxR * l2sp * (0.82 + v2 * 0.18);
        fill = 'rgb('+col.mid.join(',')+')';
        opacity = l2op * (0.58 + v2 * 0.42);
        flt = glowVal > 0 ? ' filter="url(#g2)"' : '';
      } else {
        r = maxR * l3sp;
        fill = 'rgb('+col.dim.join(',')+')';
        opacity = l3op;
        flt = '';
      }
      if (r < 0.5) continue;
      var op = opacity < 0.99 ? ' opacity="'+opacity.toFixed(2)+'"' : '';

      if (shape === 'circle') {
        parts.push('<circle cx="'+cx+'" cy="'+cy+'" r="'+r.toFixed(1)+'" fill="'+fill+'"'+op+flt+'/>');
      } else if (shape === 'square') {
        parts.push('<rect x="'+(cx-r).toFixed(1)+'" y="'+(cy-r).toFixed(1)+'" width="'+(r*2).toFixed(1)+'" height="'+(r*2).toFixed(1)+'" fill="'+fill+'"'+op+flt+'/>');
      } else if (shape === 'diamond') {
        parts.push('<polygon points="'+cx+','+(cy-r).toFixed(1)+' '+(cx+r).toFixed(1)+','+cy+' '+cx+','+(cy+r).toFixed(1)+' '+(cx-r).toFixed(1)+','+cy+'" fill="'+fill+'"'+op+flt+'/>');
      }
    }
  }
  return parts;
}

function svgHeader(w, h) {
  var glowVal = val('glow');
  var bgColor = document.getElementById('bg').value;
  var parts = [];
  parts.push('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">');
  parts.push('<rect width="'+w+'" height="'+h+'" fill="'+bgColor+'"/>');
  if (glowVal > 0) {
    parts.push('<defs>');
    parts.push('<filter id="g1" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="'+(glowVal*0.6)+'" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>');
    parts.push('<filter id="g2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="'+(glowVal*0.3)+'" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>');
    parts.push('</defs>');
  }
  return parts;
}

function exportTileSvg() {
  var ts = val('tileSize'), sp = val('spacing');
  var l1 = genLayer(ts,ts,val('l1n'),val('l1w'),val('l1h'),makeRng(baseSeed));
  var l2 = genLayer(ts,ts,val('l2n'),val('l2w'),val('l2h'),makeRng(baseSeed+7777));
  var parts = svgHeader(ts*sp, ts*sp);
  parts = parts.concat(buildSvgDots(ts, ts, sp, l1, l2));
  parts.push('</svg>');
  downloadBlob('dot-tile-'+Date.now()+'.svg', new Blob([parts.join('\n')],{type:'image/svg+xml'}));
}

function exportFullSvg() {
  var ts = val('tileSize'), sp = val('spacing');
  var rx = val('repeatX'), ry = val('repeatY');
  var tv = val('tileVar')/100;
  var tw = ts*sp, th = ts*sp;

  var numVar = tv > 0 ? Math.max(2,Math.min(6,Math.ceil(tv*6))) : 1;
  var varData = [];
  for (var i = 0; i < numVar; i++) {
    var sd = baseSeed + i * 13337;
    varData.push({
      l1: genLayer(ts,ts,val('l1n'),val('l1w'),val('l1h'),makeRng(sd)),
      l2: genLayer(ts,ts,val('l2n'),val('l2w'),val('l2h'),makeRng(sd+7777))
    });
  }

  var parts = svgHeader(tw*rx, th*ry);
  var tRng = makeRng(baseSeed + 99999);
  for (var ty = 0; ty < ry; ty++) {
    for (var tx = 0; tx < rx; tx++) {
      var vi = 0;
      var ra = tRng(), rb = tRng();
      if (tv > 0 && varData.length > 1 && ra < tv) vi = Math.floor(rb * varData.length);
      var vd = varData[vi];

      // Offset dots
      var col = COLORS[colorKey];
      var maxR = sp * 0.45;
      var l1sp = val('l1s')/100, l1op = val('l1o')/100;
      var l2sp2 = val('l2s')/100, l2op = val('l2o')/100;
      var l3sp3 = val('l3s')/100, l3op = val('l3o')/100;
      var glowVal = val('glow');
      var offX = tx*tw, offY = ty*th;

      for (var y = 0; y < ts; y++) {
        for (var x = 0; x < ts; x++) {
          var cx = offX + x*sp + sp/2;
          var cy = offY + y*sp + sp/2;
          var v1 = vd.l1[y][x], v2 = vd.l2[y][x];
          var r, fill, opacity, flt;
          if (v1>0){r=maxR*l1sp*(0.88+v1*0.12);fill='rgb('+col.hi.join(',')+')';opacity=l1op*(0.75+v1*0.25);flt=glowVal>0?' filter="url(#g1)"':'';}
          else if(v2>0){r=maxR*l2sp2*(0.82+v2*0.18);fill='rgb('+col.mid.join(',')+')';opacity=l2op*(0.58+v2*0.42);flt=glowVal>0?' filter="url(#g2)"':'';}
          else{r=maxR*l3sp3;fill='rgb('+col.dim.join(',')+')';opacity=l3op;flt='';}
          if(r<0.5) continue;
          var op = opacity<0.99?' opacity="'+opacity.toFixed(2)+'"':'';
          if(shape==='circle') parts.push('<circle cx="'+cx+'" cy="'+cy+'" r="'+r.toFixed(1)+'" fill="'+fill+'"'+op+flt+'/>');
          else if(shape==='square') parts.push('<rect x="'+(cx-r).toFixed(1)+'" y="'+(cy-r).toFixed(1)+'" width="'+(r*2).toFixed(1)+'" height="'+(r*2).toFixed(1)+'" fill="'+fill+'"'+op+flt+'/>');
          else if(shape==='diamond') parts.push('<polygon points="'+cx+','+(cy-r).toFixed(1)+' '+(cx+r).toFixed(1)+','+cy+' '+cx+','+(cy+r).toFixed(1)+' '+(cx-r).toFixed(1)+','+cy+'" fill="'+fill+'"'+op+flt+'/>');
        }
      }
    }
  }
  parts.push('</svg>');
  downloadBlob('dot-full-'+Date.now()+'.svg', new Blob([parts.join('\n')],{type:'image/svg+xml'}));
}

// ── PNG Export ──
function exportTilePng(scale) {
  makeTile(baseSeed);
  var exp = document.createElement('canvas');
  exp.width = tileCV.width * scale;
  exp.height = tileCV.height * scale;
  var ec = exp.getContext('2d');
  ec.scale(scale, scale);
  ec.drawImage(tileCV, 0, 0);
  downloadFile('dot-tile-'+Date.now()+'.png', exp.toDataURL('image/png'));
}

function exportFullPng() {
  downloadFile('dot-full-'+Date.now()+'.png', mainCanvas.toDataURL('image/png'));
}

document.getElementById('expTilePng').onclick = function() { exportTilePng(1); };
document.getElementById('expTile4').onclick = function() { exportTilePng(4); };
document.getElementById('expFullPng').onclick = function() { exportFullPng(); };
document.getElementById('expTileSvg').onclick = function() { exportTileSvg(); };
document.getElementById('expFullSvg').onclick = function() { exportFullSvg(); };

// ── Resize handler ──
window.addEventListener('resize', function() {
  setTimeout(fitToView, 100);
});

// ── Init ──
setupColors();
render();
setTimeout(fitToView, 150);
