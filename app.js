/* Potion Lab — drag three ingredients into the flask and a named potion comes out.
   The colour maths is the same pigment model as Color Lab: mixing happens in RYB
   space so blue + yellow really makes green, with white and black tracked
   separately as tint and shade. */
(function () {
'use strict';

/* Bump on every deploy, and bump VERSION in sw.js to match so the old cache is
   dropped. This string is rendered bottom-right: if it has not changed on the
   device, the device is still running the old build. */
var VERSION = 'v1.0.3';

var SLOTS = 3;   // she asked for three ingredients, so three it is

/* ---------------------------------------------------------------- mixing */

// RYB cube corners -> display RGB. Trilinear blend between them (Gossett & Chen),
// with the corners hand-tuned so results land where a child's eye expects them.
var CORNERS = [
  [0,0,0, 1.00,1.00,1.00],  // nothing        -> white
  [1,0,0, 0.91,0.09,0.18],  // red
  [0,1,0, 1.00,0.90,0.05],  // yellow
  [0,0,1, 0.10,0.31,0.86],  // blue
  [1,1,0, 0.98,0.48,0.03],  // red + yellow   -> orange
  [1,0,1, 0.46,0.13,0.55],  // red + blue     -> purple
  [0,1,1, 0.00,0.63,0.25],  // yellow + blue  -> green
  [1,1,1, 0.36,0.23,0.11]   // all three      -> brown
];
var SHADE = [0.07, 0.06, 0.07]; // what "black" pulls toward

function rybToRgb(r, y, b) {
  var out = [0, 0, 0];
  for (var i = 0; i < CORNERS.length; i++) {
    var c = CORNERS[i];
    var w = (c[0] ? r : 1 - r) * (c[1] ? y : 1 - y) * (c[2] ? b : 1 - b);
    out[0] += w * c[3]; out[1] += w * c[4]; out[2] += w * c[5];
  }
  return out;
}
function lerp(a, b, t) { return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t]; }

/* Mix any number of ingredients. Each is {c:[r,y,b], w:whiteAmount, k:blackAmount}.
   The chroma vectors are averaged, then re-scaled back up so the hue stays as strong
   as what went in — otherwise every mix would drift pale toward white. */
function mixAll(items) {
  var n = items.length, c = [0, 0, 0], w = 0, k = 0, chromaticSum = 0, chromatic = 0;
  for (var i = 0; i < n; i++) {
    var p = items[i];
    c[0] += p.c[0]; c[1] += p.c[1]; c[2] += p.c[2];
    w += p.w || 0; k += p.k || 0;
    var m = Math.max(p.c[0], p.c[1], p.c[2]);
    if (m > 1e-6) { chromaticSum += m; chromatic++; }
  }
  c = [c[0]/n, c[1]/n, c[2]/n]; w /= n; k /= n;

  var peak = Math.max(c[0], c[1], c[2]);
  if (chromatic > 0 && peak > 1e-6) {
    var s = (chromaticSum / chromatic) / peak;
    c = [c[0]*s, c[1]*s, c[2]*s];
  }
  var rgb = peak > 1e-6 ? rybToRgb(c[0], c[1], c[2]) : [1, 1, 1];
  return lerp(lerp(rgb, [1, 1, 1], w), SHADE, k);
}

function toHex(rgb) {
  return '#' + rgb.map(function (v) {
    var n = Math.round(Math.max(0, Math.min(1, v)) * 255);
    return (n < 16 ? '0' : '') + n.toString(16);
  }).join('');
}
function hexToRgb(h) {
  h = h.replace('#', '');
  return [parseInt(h.slice(0,2),16)/255, parseInt(h.slice(2,4),16)/255, parseInt(h.slice(4,6),16)/255];
}

/* ----------------------------------------------------- the ingredients */
/* Plain colours in magical glassware. The jar shape is decoration; the colour is
   the whole lesson, so nothing here is named anything but what it looks like. */

var INGREDIENTS = [
  { id:'red',       name:'red',        shape:'vial',  c:[1,0,0] },
  { id:'orange',    name:'orange',     shape:'flask', c:[1,1,0] },
  { id:'yellow',    name:'yellow',     shape:'pot',   c:[0,1,0] },
  { id:'green',     name:'green',      shape:'vial',  c:[0,1,1] },
  { id:'blue',      name:'blue',       shape:'flask', c:[0,0,1] },
  { id:'purple',    name:'purple',     shape:'pot',   c:[1,0,1] },

  { id:'pink',      name:'pink',       shape:'vial',  c:[1,0,0],       w:0.60 },
  { id:'peach',     name:'peach',      shape:'flask', c:[1,0.55,0],    w:0.50 },
  { id:'gold',      name:'gold',       shape:'pot',   c:[0.40,1,0] },
  { id:'lime',      name:'lime',       shape:'vial',  c:[0,1,0.30] },
  { id:'skyblue',   name:'sky blue',   shape:'flask', c:[0,0.15,1],    w:0.55 },
  { id:'lavender',  name:'lavender',   shape:'pot',   c:[1,0,1],       w:0.65 },

  { id:'magenta',   name:'magenta',    shape:'vial',  c:[1,0,0.25] },
  { id:'teal',      name:'teal',       shape:'flask', c:[0,0.50,1] },
  { id:'mint',      name:'mint',       shape:'pot',   c:[0,1,1],       w:0.60 },
  { id:'brown',     name:'brown',      shape:'vial',  c:[1,0.80,0.50], k:0.15 },
  { id:'darkgreen', name:'dark green', shape:'flask', c:[0,1,1],       k:0.45 },
  { id:'navy',      name:'navy',       shape:'pot',   c:[0,0,1],       k:0.50 },

  { id:'darkred',   name:'dark red',   shape:'vial',  c:[1,0,0],       k:0.45 },
  { id:'tan',       name:'tan',        shape:'flask', c:[1,0.80,0.50], w:0.50 },
  { id:'white',     name:'white',      shape:'pot',   c:[0,0,0],       w:1.00 },
  { id:'silver',    name:'silver',     shape:'vial',  c:[0,0,0],       w:0.80, k:0.12 },
  { id:'gray',      name:'gray',       shape:'flask', c:[0,0,0],       w:0.50, k:0.45 },
  { id:'black',     name:'black',      shape:'pot',   c:[0,0,0],       k:1.00 }
];
var BY_ID = {};
INGREDIENTS.forEach(function (p) { p.hex = toHex(mixAll([p])); BY_ID[p.id] = p; });

/* ---------------------------------------------------- the potion names */
/* [colour name, swatch, creature, emoji]. The creature is fixed to the colour, so
   the same three ingredients always brew the same potion and she can go looking for
   one she remembers. The colour word stays first because that is the part she is
   actually learning. */

var NAMES = [
  ['red','#e0202a','dragon','🐉'],['crimson','#a5102a','phoenix','🔥'],
  ['cherry red','#c4121f','ladybug','🐞'],['dark red','#7d1418','wolf','🐺'],
  ['maroon','#5e1a1e','bat','🦇'],['burgundy','#6e1b33','stag beetle','🪲'],
  ['pink','#f4a0b0','piglet','🐷'],['pale purple','#e3d4ec','moon moth','🦋'],
  ['light pink','#f9cdd8','bunny','🐰'],['rose','#d94f6e','flamingo','🦩'],
  ['dusty rose','#c08490','dormouse','🐭'],['antique rose','#c56c8e','swan','🦢'],
  ['blush','#efc0b6','kitten','🐱'],['melon','#eda98c','shrimp','🦐'],
  ['vermilion','#e0451f','salamander','🦎'],['scarlet','#c81912','cardinal','🐦'],
  ['brick red','#a5452f','crab','🦀'],['coral','#f4796a','clownfish','🐠'],
  ['salmon','#f0857a','otter','🦦'],['terracotta','#c76a4a','gecko','🦎'],
  ['rust','#9c4a1a','beetle','🪲'],
  ['orange','#f57c11','tiger','🐯'],['tangerine','#f6883a','fox','🦊'],
  ['dark orange','#c25a08','ember sprite','✨'],['light orange','#fbb268','chick','🐤'],
  ['peach','#f9b48e','puppy','🐶'],['apricot','#f5b35e','duckling','🐥'],
  ['pumpkin','#e2701a','goblin','👺'],['amber','#e8962a','honeybee','🐝'],
  ['marigold','#eaa221','butterfly','🦋'],['gold','#e8b31f','griffin','🦅'],
  ['butterscotch','#d99a4e','hamster','🐹'],['caramel','#b0752f','pony','🐴'],
  ['bronze','#94662a','tortoise','🐢'],
  ['yellow','#ffe61a','canary','🐤'],['sunflower','#ffd400','bumblebee','🐝'],
  ['lemon','#f2ec52','parakeet','🦜'],['light yellow','#fbef9a','firefly','✨'],
  ['cream','#f7f0d8','lamb','🐑'],['mustard','#c8a01c','cricket','🦗'],
  ['khaki','#b8a563','tiger moth','🦋'],['olive','#7d7a1e','lizard','🦎'],
  ['chartreuse','#b5d61c','grasshopper','🦗'],['lime','#a8d41c','caterpillar','🐛'],
  ['pear green','#c4d44e','snail','🐌'],['moss green','#7a8a3c','troll','🧌'],
  ['olive green','#5c6b24','turtle','🐢'],
  ['green','#12a148','frog','🐸'],['grass green','#4caf28','serpent','🐍'],
  ['apple green','#6faa25','worm','🪱'],['light green','#7ed194','tree frog','🐸'],
  ['mint','#9adfb8','luna moth','🦋'],['pale green','#cfeddd','wisp','💨'],
  ['sage','#a3b58c','chameleon','🦎'],['fern green','#4e8c4a','newt','🦎'],
  ['dark green','#136b30','crocodile','🐊'],['forest green','#1c4f26','elf','🧝'],
  ['teal','#127d8e','dolphin','🐬'],['turquoise','#31c0c4','parrot','🦜'],
  ['aqua','#6fd8d4','jellyfish','🪼'],['seafoam','#a8d8c8','mermaid','🧜'],
  ['sea green','#1d9e7a','sea turtle','🐢'],['emerald','#12a67a','iguana','🦎'],
  ['jade','#4aa583','toad','🐸'],['pine green','#14574e','stag','🦌'],
  ['blue','#1a4fdb','whale','🐋'],['royal blue','#2247b8','peacock','🦚'],
  ['cobalt','#3a62c8','bluebird','🐦'],['cerulean','#2a7fc4','heron','🐦'],
  ['sky blue','#63b8e8','swallow','🐦'],['powder blue','#cfe0f2','snowy owl','🦉'],
  ['light blue','#8ca9ee','minnow','🐟'],['cornflower','#6f92e0','songbird','🐦'],
  ['denim','#4a6fa0','mule','🐴'],['steel blue','#5a7fa5','crane','🐦'],
  ['dark blue','#152f77','kraken','🦑'],['navy','#10204f','octopus','🐙'],
  ['indigo','#3a2a8c','wizard','🧙'],['violet','#6b34c4','unicorn','🦄'],
  ['periwinkle','#9aa8e8','pixie','🧚'],['slate blue','#4a5c7d','gargoyle','🗿'],
  ['midnight blue','#141c3a','raven','🐦'],
  ['purple','#7a2a91','witch','🧙'],['amethyst','#9a6bc4','moth','🦋'],
  ['light purple','#b98ac6','fairy','🧚'],['lilac','#c3a3d8','hummingbird','🐦'],
  ['lavender','#cdb4de','sprite','✨'],['mauve','#a58399','shrew','🐭'],
  ['grape','#4e1f6b','fruit bat','🦇'],['eggplant','#4a2352','night beetle','🪲'],
  ['magenta','#c2185b','firebird','🔥'],['fuchsia','#d6449b','poodle','🐩'],
  ['hot pink','#f0428c','sea slug','🐌'],['orchid','#bd62c4','mantis','🦗'],
  ['raspberry','#b0295c','finch','🐦'],['plum','#6e2a55','plum moth','🦋'],
  ['wine','#5e1f36','imp','👹'],
  ['brown','#8a5228','bear','🐻'],['light brown','#b5804f','squirrel','🐿️'],
  ['dark brown','#4f2f18','badger','🦡'],['chocolate','#5e3a20','hedgehog','🦔'],
  ['sienna','#8a4a2a','hound','🐕'],['copper','#b06a35','beaver','🦫'],
  ['ochre','#b08030','camel','🐫'],['clay','#a56a52','golem','🗿'],
  ['tan','#cda877','fawn','🦌'],['sand','#ddc9a0','sand cat','🐈'],
  ['beige','#e0d0ad','mole','🐹'],['taupe','#8a7a68','hare','🐇'],
  ['mud brown','#6b4a2a','warthog','🐗'],['olive brown','#6b5c2a','grub','🐛'],
  ['white','#fdfdfd','ghost','👻'],['ivory','#f5f2e8','dove','🕊️'],
  ['silver','#d6d5d6','pegasus','🦄'],['light gray','#c8c7c8','pigeon','🐦'],
  ['pewter','#8e9092','rhino','🦏'],['gray','#949394','elephant','🐘'],
  ['slate','#6e7278','seal','🦭'],['dark gray','#5c5b5c','rat','🐀'],
  ['charcoal','#3a393a','panther','🐈'],['black','#151515','crow','🐦']
];

// Words a five-year-old already owns get pulled toward; the fancy ones only win
// when they are clearly, unmistakably right. The list above walks the 12-hue RYB
// wheel (red, vermilion, orange, amber, yellow, chartreuse, green, teal, blue,
// indigo, purple, magenta) with a tint, a shade and a muted tone for each, so
// there is always a distinct word waiting between any two ingredients.
var CORE = 'red blue yellow green orange purple pink brown gray white black'.split(' ');
var FAMILIAR = ('light blue,dark blue,light green,dark green,light pink,dark red,light purple,navy,teal,' +
  'turquoise,lime,gold,tan,silver,peach,mint,lavender,light gray,dark gray,dark brown,light brown,' +
  'cream,magenta,sky blue,light yellow,light orange,dark orange').split(',');
var ACHRO_SET = { white:1, black:1, 'gray':1, 'light gray':1, 'dark gray':1, silver:1, charcoal:1, slate:1 };

function rgbToLab(rgb) {
  function inv(u) { return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); }
  var r = inv(rgb[0]), g = inv(rgb[1]), b = inv(rgb[2]);
  var X = (0.4124*r + 0.3576*g + 0.1805*b) / 0.95047;
  var Y = (0.2126*r + 0.7152*g + 0.0722*b);
  var Z = (0.0193*r + 0.1192*g + 0.9505*b) / 1.08883;
  function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
  var fx = f(X), fy = f(Y), fz = f(Z);
  return [116*fy - 16, 500*(fx - fy), 200*(fy - fz)];
}
var NAMED = NAMES.map(function (n) {
  var bonus = CORE.indexOf(n[0]) >= 0 ? 4 : (FAMILIAR.indexOf(n[0]) >= 0 ? 2 : 0);
  return { color: n[0], hex: n[1], creature: n[2], emoji: n[3],
           lab: rgbToLab(hexToRgb(n[1])), bonus: bonus };
});
function deltaE(a, b) {
  return Math.sqrt((a[0]-b[0])*(a[0]-b[0]) + (a[1]-b[1])*(a[1]-b[1]) + (a[2]-b[2])*(a[2]-b[2]));
}
/* `banned` is the set of ingredient names that went into the mix. Mixing different
   colours has to produce a third name, otherwise red + orange comes back "red" and
   she learns nothing from it, so those names are taken out of the running. */
function nameOf(rgb, banned) {
  var lab = rgbToLab(rgb), chroma = Math.sqrt(lab[1]*lab[1] + lab[2]*lab[2]);
  var best = null, bestScore = Infinity, fallback = NAMED[0], fallbackScore = Infinity;
  for (var i = 0; i < NAMED.length; i++) {
    var n = NAMED[i];
    var bonus = (ACHRO_SET[n.color] && chroma > 10) ? 0 : n.bonus;
    var score = deltaE(lab, n.lab) - bonus;
    if (score < fallbackScore) { fallbackScore = score; fallback = n; }
    if (banned && banned[n.color]) continue;
    if (score < bestScore) { bestScore = score; best = n; }
  }
  return best || fallback;
}

/* The shelf stores nothing but ingredient ids and re-derives everything through
   here, so renaming a potion updates the ones she already brewed instead of
   stranding them under their old names. */
function potionFrom(ids) {
  var rgb = mixAll(ids.map(function (id) { return BY_ID[id]; }));
  var distinct = ids.filter(function (v, i) { return ids.indexOf(v) === i; });
  var banned = null;
  if (distinct.length > 1) {
    banned = {};
    distinct.forEach(function (id) { banned[BY_ID[id].name] = true; });
  }
  var n = nameOf(rgb, banned);
  return { hex: toHex(rgb), color: n.color, creature: n.creature, emoji: n.emoji,
           name: n.color + ' ' + n.creature, ids: ids.slice() };
}

/* -------------------------------------------------------------- storage */

var K_SHELF = 'potionlab.shelf.v1', K_SOUND = 'potionlab.sound.v1';
function load(key, fallback) {
  try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch (e) { return fallback; }
}
function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }

var shelf = load(K_SHELF, {});
var soundOn = load(K_SOUND, true);

/* ---------------------------------------------------------------- voice */
/* Pre-recorded clips, not live synthesis. iOS Safari hides its good voices from
   speechSynthesis, so the whole vocabulary is baked into voice/ by
   tools/generate-voice.py. speechSynthesis stays only as a fallback. */

var CLIP_GAP = 0.12;                 // seconds of air between stitched clips
var audioCtx = null, gainNode = null;
var buffers = {}, sources = [], playToken = 0;

function slugOf(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
function ingClip(id) { return 'ingredients/' + id + '.m4a'; }
function uiClip(key) { return 'ui/' + key + '.m4a'; }
function potionClip(name) {
  return 'potions/' + slugOf(name) + '-' + (Math.random() < 0.5 ? 0 : 1) + '.m4a';
}

function initAudio() {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    audioCtx = new AC();
    gainNode = audioCtx.createGain();
    gainNode.connect(audioCtx.destination);
  } catch (e) { audioCtx = null; }
}

/* After the iPad sleeps (or Siri, a call, an app switch) iOS leaves the context
   'interrupted' or 'suspended', and resume() often never comes back: the app stays
   silent until it is relaunched (Pixel Lab bug report, 2026-10-30). A fresh context
   made inside a real tap always starts, so a context that is not running is
   replaced, not resumed. Decoded clips are kept (an AudioBuffer plays on any
   context). Call this inside a real tap. */
function resumeAudio() {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!audioCtx || !AC || audioCtx.state === 'running') return;
  var old = audioCtx, next;
  try { next = new AC(); } catch (e) { return; }
  stopSources();
  audioCtx = next;
  gainNode = audioCtx.createGain();
  gainNode.connect(audioCtx.destination);
  try { old.close(); } catch (e) {}
  // a silent blip inside the tap is what actually unlocks iOS audio
  var blip = audioCtx.createBufferSource();
  blip.buffer = audioCtx.createBuffer(1, 1, 22050);
  blip.connect(audioCtx.destination);
  blip.start(0);
}

/* Outside a tap (the app coming back to the front): ask nicely, nothing more. */
function nudgeAudio() {
  if (!audioCtx || audioCtx.state === 'running') return;
  var p = audioCtx.resume();
  if (p && p.catch) p.catch(function () {});
}

function loadClip(rel) {
  if (Object.prototype.hasOwnProperty.call(buffers, rel)) return Promise.resolve(buffers[rel]);
  var ctx = audioCtx;
  return fetch('voice/' + rel).then(function (r) {
    if (!r.ok) throw new Error('missing');
    return r.arrayBuffer();
  }).then(function (raw) {
    return new Promise(function (resolve, reject) {
      ctx.decodeAudioData(raw, resolve, reject);   // callback form for older Safari
    });
  }).then(function (buf) {
    buffers[rel] = buf; return buf;
  }).catch(function () {
    if (ctx !== audioCtx) return loadClip(rel);   // replaced mid-decode: not a missing clip
    buffers[rel] = null; return null;
  });
}

function stopSources() {
  sources.forEach(function (s) { try { s.stop(); } catch (e) {} });
  sources = [];
}

function speakFallback(text) {
  if (!text || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = 0.85; u.pitch = 1.15;
    speechSynthesis.speak(u);
  } catch (e) {}
}

/* Play a run of clips back to back. `text` is both the screen-reader line and
   the fallback if the clips cannot be loaded. */
function say(clips, text) {
  var live = document.getElementById('live');
  if (live && text) live.textContent = text;
  if (!soundOn) return;
  if (!audioCtx) { speakFallback(text); return; }
  nudgeAudio();

  var token = ++playToken;
  stopSources();
  Promise.all(clips.map(loadClip)).then(function (bufs) {
    if (token !== playToken) return;                 // a newer line took over
    if (!bufs.some(Boolean)) { speakFallback(text); return; }
    var t = audioCtx.currentTime + 0.04;
    bufs.forEach(function (buf) {
      if (!buf) return;
      var src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(gainNode);
      src.start(t);
      sources.push(src);
      t += buf.duration + CLIP_GAP;
    });
  });
}

/* Warm the cache in the background: the words she can tap first, then the rest. */
function preloadVoice() {
  if (!audioCtx) return;
  var urgent = INGREDIENTS.map(function (p) { return ingClip(p.id); })
    .concat(['welcome', 'again', 'sound-on', 'shelf', 'empty-shelf'].map(uiClip));
  var rest = [];
  NAMES.forEach(function (n) {
    var s = slugOf(n[0] + ' ' + n[2]);
    rest.push('potions/' + s + '-0.m4a', 'potions/' + s + '-1.m4a');
  });
  var queue = urgent.concat(rest), i = 0;
  (function next() {
    if (i >= queue.length) return;
    var batch = queue.slice(i, i + 6); i += 6;
    Promise.all(batch.map(loadClip)).then(function () { setTimeout(next, 30); });
  })();
}

/* ---------------------------------------------------------------- state */

var slots = [null, null, null];   // ingredient ids
var potion = null;                // set once all three are in
var busy = false;                 // a pour or a brew is mid-flight

var $ = function (id) { return document.getElementById(id); };
var els = {};

function filled() { return slots.filter(Boolean); }
function nextSlot() { for (var i = 0; i < SLOTS; i++) { if (!slots[i]) return i; } return -1; }

/* The liquid colour partway through a recipe: whatever is in the flask so far. */
function liquidHex() {
  var ids = filled();
  if (!ids.length) return null;
  return toHex(mixAll(ids.map(function (id) { return BY_ID[id]; })));
}

/* -------------------------------------------------------------- render */

function render() {
  var ids = filled();

  slots.forEach(function (id, i) {
    var el = els.notches[i];
    el.classList.toggle('filled', !!id);
    el.style.setProperty('--c', id ? BY_ID[id].hex : 'transparent');
    el.setAttribute('aria-label', id
      ? BY_ID[id].name + ', tap to take it back out'
      : 'Empty spot ' + (i + 1));
  });

  var hex = liquidHex();
  els.flask.style.setProperty('--liquid', hex || 'transparent');
  els.fill.setAttribute('y', String(FILL_TOP[ids.length]));
  els.fill.setAttribute('height', String(262 - FILL_TOP[ids.length]));
  els.wave.setAttribute('transform', 'translate(0,' + FILL_TOP[ids.length] + ')');
  els.wave.style.opacity = ids.length ? '1' : '0';
  els.flask.classList.toggle('wet', ids.length > 0);

  els.flask.classList.toggle('brewed', !!potion);
  els.stage.classList.toggle('has-potion', !!potion);

  if (potion) {
    els.label.className = 'label show';
    els.labelEmoji.textContent = potion.emoji;
    els.labelName.textContent = potion.name;
    els.hint.textContent = '';
  } else {
    els.label.className = 'label';
    els.labelEmoji.textContent = '';
    els.labelName.textContent = '';
    els.hint.textContent = ids.length === 0 ? 'Drag three things into the flask'
      : ids.length === 1 ? 'Two more!'
      : 'One more!';
  }

  els.again.hidden = !potion;
  els.shelfCount.textContent = String(Object.keys(shelf).length);
}

// Where the liquid surface sits for 0, 1, 2 and 3 ingredients, in SVG units.
var FILL_TOP = [262, 200, 160, 118];

function buildShelfRow() {
  var frag = document.createDocumentFragment();
  INGREDIENTS.forEach(function (p) {
    var btn = document.createElement('button');
    btn.className = 'jar ' + p.shape;
    btn.dataset.id = p.id;
    btn.type = 'button';
    btn.style.setProperty('--c', p.hex);
    btn.setAttribute('aria-label', p.name);
    btn.innerHTML = '<span class="cork" aria-hidden="true"></span>' +
                    '<span class="glass" aria-hidden="true"><i class="fluid"></i><i class="shine"></i></span>';
    frag.appendChild(btn);
  });
  els.rack.appendChild(frag);
}

function sparkle(n) {
  if (reduced()) return;
  var pool = ['✨', '⭐', '💫', '🌟', '🫧'];
  for (var i = 0; i < (n || 9); i++) {
    var s = document.createElement('i');
    var a = (Math.PI * 2 * i) / (n || 9) + Math.random() * 0.6;
    var d = 90 + Math.random() * 90;
    s.textContent = pool[i % pool.length];
    s.style.setProperty('--dx', Math.cos(a) * d + 'px');
    s.style.setProperty('--dy', Math.sin(a) * d - 20 + 'px');
    els.sparkles.appendChild(s);
    setTimeout(function (node) { return function () { node.remove(); }; }(s), 1100);
  }
}

function reduced() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* An ingredient arcs from wherever it was grabbed into the mouth of the flask. */
function flyDrop(fromRect, hex) {
  if (reduced()) return;
  var b = els.mouth.getBoundingClientRect();
  var drop = document.createElement('div');
  drop.className = 'fly';
  drop.style.setProperty('--c', hex);
  drop.style.width = fromRect.width + 'px';
  drop.style.height = fromRect.height + 'px';
  drop.style.left = fromRect.left + 'px';
  drop.style.top = fromRect.top + 'px';
  els.fly.appendChild(drop);
  var dx = (b.left + b.width / 2) - (fromRect.left + fromRect.width / 2);
  var dy = (b.top + b.height / 2) - (fromRect.top + fromRect.height / 2);
  var anim = drop.animate(
    [{ transform: 'translate(0,0) scale(1)', opacity: 1 },
     { transform: 'translate(' + dx * 0.55 + 'px,' + (dy * 0.55 - 50) + 'px) scale(.8)', opacity: 1, offset: 0.55 },
     { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.25)', opacity: 0 }],
    { duration: 380, easing: 'cubic-bezier(.4,.1,.3,1)' });
  anim.onfinish = function () { drop.remove(); };
}

/* --------------------------------------------------------------- actions */

function addIngredient(id, fromRect) {
  if (busy) return;
  if (potion) startOver(true);          // a new drop means she is building the next one

  var i = nextSlot();
  if (i === -1) return;
  slots[i] = id;
  busy = true;

  if (fromRect) flyDrop(fromRect, BY_ID[id].hex);
  var isLast = filled().length >= SLOTS;
  if (!isLast) say([ingClip(id)], BY_ID[id].name);

  setTimeout(function () {
    render();
    pulse(els.notches[i], 'pop');
    pulse(els.flask, 'pour');
    busy = false;
    if (isLast) brew(id);
  }, fromRect && !reduced() ? 360 : 0);
}

function brew(lastId) {
  potion = potionFrom(filled());
  var key = potion.ids.slice().sort().join('+');
  var fresh = !shelf[key];
  if (fresh) { shelf[key] = { ids: potion.ids.slice() }; save(K_SHELF, shelf); }

  busy = true;
  pulse(els.flask, 'bubbling');
  setTimeout(function () {
    render();
    sparkle(fresh ? 12 : 8);
    pulse(els.label, 'bounce');
    if (fresh) pulse(els.shelfBtn, 'ding');
    // Read the last ingredient back, then the answer: "Blue. You made the jade toad!"
    say([ingClip(lastId), potionClip(potion.name)],
        BY_ID[lastId].name + '. You made the ' + potion.name + '!');
    busy = false;
  }, reduced() ? 0 : 620);
}

function startOver(silent) {
  slots = [null, null, null];
  potion = null;
  busy = false;
  render();
  if (!silent) say([uiClip('again')], "Let's make another one!");
}

function takeBack(i) {
  if (busy) return;
  if (potion) { startOver(true); return; }
  if (!slots[i]) return;
  slots.splice(i, 1);
  slots.push(null);            // close the gap so the next drop lands in order
  render();
}

function pulse(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/* ---------------------------------------------------------------- shelf */

function openShelf() {
  var keys = Object.keys(shelf);
  els.sheetTitle.textContent = keys.length
    ? keys.length + (keys.length === 1 ? ' potion' : ' potions')
    : 'Your shelf is empty';
  els.sheetBody.innerHTML = '';

  if (!keys.length) {
    var p = document.createElement('p');
    p.className = 'empty-note';
    p.textContent = 'Drag three things into the flask and your first potion lands here.';
    els.sheetBody.appendChild(p);
    say([uiClip('empty-shelf')], 'Your shelf is empty!');
  } else {
    var grid = document.createElement('div');
    grid.className = 'shelf-grid';
    keys.map(function (k) { return potionFrom(shelf[k].ids); })
      .sort(function (a, b) { return a.name < b.name ? -1 : 1; })
      .forEach(function (p) {
        var b = document.createElement('button');
        b.className = 'found';
        b.type = 'button';
        b.style.setProperty('--c', p.hex);
        b.innerHTML = '<span class="found-bottle" aria-hidden="true"></span>' +
                      '<span class="found-emoji" aria-hidden="true">' + p.emoji + '</span>' +
                      '<span class="found-name">' + p.name + '</span>';
        b.setAttribute('aria-label', 'The ' + p.name + ', made from ' +
          p.ids.map(function (id) { return BY_ID[id].name; }).join(', '));
        b.addEventListener('click', function () {
          say([potionClip(p.name)], 'The ' + p.name + '!');
        });
        grid.appendChild(b);
      });
    els.sheetBody.appendChild(grid);
    say([uiClip('shelf')], 'Here are the potions you made!');
  }
  els.sheet.hidden = false;
  els.sheetClose.focus();
}
function closeSheet() { els.sheet.hidden = true; }

/* ------------------------------------------------------------- dragging */
/* She asked to drag, so dragging is the real interaction: press a jar, pull it to
   the flask, let go. A tap with no movement does the same thing, because a tap is
   what a six-year-old falls back to when a drag goes wrong. */

var DRAG_SLOP = 7;
var drag = null;

function onPointerDown(e) {
  var jar = e.target.closest('.jar');
  if (!jar || busy) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  drag = {
    id: jar.dataset.id, jar: jar, pointerId: e.pointerId,
    x0: e.clientX, y0: e.clientY, moved: false, ghost: null
  };
  try { jar.setPointerCapture(e.pointerId); } catch (err) {}
}

function onPointerMove(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  var dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.moved && dx * dx + dy * dy < DRAG_SLOP * DRAG_SLOP) return;

  if (!drag.moved) {
    drag.moved = true;
    var r = drag.jar.getBoundingClientRect();
    var g = document.createElement('div');
    g.className = 'ghost';
    g.style.setProperty('--c', BY_ID[drag.id].hex);
    g.style.width = r.width + 'px';
    g.style.height = r.height + 'px';
    drag.ox = r.left + r.width / 2 - drag.x0;
    drag.oy = r.top + r.height / 2 - drag.y0;
    els.fly.appendChild(g);
    drag.ghost = g;
    drag.jar.classList.add('lifted');
  }
  e.preventDefault();
  drag.ghost.style.transform = 'translate(' + (e.clientX + drag.ox) + 'px,' +
                               (e.clientY + drag.oy) + 'px) translate(-50%,-50%)';
  els.flask.classList.toggle('over', overFlask(e.clientX, e.clientY));
}

function overFlask(x, y) {
  var r = els.flask.getBoundingClientRect();
  var pad = 28;   // a generous target; precision is not the skill being taught
  return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
}

function onPointerUp(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  var d = drag; drag = null;
  els.flask.classList.remove('over');
  if (d.ghost) {
    var ghostRect = d.ghost.getBoundingClientRect();
    d.ghost.remove();
    d.jar.classList.remove('lifted');
    if (overFlask(e.clientX, e.clientY)) addIngredient(d.id, ghostRect);
    return;
  }
  // Never moved: treat it as a tap and send it in from where it sits.
  addIngredient(d.id, d.jar.getBoundingClientRect());
}

function onPointerCancel(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  if (drag.ghost) drag.ghost.remove();
  drag.jar.classList.remove('lifted');
  els.flask.classList.remove('over');
  drag = null;
}

/* ----------------------------------------------------------------- init */

function init() {
  els = {
    stage: $('stage'), rack: $('rack'), flask: $('flask'),
    fill: $('fill'), wave: $('wave'), mouth: $('mouth'),
    notches: [0, 1, 2].map(function (i) { return $('notch-' + i); }),
    label: $('label'), labelEmoji: $('label-emoji'), labelName: $('label-name'),
    hint: $('hint'), again: $('btn-again'), sparkles: $('sparkles'), fly: $('fly-layer'),
    shelfBtn: $('btn-shelf'), shelfCount: $('shelf-count'),
    sheet: $('sheet'), sheetTitle: $('sheet-title'), sheetBody: $('sheet-body'),
    sheetClose: $('sheet-close'), soundBtn: $('btn-sound'), soundIcon: $('sound-icon')
  };

  buildShelfRow();
  var stamp = $('build');
  if (stamp) stamp.textContent = VERSION;

  els.rack.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);

  els.notches.forEach(function (el, i) {
    el.addEventListener('click', function () { takeBack(i); });
  });
  els.flask.addEventListener('click', function () {
    if (potion) say([potionClip(potion.name)], 'The ' + potion.name + '!');
  });
  els.again.addEventListener('click', function () { startOver(false); });
  els.shelfBtn.addEventListener('click', openShelf);
  els.sheetClose.addEventListener('click', closeSheet);
  els.sheet.addEventListener('click', function (e) { if (e.target === els.sheet) closeSheet(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !els.sheet.hidden) closeSheet();
  });

  els.soundBtn.addEventListener('click', function () {
    soundOn = !soundOn;
    save(K_SOUND, soundOn);
    els.soundBtn.setAttribute('aria-pressed', String(soundOn));
    els.soundIcon.textContent = soundOn ? '🔊' : '🔇';
    if (soundOn) say([uiClip('sound-on')], 'Sound on!');
    else {
      stopSources();
      if ('speechSynthesis' in window) speechSynthesis.cancel();
    }
  });
  els.soundBtn.setAttribute('aria-pressed', String(soundOn));
  els.soundIcon.textContent = soundOn ? '🔊' : '🔇';

  // iOS only lets audio start from inside a real tap, so the door button unlocks it.
  $('btn-start').addEventListener('click', function () {
    $('splash').classList.add('gone');
    $('app').hidden = false;
    setTimeout(function () { var s = $('splash'); if (s) s.remove(); }, 500);
    initAudio();
    nudgeAudio();
    say([uiClip('welcome')], 'Drag three things into the flask!');
    preloadVoice();
    render();
  });

  // Every kind of tap gets a chance to bring sound back (iOS trusts touchend and
  // click more than pointerdown for starting audio); coming back to the front only asks.
  ['pointerdown', 'touchend', 'click'].forEach(function (t) {
    document.addEventListener(t, resumeAudio, { capture: true, passive: true });
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) nudgeAudio(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  render();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

if ('serviceWorker' in navigator) {
  // updateViaCache:'none' stops the browser serving a cached sw.js, which is how a
  // device can otherwise pin itself to an old build indefinitely.
  // No reload when a new worker takes over (removed in v1.0.3). The new worker
  // finishes installing, voice pack and all, a few seconds into the first launch
  // after a deploy, so the reload threw her back to the splash just after she
  // started. Nothing needed it: the shell is network-first, so this page is
  // already running the new code. Color Lab and Creature Lab had the same bug.
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
      .then(function (reg) { reg.update(); })
      .catch(function () {});
  });
}
})();
