(function () {
  'use strict';

  var D = window.EGYPT_DATA;
  var CODES = window.GARDINER;
  var EX = window.EGYPT_EXPORT;
  var TYPES = D.TYPES, AXES = D.AXES;
  var TYPE_KEYS = Object.keys(TYPES);
  var BY_ID = {};
  TYPE_KEYS.forEach(function (k) { BY_ID[TYPES[k].id] = k; });

  var STORAGE_KEY = 'egypt_heka_profile_v1';

  // ---------- ヒエログリフ ----------
  function gl(code) {
    var cp = CODES[code];
    if (!cp) throw new Error('未定義のヒエログリフ: ' + code);
    return String.fromCodePoint(cp);
  }
  function glyphs(codes) { return codes.split(' ').map(gl).join(''); }
  function icons(names) { return names.split(' ').map(function (n) { return gl(D.ICON[n]); }).join(''); }

  // ---------- 名前 → ローマ字 → ヒエログリフ ----------
  var KANA = {
    'あ':'a','い':'i','う':'u','え':'e','お':'o','か':'ka','き':'ki','く':'ku','け':'ke','こ':'ko',
    'さ':'sa','し':'shi','す':'su','せ':'se','そ':'so','た':'ta','ち':'chi','つ':'tsu','て':'te','と':'to',
    'な':'na','に':'ni','ぬ':'nu','ね':'ne','の':'no','は':'ha','ひ':'hi','ふ':'fu','へ':'he','ほ':'ho',
    'ま':'ma','み':'mi','む':'mu','め':'me','も':'mo','や':'ya','ゆ':'yu','よ':'yo',
    'ら':'ra','り':'ri','る':'ru','れ':'re','ろ':'ro','わ':'wa','ゐ':'i','ゑ':'e','を':'o','ん':'n',
    'が':'ga','ぎ':'gi','ぐ':'gu','げ':'ge','ご':'go','ざ':'za','じ':'ji','ず':'zu','ぜ':'ze','ぞ':'zo',
    'だ':'da','ぢ':'ji','づ':'zu','で':'de','ど':'do','ば':'ba','び':'bi','ぶ':'bu','べ':'be','ぼ':'bo',
    'ぱ':'pa','ぴ':'pi','ぷ':'pu','ぺ':'pe','ぽ':'po','ゔ':'vu',
    'ぁ':'a','ぃ':'i','ぅ':'u','ぇ':'e','ぉ':'o'
  };
  var SMALL_Y = { 'ゃ': 'a', 'ゅ': 'u', 'ょ': 'o' };

  function normalizeKana(s) {
    return s.normalize('NFKC').toLowerCase().replace(/[\u30A1-\u30F6]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0x60);
    });
  }

  function toRoman(input) {
    var s = normalizeKana(input);
    var out = '', dbl = false, unknown = false;
    for (var i = 0; i < s.length; i++) {
      var c = s[i], r = null;
      if (c === 'っ') { dbl = true; continue; }
      if (c === 'ー') { continue; }
      if (/[a-z]/.test(c)) { r = c; }
      else if (KANA[c]) {
        r = KANA[c];
        var nx = s[i + 1];
        if (nx && SMALL_Y[nx] && r.slice(-1) === 'i') {
          var stem = r.slice(0, -1);
          r = (stem === 'sh' || stem === 'ch' || stem === 'j') ? stem + SMALL_Y[nx] : stem + 'y' + SMALL_Y[nx];
          i++;
        }
      } else if (/[\s・\-'.]/.test(c)) { continue; }
      else { unknown = true; continue; }
      if (dbl && r) { r = r[0] + r; dbl = false; }
      out += r;
    }
    return { roman: out, unknown: unknown };
  }

  function nameBreakdown(roman) {
    var out = [];
    for (var i = 0; i < roman.length; i++) {
      var two = roman.substr(i, 2);
      if (D.DIGRAPH[two]) {
        var dc = D.DIGRAPH[two];
        out.push({ token: two.toUpperCase(), code: dc, glyph: gl(dc), meaning: D.SIGN_MEANING[dc] || '' });
        i++; continue;
      }
      var c = roman[i];
      if (c === 'x') {
        out.push({ token: 'K', code: D.LETTER.k, glyph: gl(D.LETTER.k), meaning: D.SIGN_MEANING[D.LETTER.k] || '' });
        out.push({ token: 'S', code: D.LETTER.s, glyph: gl(D.LETTER.s), meaning: D.SIGN_MEANING[D.LETTER.s] || '' });
        continue;
      }
      if (c === 't' && roman[i + 1] === 's') {
        out.push({ token: 'T', code: D.LETTER.t, glyph: gl(D.LETTER.t), meaning: D.SIGN_MEANING[D.LETTER.t] || '' });
        continue;
      }
      if (D.LETTER[c]) {
        var lc = D.LETTER[c];
        out.push({ token: c.toUpperCase(), code: lc, glyph: gl(lc), meaning: D.SIGN_MEANING[lc] || '' });
      }
    }
    return out;
  }
  function nameCodes(roman) { return nameBreakdown(roman).map(function (x) { return x.code; }); }
  function toGlyphs(roman) { return nameCodes(roman).map(gl).join(''); }

  function readName(value, required) {
    var name = value.trim();
    if (!name) return required ? { err: '名前を入力してください。' } : { name: '', roman: '' };
    var conv = toRoman(name);
    if (!conv.roman || conv.unknown) {
      return { err: '名前は、ひらがな・カタカナ・ローマ字で入力してください（漢字は読みが決まらないため変換できません）。' };
    }
    return { name: name, roman: conv.roman };
  }

  // ---------- 乱数 ----------
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- 暦・36のデカン（誕生星） ----------
  var MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  function egyptDate(month, day) {
    if (month === 2 && day === 29) day = 28;
    var doy = day - 1;
    for (var i = 0; i < month - 1; i++) doy += MDAYS[i];
    var d = (doy - 199 + 365) % 365;
    if (d >= 360) return { epagomenal: d - 360, dayOfEgyptYear: d };
    var m = Math.floor(d / 30), dom = d % 30;
    return { month: m, day: dom + 1, decade: Math.floor(dom / 10), decan: Math.floor(d / 10) + 1, season: Math.floor(m / 4), dayOfEgyptYear: d };
  }

  function decanReading(month, day) {
    var e = egyptDate(month, day);
    if (e.epagomenal !== undefined) {
      var ep = D.EPAGOMENAL[e.epagomenal];
      return {
        epagomenal: true,
        numLabel: '年の終わりの五日・第' + (e.epagomenal + 1) + '日',
        name: ep.god + 'の誕生星',
        sub: '12か月の外に置かれた神々の星',
        glyph: 'N014',
        deity: ep.god,
        trait: ep.luck,
        shortLabel: ep.god + 'の誕生星（閏日）'
      };
    }
    var dec = D.DECANS[e.decan - 1];
    return {
      epagomenal: false,
      num: dec.num,
      numLabel: '第' + dec.num + 'のデカン（36の星時計より）',
      name: dec.name,
      sub: dec.sub,
      glyph: dec.glyph,
      deity: dec.deity,
      trait: dec.trait,
      shortLabel: '第' + dec.num + 'の星・' + dec.name
    };
  }

  function calendarReading(month, day) {
    var e = egyptDate(month, day);
    if (e.epagomenal !== undefined) {
      var g = D.EPAGOMENAL[e.epagomenal];
      return {
        title: '年の終わりの五日・第' + (e.epagomenal + 1) + '日 ―「' + g.god + 'の誕生日」生まれ',
        fact: '12か月のどこにも属さない年末の5日間。神話では、この5日にオシリス、ホルス、セト、イシス、ネフティスが順に生まれたとされます。',
        luck: g.luck
      };
    }
    var mo = D.MONTHS[e.month], se = D.SEASONS[e.season], de = D.DECADES[e.decade];
    return {
      title: se.name + '・' + mo.name + ' ' + e.day + '日生まれ',
      fact: mo.fact,
      luck: se.desc + mo.luck + '月の' + de.name + 'に生まれたあなたは、' + de.luck
    };
  }

  function moonPhase(date) {
    var synodic = 29.53058867;
    var ref = Date.UTC(2000, 0, 6, 18, 14, 0);
    var days = (date.getTime() - ref) / 86400000;
    var age = ((days % synodic) + synodic) % synodic;
    var label;
    if (age < 1.8 || age >= 27.7) label = '新月（始まりの月）';
    else if (age < 6.4) label = '三日月（満ちゆく月）';
    else if (age < 8.9) label = '上弦の月';
    else if (age < 13.8) label = '十三夜・満ちゆく月';
    else if (age < 16.2) label = '満月（トトの満ちた目）';
    else if (age < 21.1) label = '十六夜・欠けゆく月';
    else if (age < 23.6) label = '下弦の月';
    else label = '有明の月（静かな月）';
    return { age: Math.round(age * 10) / 10, label: label };
  }

  function festivalInfo(e) {
    if (e.epagomenal !== undefined) {
      var ep = D.EPAGOMENAL[e.epagomenal];
      return {
        active: true,
        badge: '祭日：' + ep.god + 'の誕生日',
        title: '年の終わりの五日 ― ' + ep.god + 'の誕生日',
        desc: '12か月の外にある特別な5日間。神話ではこの5日にオシリス・ホルス・セト・イシス・ネフティスが順に生まれたとされ、新たな年を迎える節目の日でした。'
      };
    }
    var cur = e.dayOfEgyptYear;
    for (var i = 0; i < D.FESTIVALS.length; i++) {
      var f = D.FESTIVALS[i];
      if (f.month === e.month && e.day >= f.start && e.day <= f.end) {
        return { active: true, badge: '祭日：' + f.name, title: f.name, desc: f.desc };
      }
    }
    var best = null, minDiff = 999;
    D.FESTIVALS.forEach(function (f) {
      var fDoy = f.month * 30 + (f.start - 1);
      var diff = (fDoy - cur + 365) % 365;
      if (diff === 0) diff = 365;
      if (diff < minDiff) { minDiff = diff; best = f; }
    });
    return {
      active: false,
      badge: '次の祭：' + best.name + '（あと' + minDiff + '日）',
      title: '次の大きな祭 ― ' + best.name + '（あと' + minDiff + '日）',
      desc: best.desc
    };
  }

  function dailyFortune(date, profile) {
    var key = date.getFullYear() + '-' + (date.getMonth() + 1) + '-' + date.getDate();
    var seedStr = profile
      ? (key + '|' + profile.roman + '|' + profile.birth + '|' + profile.code)
      : (key + '|temple|general');
    var rand = rng(hash(seedStr));
    var slots = ['朝', '昼', '夕'].map(function (p) {
      var good = rand() < 0.68;
      return { part: p, good: good, mark: p + (good ? '吉' : '凶') };
    });
    var oracle = D.ORACLES[Math.floor(rand() * D.ORACLES.length)];
    return { key: key, slots: slots, oracle: oracle, summary: slots.map(function (s) { return s.mark; }).join('・') };
  }

  // ---------- 診断 ----------
  function computeSub(code, ratios, isA) {
    var weakest = -1, wd = 1;
    ratios.forEach(function (r, i) { var dom = Math.max(r, 1 - r); if (dom < wd) { wd = dom; weakest = i; } });
    if (wd >= 0.65) return null;
    var ax = AXES[weakest];
    return { axis: weakest, code: code.substr(0, weakest) + (isA[weakest] ? ax.b : ax.a) + code.substr(weakest + 1) };
  }

  function computeType(qs, answers) {
    var sum = [0, 0, 0, 0], n = [0, 0, 0, 0], last = [0, 0, 0, 0];
    qs.forEach(function (q, i) {
      var v = answers[i] || 0;
      sum[q.ax] += v; n[q.ax]++;
      if (v !== 0) last[q.ax] = v;
    });
    var code = '', ratios = [], isA = [];
    AXES.forEach(function (ax, i) {
      var r = (sum[i] + 2 * n[i]) / (4 * n[i]);
      var a = sum[i] > 0 || (sum[i] === 0 && last[i] > 0);
      ratios.push(r); isA.push(a);
      code += a ? ax.a : ax.b;
    });
    return { code: code, ratios: ratios, isA: isA, sub: computeSub(code, ratios, isA) };
  }

  // ---------- 相性 ----------
  function relationOf(idA, idB) {
    for (var i = 0; i < D.RELATIONS.length; i++) {
      var r = D.RELATIONS[i];
      if ((r[0] === idA && r[1] === idB) || (r[0] === idB && r[1] === idA)) return { label: r[2], tone: r[3], text: r[4] };
    }
    return null;
  }
  var TONE_READ = {
    ally: '神話で支え合った二柱です。困ったときに自然と手を貸し合える、信頼の土台がある組み合わせです。',
    mirror: '似た力を別の形で持つ二柱です。相手の中に自分のもう一つの顔を見ることになり、学び合える反面、近すぎてぶつかることもあります。',
    rival: '神話では対立した二柱です。けれどエジプト人は、対立する二つの力が釣り合ってこそ世界は保たれると考えました。遠慮なくぶつかり合うことで、互いを強くできる組み合わせです。',
    same: '同じ神を守護に持つ二人です。考え方が驚くほど通じ合う一方、苦手なことも同じ。足りないところを補う第三の誰かを大切に。',
    none: '神話には、この二柱が直接関わる話はほとんど伝わっていません。前例のない、二人だけの物語を書いていける組み合わせです。'
  };
  var TONE_BONUS = { ally: 12, mirror: 8, rival: 2, same: 10, none: 0 };
  var AXIS_PTS = [[6, 8], [12, 3], [7, 7], [8, 5]];

  function compatibility(codeA, codeB) {
    var ta = TYPES[codeA], tb = TYPES[codeB];
    var rel = codeA === codeB ? { label: '同じ守護神', tone: 'same', text: 'お二人とも「' + ta.god + '」を守護神に持ちます。' } : relationOf(ta.id, tb.id);
    if (!rel) rel = { label: '神話に接点の少ない二柱', tone: 'none', text: ta.god + 'と' + tb.god + 'は、祀られた土地や役割が離れていました。' };
    var pts = 0, axes = [];
    AXES.forEach(function (ax, i) {
      var same = codeA[i] === codeB[i];
      pts += AXIS_PTS[i][same ? 0 : 1];
      var c = D.COMPAT_AXIS[i];
      axes.push({ head: same ? (codeA[i] === ax.a ? ax.sa : ax.sb) + 'どうし' : ax.sa + ' × ' + ax.sb,
        text: same ? (codeA[i] === ax.a ? c.sameA : c.sameB) : c.diff });
    });
    var bonus = TONE_BONUS[rel.tone];
    if (ta.match === codeB) bonus = Math.max(bonus, 15);
    var score = Math.round(30 + 1.5 * pts + bonus);
    var rank = score >= 90 ? '太陽と地平線 ― 欠かせない一対' : score >= 80 ? 'ナイルと沃土 ― 互いを豊かにする' : score >= 70 ? '葦とパピルス ― 並んで伸びる' : '砂漠と緑地 ― 違いが力になる';
    return { score: score, rank: rank, rel: rel, read: TONE_READ[rel.tone], axes: axes };
  }

  // ---------- 端末保存（localStorage） ----------
  function saveProfile(p) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch (e) {}
  }
  function loadProfile() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (!p || !TYPES[p.code] || !p.name || !p.roman || !p.birth || !Array.isArray(p.ratios) || p.ratios.length !== 4) return null;
      return p;
    } catch (e) { return null; }
  }
  function clearProfile() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    state.saved = null;
    state.lastCode = '';
    renderSavedBanner();
    updateQuickNavLabels();
    renderDaily();
  }

  // ---------- URL共有（結果再現URL & 相性招待URL & X/LINE） ----------
  function baseUrl() {
    return window.location.href.split('#')[0].split('?')[0];
  }

  function buildResultUrl(profile) {
    var ps = profile.ratios.map(function (r) { return Math.max(0, Math.min(100, Math.round(r * 100))); });
    var b = profile.birth.replace(/-/g, '');
    var payload = [profile.code, ps[0], ps[1], ps[2], ps[3], b, encodeURIComponent(profile.name)].join('.');
    return baseUrl() + '#r=' + payload;
  }

  function parseParamsList() {
    var list = [];
    if (window.location.hash && window.location.hash.length > 1) list.push(window.location.hash.slice(1));
    if (window.location.search && window.location.search.length > 1) list.push(window.location.search.slice(1));
    return list.map(function (src) {
      var params = {};
      src.split('&').forEach(function (kv) {
        var idx = kv.indexOf('=');
        if (idx < 0) return;
        params[kv.slice(0, idx)] = kv.slice(idx + 1);
      });
      return params;
    });
  }

  function parseResultFromUrl() {
    var sets = parseParamsList();
    for (var i = 0; i < sets.length; i++) {
      var raw = sets[i].r;
      if (!raw) continue;
      var parts = raw.split('.');
      if (parts.length < 7) continue;
      var code = parts[0];
      if (!TYPES[code]) continue;
      var ps = [parts[1], parts[2], parts[3], parts[4]].map(function (x) { return parseInt(x, 10); });
      if (ps.some(function (n) { return isNaN(n) || n < 0 || n > 100; })) continue;
      var bRaw = parts[5];
      if (!/^\d{8}$/.test(bRaw)) continue;
      var birth = bRaw.slice(0, 4) + '-' + bRaw.slice(4, 6) + '-' + bRaw.slice(6, 8);
      var encName = parts.slice(6).join('.');
      var decName = '';
      try { decName = decodeURIComponent(encName.replace(/\+/g, ' ')); } catch (e) { continue; }
      var nm = readName(decName, true);
      if (nm.err) continue;
      var ratios = ps.map(function (n) { return n / 100; });
      var isA = AXES.map(function (ax, idx) { return code[idx] === ax.a; });
      var sub = computeSub(code, ratios, isA);
      var res = { code: code, ratios: ratios, isA: isA, sub: sub };
      var profile = { name: nm.name, roman: nm.roman, birth: birth, code: code, ratios: ratios, isA: isA, sub: sub };
      return { res: res, profile: profile };
    }
    return null;
  }

  function buildInviteUrl(code, name) {
    var q = 'compat=' + encodeURIComponent(code);
    if (name) q += '&name=' + encodeURIComponent(name);
    return baseUrl() + '#' + q;
  }

  function parseInviteFromUrl() {
    var sets = parseParamsList();
    for (var i = 0; i < sets.length; i++) {
      var p = sets[i];
      if (p.compat && TYPES[p.compat]) {
        var decName = '';
        if (p.name) {
          try { decName = decodeURIComponent(p.name.replace(/\+/g, ' ')); } catch (e) {}
        }
        var nm = decName ? readName(decName, false) : { name: '', roman: '' };
        return { code: p.compat, name: nm.err ? '' : nm.name };
      }
    }
    return null;
  }

  function openShareX(text, url) {
    var intent = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url);
    window.open(intent, '_blank', 'noopener,noreferrer');
  }

  function openShareLine(text, url) {
    var intent = 'https://line.me/R/share?text=' + encodeURIComponent(text + '\n' + url);
    window.open(intent, '_blank', 'noopener,noreferrer');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.focus(); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }

  // ---------- DOM & 共通UI ----------
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function setMedal(span, codes) {
    var n = codes.split(' ').length;
    span.textContent = glyphs(codes);
    span.className = 'g' + (n > 1 ? ' n' + Math.min(n, 3) : '');
  }
  function setPortrait(imgEl, typeObj) {
    imgEl.src = typeObj.img;
    imgEl.alt = typeObj.god + 'のイラスト';
  }
  function portraitEl(typeObj, sizeCls) {
    var wrap = el('div', 'god-portrait' + (sizeCls ? ' ' + sizeCls : ''));
    var img = document.createElement('img');
    setPortrait(img, typeObj);
    img.loading = 'lazy';
    wrap.appendChild(img);
    return wrap;
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  var modalState = { preview: null, onSaved: null };
  function openImgModal(title, preview, onSaved) {
    modalState.preview = preview;
    modalState.onSaved = onSaved || null;
    $('imgModalTitle').textContent = title;
    $('imgModalPreview').src = preview.dataUrl;
    $('imgModal').hidden = false;
    $('imgModalDownload').focus();
  }
  function closeImgModal() {
    $('imgModal').hidden = true;
    modalState.preview = null;
  }

  var state = {
    curScreen: 's-home',
    name: '', roman: '', birth: '', answers: [], idx: 0, qs: [],
    lastCode: '', summary: '', shareText: '', shareUrl: '',
    compatSummary: '', compatShareText: '',
    pendingRes: null, saved: null, viewingProfile: null, isSharedView: false,
    lastCardOpts: null, lastTalismanOpts: null, invite: null
  };

  function updateQuickNavLabels() {
    var diagBtn = $('qNavDiag');
    if (!diagBtn) return;
    diagBtn.textContent = state.saved ? '魂の書' : '診断';
  }

  function show(id) {
    state.curScreen = id;
    var list = document.querySelectorAll('.screen');
    for (var i = 0; i < list.length; i++) list[i].classList.remove('active');
    $(id).classList.add('active');
    document.body.classList.toggle('is-sub', id !== 's-home');

    var hideNav = (id === 's-home' || id === 's-quiz' || id === 's-weigh');
    $('quickNav').hidden = hideNav;
    if (!hideNav) {
      var navKey = id === 's-result' ? 's-start' : id;
      var btns = $('quickNavInner').querySelectorAll('button');
      for (var k = 0; k < btns.length; k++) {
        var active = btns[k].getAttribute('data-nav') === navKey;
        btns[k].classList.toggle('cur', active);
        if (active && btns[k].scrollIntoView) {
          btns[k].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      }
    }

    window.scrollTo(0, 0);
    if (id === 's-home') { renderHomeTicker(); renderSavedBanner(); }
    if (id === 's-start') { updateLiveStartName(); updateLiveStartBirth(); }
    if (id === 's-compat') prefillCompat();
    if (id === 's-daily') renderDaily();
    if (id === 's-oracle') syncOracleGod();
    if (id === 's-talisman') {
      if (!$('tName').value) {
        var nm = state.name || (state.saved && state.saved.name) || '';
        if (nm) $('tName').value = nm;
      }
      updateLiveTalismanName();
    }
  }

  // ---------- 効果音（Web Audio：ヒジャーズ旋法＋シストルム風） ----------
  var sound = { on: false, ctx: null };
  function setSoundEnabled(on) {
    sound.on = on;
    if (sound.on && !sound.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) sound.ctx = new AC(); else sound.on = false;
    }
    if (sound.on && sound.ctx && sound.ctx.state === 'suspended') sound.ctx.resume();
    $('soundBtn').setAttribute('aria-pressed', String(sound.on));
    $('soundBtn').textContent = sound.on ? '音 ON' : '音 OFF';
    if ($('weighSoundHint')) $('weighSoundHint').hidden = sound.on;
  }

  function harp(freq, start, dur, vol) {
    var c = sound.ctx, t = c.currentTime + start;
    var o1 = c.createOscillator(), o2 = c.createOscillator();
    var g1 = c.createGain(), g2 = c.createGain();
    o1.type = 'triangle'; o1.frequency.value = freq;
    o2.type = 'sine'; o2.frequency.value = freq * 2;
    g1.gain.setValueAtTime(0.0001, t);
    g1.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g1.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.exponentialRampToValueAtTime(vol * 0.25, t + 0.01);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.65);
    o1.connect(g1); g1.connect(c.destination);
    o2.connect(g2); g2.connect(c.destination);
    o1.start(t); o1.stop(t + dur + 0.05);
    o2.start(t); o2.stop(t + dur + 0.05);
  }
  function sistrum(start, vol) {
    var c = sound.ctx, t = c.currentTime + start;
    [2480, 3420, 4690].forEach(function (f, idx) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      var ts = t + idx * 0.015;
      g.gain.setValueAtTime(0.0001, ts);
      g.gain.exponentialRampToValueAtTime(vol, ts + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.22);
      o.connect(g); g.connect(c.destination);
      o.start(ts); o.stop(ts + 0.26);
    });
  }
  function woodClick(start, pitch) {
    var c = sound.ctx, t = c.currentTime + start;
    var o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(pitch, t);
    o.frequency.exponentialRampToValueAtTime(pitch * 0.45, t + 0.06);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.075, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + 0.09);
  }
  function play(kind) {
    if (!sound.on || !sound.ctx) return;
    if (kind === 'tap') harp(587.33, 0, 0.16, 0.055);
    else if (kind === 'charge') harp(293.66, 0, 0.45, 0.05);
    else if (kind === 'weigh') {
      [293.66, 311.13, 369.99, 440.0, 369.99].forEach(function (f, i) { harp(f, i * 0.44, 0.65, 0.055); });
      sistrum(2.05, 0.014);
    } else if (kind === 'reveal') {
      [293.66, 369.99, 440.0, 587.33, 622.25, 739.99, 880.0].forEach(function (f, i) { harp(f, i * 0.1, 1.7, 0.06); });
      sistrum(0.58, 0.015);
      sistrum(0.95, 0.011);
    } else if (kind === 'chime') {
      [440.0, 587.33].forEach(function (f, i) { harp(f, i * 0.1, 0.75, 0.055); });
      sistrum(0.14, 0.012);
    } else if (kind === 'cast') {
      [0, 0.07, 0.16, 0.24].forEach(function (d, i) { woodClick(d, 520 + i * 75); });
      harp(440.0, 0.34, 0.6, 0.05);
    } else if (kind === 'barque') {
      [369.99, 440.0, 587.33].forEach(function (f, i) { harp(f, i * 0.18, 0.9, 0.055); });
      sistrum(0.38, 0.016);
    } else if (kind === 'purify') {
      [392.0, 440.0, 587.33, 739.99].forEach(function (f, i) { harp(f, i * 0.09, 0.9, 0.05); });
      sistrum(0.22, 0.015);
    }
  }
  $('soundBtn').addEventListener('click', function () {
    setSoundEnabled(!sound.on);
    play('chime');
    toast(sound.on ? '効果音をオンにしました' : '効果音をオフにしました');
  });
  $('weighSoundHint').addEventListener('click', function () {
    setSoundEnabled(true);
    play('chime');
    toast('効果音をオンにしました');
  });

  // ---------- 目次：今日の暦＆保存帯 ----------
  function renderHomeTicker() {
    var now = new Date();
    var e = egyptDate(now.getMonth() + 1, now.getDate());
    var dec = decanReading(now.getMonth() + 1, now.getDate());
    var mp = moonPhase(now);
    var fest = festivalInfo(e);
    var seasonGlyphs = ['water', 'herb', 'sun'];
    if (e.epagomenal !== undefined) {
      $('homeTickerGlyph').textContent = icons('star');
      $('homeTickerDate').textContent = '今日の暦　年の終わりの五日・第' + (e.epagomenal + 1) + '日（' + D.EPAGOMENAL[e.epagomenal].god + 'の誕生日）';
    } else {
      $('homeTickerGlyph').textContent = icons(seasonGlyphs[e.season]);
      $('homeTickerDate').textContent = '今日の暦　' + D.SEASONS[e.season].name + '・' + D.MONTHS[e.month].name + ' ' + e.day + '日（' + dec.shortLabel + '）';
    }
    $('homeTickerMeta').textContent = '月齢 ' + mp.age + '・' + mp.label + ' ／ ' + fest.badge;
  }

  var clearConfirmArmed = false, clearConfirmTimer = null;
  function renderSavedBanner() {
    var p = state.saved;
    $('savedBanner').hidden = !p;
    if (!p) return;
    var t = TYPES[p.code];
    setPortrait($('savedImg'), t);
    $('savedTitle').textContent = p.name + ' さん ― ' + t.god + '（' + p.code + '型）';
    var df = dailyFortune(new Date(), p);
    var sub = $('savedSub'); clear(sub);
    df.slots.forEach(function (s) {
      sub.appendChild(el('span', 'mini-slot ' + (s.good ? 'good' : 'bad'), s.mark));
    });
    clearConfirmArmed = false;
    $('clearProfileBtn').textContent = '消去';
  }

  // ---------- 診断開始：リアルタイムプレビュー ----------
  function updateLiveStartName() {
    var raw = ($('name').value || '').trim();
    if (!raw) {
      $('liveCartBox').hidden = true;
      $('nameHint').textContent = 'ヒエログリフに変換してカルトゥーシュ（王名枠）に刻みます。';
      $('nameHint').style.color = '';
      return;
    }
    var n = readName(raw, true);
    if (n.err) {
      $('liveCartBox').hidden = true;
      $('nameHint').textContent = 'ひらがな・カタカナ・ローマ字で入力すると、ここにカルトゥーシュが現れます。';
      $('nameHint').style.color = 'var(--rubric)';
      return;
    }
    $('liveCartGlyphs').textContent = toGlyphs(n.roman);
    $('liveCartRoman').textContent = '読み：' + n.roman.toUpperCase();
    $('liveCartBox').hidden = false;
    $('nameHint').textContent = 'あなたの真の名（レン）が王名枠に刻まれました。';
    $('nameHint').style.color = '';
  }

  function updateLiveStartBirth() {
    var b = $('birth').value;
    if (!b || b < '1900-01-01' || b > $('birth').max) {
      $('liveBirthBox').hidden = true;
      return;
    }
    var parts = b.split('-');
    var cal = calendarReading(+parts[1], +parts[2]);
    var dec = decanReading(+parts[1], +parts[2]);
    $('liveBirthBox').textContent = cal.title + ' ／ 誕生星：' + dec.shortLabel;
    $('liveBirthBox').hidden = false;
  }

  function updateLiveTalismanName() {
    var raw = ($('tName').value || '').trim();
    var n = raw ? readName(raw, true) : { err: true };
    if (!raw || n.err) { $('tLiveCartBox').hidden = true; return; }
    $('tLiveCartGlyphs').textContent = toGlyphs(n.roman);
    $('tLiveCartBox').hidden = false;
  }

  // ---------- 診断：質問 ----------
  var quizBusy = false;
  function renderQuestion(animate) {
    var q = state.qs[state.idx];
    $('prog').style.width = (state.idx / state.qs.length * 100) + '%';
    $('qnum').textContent = '第' + (state.idx + 1) + 'の問い / 全' + state.qs.length + '問';
    $('qtext').textContent = q.q;
    $('qa').textContent = q.a;
    $('qb').textContent = q.b;
    $('backBtn').style.visibility = state.idx === 0 ? 'hidden' : 'visible';
    var prev = state.answers[state.idx];
    var bs = $('scale5').querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('sel', prev !== undefined && +bs[i].getAttribute('data-v') === prev);

    if (animate) {
      var body = $('qBody');
      body.classList.remove('anim');
      void body.offsetWidth;
      body.classList.add('anim');
    }
  }

  function answer(v) {
    if (quizBusy) return;
    quizBusy = true;
    play('tap');
    state.answers[state.idx] = v;

    var bs = $('scale5').querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('sel', +bs[i].getAttribute('data-v') === v);

    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(function () {
      quizBusy = false;
      state.idx++;
      if (state.idx < state.qs.length) { renderQuestion(true); return; }
      $('prog').style.width = '100%';
      state.pendingRes = computeType(state.qs, state.answers);
      prepareWeighScreen(state.pendingRes);
      show('s-weigh');
    }, reduced ? 20 : 140);
  }

  // ---------- 診断：インタラクティブ心臓の計量（SVG天秤） ----------
  var weighCtrl = { busy: false, timer: null, fillTimer: null, startMs: 0 };

  function prepareWeighScreen(res) {
    weighCtrl.busy = false;
    clearTimeout(weighCtrl.timer);
    clearInterval(weighCtrl.fillTimer);
    var wrap = $('scaleWrap');
    wrap.className = 'scale-svg-wrap waiting';

    var maxDom = 0.5, strongestAxis = 0;
    res.ratios.forEach(function (r, i) {
      var dom = Math.max(r, 1 - r);
      if (dom > maxDom) { maxDom = dom; strongestAxis = i; }
    });
    var amp = 7 + Math.round((maxDom - 0.5) * 20);
    var t2 = Math.round(amp * 0.72), t3 = Math.round(amp * 0.34);
    wrap.style.setProperty('--t1', (-amp) + 'deg');
    wrap.style.setProperty('--t2', t2 + 'deg');
    wrap.style.setProperty('--t3', (-t3) + 'deg');
    wrap.style.setProperty('--nt1', amp + 'deg');
    wrap.style.setProperty('--nt2', (-t2) + 'deg');
    wrap.style.setProperty('--nt3', t3 + 'deg');

    var pole = res.isA[strongestAxis] ? AXES[strongestAxis].a : AXES[strongestAxis].b;
    $('weighQuote').textContent = 'アヌビス：' + D.WEIGH_LINES[pole];
    $('weighQuote').hidden = true;
    $('weighMsg').textContent = state.name + ' さんの心臓（イブ）を、マアトの羽根と向かい合う皿に載せてください。';
    $('weighFill').style.width = '0%';
    $('weighAction').hidden = false;
    $('weighSoundHint').hidden = sound.on;
  }

  function startWeighing() {
    if (weighCtrl.busy || !state.pendingRes) return;
    weighCtrl.busy = true;
    clearInterval(weighCtrl.fillTimer);
    $('weighFill').style.width = '100%';
    $('weighAction').hidden = true;

    var wrap = $('scaleWrap');
    wrap.className = 'scale-svg-wrap waiting';
    void wrap.offsetWidth;
    wrap.className = 'scale-svg-wrap weighing';
    $('weighMsg').textContent = 'アヌビスがあなたの心臓を、マアトの羽根と秤にかけています…';
    $('weighQuote').hidden = false;
    play('weigh');

    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var midDelay = reduced ? 250 : 1500;
    var endDelay = reduced ? 600 : 2800;

    setTimeout(function () {
      if (!weighCtrl.busy) return;
      $('weighMsg').textContent = 'トトがパピルスにあなたの守護神の名を記しました。';
    }, midDelay);

    weighCtrl.timer = setTimeout(function () {
      weighCtrl.busy = false;
      finishDiagnosis(state.pendingRes);
    }, endDelay);
  }

  function finishDiagnosis(res) {
    var profile = {
      name: state.name,
      roman: state.roman,
      birth: state.birth,
      code: res.code,
      ratios: res.ratios,
      isA: res.isA,
      sub: res.sub,
      updatedAt: new Date().toISOString()
    };
    state.saved = profile;
    saveProfile(profile);
    updateQuickNavLabels();
    renderResult(res, profile, false);
    show('s-result');
    play('reveal');
  }

  function setupWeighButton() {
    var btn = $('weighHoldBtn');
    var holding = false;
    function beginHold(e) {
      if (weighCtrl.busy || holding) return;
      if (e.type === 'mousedown' && e.button !== 0) return;
      holding = true;
      weighCtrl.startMs = Date.now();
      $('scaleWrap').className = 'scale-svg-wrap charging';
      play('charge');
      clearInterval(weighCtrl.fillTimer);
      weighCtrl.fillTimer = setInterval(function () {
        var pct = Math.min(100, Math.round((Date.now() - weighCtrl.startMs) / 6.5));
        $('weighFill').style.width = pct + '%';
        if (pct >= 100) {
          holding = false;
          startWeighing();
        }
      }, 30);
    }
    function endHold() {
      if (!holding) return;
      holding = false;
      clearInterval(weighCtrl.fillTimer);
      startWeighing();
    }
    btn.addEventListener('mousedown', beginHold);
    btn.addEventListener('touchstart', beginHold, { passive: true });
    btn.addEventListener('mouseup', endHold);
    btn.addEventListener('touchend', endHold);
    btn.addEventListener('mouseleave', function () {
      if (holding && !weighCtrl.busy) {
        holding = false;
        clearInterval(weighCtrl.fillTimer);
        $('scaleWrap').className = 'scale-svg-wrap waiting';
        $('weighFill').style.width = '0%';
      }
    });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startWeighing(); }
    });
  }

  // ---------- 診断：結果（魂の五要素・イラスト・36デカン・シェア） ----------
  function renderDecanCardInto(container, dec, extraCalTitle) {
    clear(container);
    var head = el('div', 'decan-head');
    head.appendChild(el('span', 'decan-glyph g', gl(dec.glyph)));
    var txt = el('div');
    txt.appendChild(el('div', 'decan-num', dec.numLabel));
    txt.appendChild(el('strong', 'decan-name', dec.name));
    txt.appendChild(el('div', 'note', dec.sub + ' ／ ゆかりの神：' + dec.deity));
    head.appendChild(txt);
    container.appendChild(head);
    if (extraCalTitle) container.appendChild(el('p', 'note', extraCalTitle));
    container.appendChild(el('p', '', dec.trait));
  }

  function renderResult(res, profile, isShared) {
    var t = TYPES[res.code], am = D.AMULETS[t.amulet], m = TYPES[t.match];
    state.viewingProfile = profile;
    state.isSharedView = !!isShared;
    if (!isShared) {
      state.name = profile.name;
      state.roman = profile.roman;
      state.birth = profile.birth;
      state.lastCode = res.code;
    }
    $('resultShareMsg').textContent = '';

    $('sharedResultBanner').hidden = !isShared;
    if (isShared) {
      $('sharedResultText').textContent = '共有URLから「' + profile.name + '」さんの診断結果（守護神：' + t.god + '・' + res.code + '型）を再現しています。';
    }

    $('rType').textContent = res.code + ' 型';
    $('rBig').textContent = glyphs(t.glyph);
    setPortrait($('rImg'), t);
    $('rGod').textContent = t.god;
    $('rTitle').textContent = t.title;

    var nav = $('soulNav'); clear(nav);
    D.SOUL_PARTS.forEach(function (sp) {
      var a = el('a', 'soul-pill');
      a.href = '#' + sp.target;
      a.title = sp.fact;
      a.appendChild(el('span', 'g', icons(sp.icon)));
      a.appendChild(document.createTextNode(sp.name));
      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        var sec = $(sp.target);
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      nav.appendChild(a);
    });

    $('rDesc').textContent = profile.name + ' さんの守護神は「' + t.god + '」。' + t.desc;
    $('rStrength').textContent = t.strength;

    $('rSubCard').hidden = !res.sub;
    var subLine = '', subLabel = '';
    if (res.sub) {
      var st = TYPES[res.sub.code], sax = AXES[res.sub.axis];
      setPortrait($('rSubImg'), st);
      $('rSubName').textContent = st.god + '（' + res.sub.code + '型・' + st.title + '）';
      $('rSubDesc').textContent = '「' + sax.sa + '」と「' + sax.sb + '」の傾きが僅差のため、もう一柱の神があなたの傍らに立っています。迷ったとき、気分が変わったときには' + st.god + 'の性質が顔を出します。';
      subLine = '副守護神：' + st.god + '（' + res.sub.code + '型）';
      subLabel = st.god + '（' + res.sub.code + '型）';
    }

    // 四つの軸（バーは表示時に滑らかに伸びる演出）
    var axes = $('rAxes'), detail = $('rDetail');
    clear(axes); clear(detail);
    var cardAxes = [], barPairs = [];
    AXES.forEach(function (ax, i) {
      var pa = Math.round(res.ratios[i] * 100), isA = res.isA[i];
      cardAxes.push({ la: ax.sa, lb: ax.sb, pa: pa, isA: isA });
      var wrap = el('div', 'axis'), lab = el('div', 'lab');
      lab.appendChild(el('span', isA ? 'on' : '', ax.la + ' ' + pa + '%'));
      lab.appendChild(el('span', isA ? '' : 'on', (100 - pa) + '% ' + ax.lb));
      var bar = el('div', 'bar'), fa = el('i'), fb = el('b');
      fa.style.width = '0%'; fb.style.width = '100%';
      barPairs.push({ fa: fa, fb: fb, pa: pa });
      bar.appendChild(fa); bar.appendChild(fb);
      wrap.appendChild(lab); wrap.appendChild(bar); axes.appendChild(wrap);

      var dom = Math.max(res.ratios[i], 1 - res.ratios[i]);
      var level = dom >= 0.8 ? 'はっきりと傾く' : dom >= 0.65 ? 'やや強く傾く' : dom > 0.5 ? 'わずかに傾く' : '釣り合っている';
      detail.appendChild(el('dt', '', (isA ? ax.la : ax.lb) + ' ― ' + level + '（' + Math.round(dom * 100) + '%）'));
      var text = D.POLE[isA ? ax.a : ax.b];
      if (dom < 0.65) text += '傾きは小さく、' + (isA ? ax.lb : ax.la) + 'の性質も併せ持つため、場面によって使い分けられます。';
      else if (dom >= 0.8) text += 'この性質はあなたの核であり、守護神の力が最も強く現れるところです。';
      detail.appendChild(el('dd', '', text));
    });
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        barPairs.forEach(function (bp) {
          bp.fa.style.width = bp.pa + '%';
          bp.fb.style.width = (100 - bp.pa) + '%';
        });
      });
    });

    // ③ レン
    var cartText = toGlyphs(profile.roman);
    $('rCart').textContent = cartText;
    $('rRoman').textContent = '読み：' + profile.roman.toUpperCase();
    var bdBox = $('rCartBreakdown'); clear(bdBox);
    nameBreakdown(profile.roman).forEach(function (item) {
      var ch = el('div', 'glyph-chip');
      ch.appendChild(el('span', 'g', item.glyph));
      ch.appendChild(el('strong', '', item.token));
      ch.appendChild(el('span', '', item.meaning));
      bdBox.appendChild(ch);
    });

    // ④ カー（36のデカン誕生星＋暦＋護符＋呪文）
    var b = profile.birth.split('-');
    var cal = calendarReading(+b[1], +b[2]);
    var dec = decanReading(+b[1], +b[2]);
    $('rDecanGlyph').textContent = gl(dec.glyph);
    $('rDecanNum').textContent = dec.numLabel;
    $('rDecanName').textContent = dec.name;
    $('rDecanMeta').textContent = dec.sub + ' ／ ゆかりの神：' + dec.deity;
    $('rDecanTrait').textContent = dec.trait;
    $('rCal').textContent = cal.title;
    $('rCalFact').textContent = cal.fact;
    $('rCalLuck').textContent = cal.luck;
    $('rAmIco').textContent = icons(t.amulet);
    $('rAmName').textContent = am.name;
    $('rAmDesc').textContent = am.desc;
    $('rSpell').textContent = t.spell;

    // ⑤ シュト
    $('rShadow').textContent = t.shadow;
    $('rCaution').textContent = t.caution;
    $('rMatch').textContent = m.god + '（' + t.match + '型・' + m.title + '）';

    // 本日の吉凶暦
    var now = new Date();
    var df = dailyFortune(now, profile);
    var day = $('rDay'); clear(day);
    df.slots.forEach(function (s) {
      var d = el('div', s.good ? 'good' : 'bad');
      d.appendChild(el('strong', '', s.good ? '吉' : '凶'));
      d.appendChild(document.createTextNode(s.part));
      day.appendChild(d);
    });
    $('rToday').textContent = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日のお告げ';
    $('rOracle').textContent = df.oracle;

    state.shareUrl = buildResultUrl(profile);
    state.shareText = profile.name + ' の守護神は「' + t.god + '（' + res.code + '型）」、誕生星は「' + dec.shortLabel + '」。\n『ナイルの星詠』で古代エジプトの五つの魂を読み解きました。\n#ナイルの星詠 #古代エジプト占い';

    state.lastCardOpts = {
      name: profile.name,
      roman: profile.roman,
      code: res.code,
      god: t.god,
      title: t.title,
      img: t.img,
      glyphText: glyphs(t.glyph),
      glyphCount: t.glyph.split(' ').length,
      subLabel: subLabel,
      cartouche: cartText,
      axes: cardAxes,
      spell: t.spell,
      amuletName: am.name,
      decanLabel: dec.shortLabel,
      calTitle: cal.title
    };

    state.summary = [
      '【ナイルの星詠 ― 魂の書】',
      profile.name + ' さんの守護神（バー）：' + t.god + '（' + res.code + '型）― ' + t.title,
      subLine,
      '誕生星（36のデカン）：' + dec.shortLabel,
      '護符（カー）：' + am.name,
      'ヘカの呪文：' + t.spell,
      cal.title,
      '本日の吉凶：' + df.summary,
      '結果URL：' + state.shareUrl
    ].filter(Boolean).join('\n');
  }

  // ---------- 今日の星暦・36デカン誕生星検索 ----------
  function renderDaily() {
    var now = new Date();
    var e = egyptDate(now.getMonth() + 1, now.getDate());
    var dec = decanReading(now.getMonth() + 1, now.getDate());
    var mp = moonPhase(now);
    var fest = festivalInfo(e);
    var seasonGlyphs = ['water', 'herb', 'sun'];

    $('dModernDate').textContent = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日の星暦';
    if (e.epagomenal !== undefined) {
      var ep = D.EPAGOMENAL[e.epagomenal];
      $('dSeasonGlyph').textContent = icons('star');
      $('dEgyptDate').textContent = '年の終わりの五日・第' + (e.epagomenal + 1) + '日（' + ep.god + 'の誕生日）';
      $('dMonthFact').textContent = '12か月の外に置かれた神々の誕生の五日間。';
    } else {
      var se = D.SEASONS[e.season], mo = D.MONTHS[e.month];
      $('dSeasonGlyph').textContent = icons(seasonGlyphs[e.season]);
      $('dEgyptDate').textContent = se.name + '・' + mo.name + ' ' + e.day + '日 ― 第' + e.decan + 'の星';
      $('dMonthFact').textContent = mo.fact;
    }

    $('dMoon').textContent = '月齢 ' + mp.age + '・' + mp.label;
    $('dFestBadge').textContent = fest.badge;
    renderDecanCardInto($('dDecanBox'), dec);
    $('dFestTitle').textContent = fest.title;
    $('dFestDesc').textContent = fest.desc;

    var p = state.saved;
    var df = dailyFortune(now, p);
    $('dProfileNote').textContent = p
      ? (p.name + ' さん（守護神：' + TYPES[p.code].god + '・' + p.code + '型）専用の今日の吉凶暦')
      : '神殿の一般暦（守護神診断を受けるとあなた専用の暦に切り替わります）';

    var dayBox = $('dDay'); clear(dayBox);
    df.slots.forEach(function (s) {
      var d = el('div', s.good ? 'good' : 'bad');
      d.appendChild(el('strong', '', s.good ? '吉' : '凶'));
      d.appendChild(document.createTextNode(s.part));
      dayBox.appendChild(d);
    });
    $('dOracle').textContent = df.oracle;

    $('dResonance').hidden = !p;
    $('dGuestCta').hidden = !!p;
    if (p) {
      var t = TYPES[p.code], am = D.AMULETS[t.amulet];
      setPortrait($('dGodImg'), t);
      $('dGodHead').textContent = '守護神 ' + t.god + ' との響き合い';
      var goodCnt = df.slots.filter(function (s) { return s.good; }).length;
      var toneMsg = goodCnt === 3
        ? '朝・昼・夕すべて吉の追い風の日。' + t.god + 'の護符「' + am.name + '」を思い浮かべ、迷わず前へ進んで吉。'
        : goodCnt >= 2
          ? 'おおむね穏やかな流れの日。' + t.god + 'の力である「' + t.strength.split('、')[0] + '」を意識すると良き運を掴めます。'
          : '足元を固めるのに向いた日。' + t.god + 'の呪文 ' + t.spell + ' をひと声唱えてから動くと心が整います。';
      $('dGodMsg').textContent = toneMsg;
    }

    if (p && !$('lookupBirth').value) {
      $('lookupBirth').value = p.birth;
      renderDecanLookup();
    }
  }

  function renderDecanLookup() {
    var b = $('lookupBirth').value;
    var out = $('lookupDecanOut');
    if (!b || b < '1900-01-01' || b > $('lookupBirth').max) { out.hidden = true; return; }
    var parts = b.split('-');
    var dec = decanReading(+parts[1], +parts[2]);
    var cal = calendarReading(+parts[1], +parts[2]);
    out.className = 'decan-box';
    renderDecanCardInto(out, dec, cal.title + '（' + cal.fact + '）');
    out.hidden = false;
  }

  // ---------- オストラコン神託 ----------
  var oracleTimer = null;
  function buildOracleGods() {
    var sel = $('oracleGod'); clear(sel);
    TYPE_KEYS.forEach(function (k) {
      var t = TYPES[k];
      var o = el('option', '', t.god + ' ― ' + t.title);
      o.value = k;
      sel.appendChild(o);
    });
    sel.value = 'INTJ';
  }
  function syncOracleGod() {
    if (state.saved && TYPES[state.saved.code]) $('oracleGod').value = state.saved.code;
  }
  function runOracle() {
    var mode = document.querySelector('input[name=oracleMode]:checked').value;
    var godCode = $('oracleGod').value || 'INTJ';
    var t = TYPES[godCode];
    var q = $('oQuestion').value.trim();
    var ca = $('oChoiceA').value.trim(), cb = $('oChoiceB').value.trim();
    $('oErr').textContent = '';

    if (mode === 'yn' && !q) { $('oErr').textContent = '陶片に刻む問いを入力してください。'; return; }
    if (mode === 'ab' && (!ca || !cb)) { $('oErr').textContent = '陶片Aと陶片Bの両方を入力してください。'; return; }

    clearTimeout(oracleTimer);
    var vessel = $('barqueVessel'), row = $('ostracaRow');
    clear(row);
    setPortrait($('oGodImg'), t);
    $('oGodLabel').textContent = t.god + 'の聖船（' + t.title + '）';
    vessel.className = 'barque-vessel g swaying';

    var r = Math.random();
    var verdictText = '', verdictCls = 'good', msg = '', moveCls = 'go-yes', chosenEl = null;

    if (mode === 'yn') {
      var sh = el('div', 'ostracon');
      sh.appendChild(el('small', '', '陶片に刻まれた問い'));
      sh.appendChild(document.createTextNode(q));
      row.appendChild(sh);

      if (r < 0.48) {
        verdictText = '前進 ― 肯（よし）'; verdictCls = 'good'; moveCls = 'go-yes'; chosenEl = sh;
        msg = D.OSTRACON_TEXT.yes[Math.floor(Math.random() * D.OSTRACON_TEXT.yes.length)];
      } else if (r < 0.84) {
        verdictText = '後退 ― 否（控えよ）'; verdictCls = 'bad'; moveCls = 'go-no';
        msg = D.OSTRACON_TEXT.no[Math.floor(Math.random() * D.OSTRACON_TEXT.no.length)];
      } else {
        verdictText = '静止 ― 時を待て'; verdictCls = 'mid'; moveCls = 'go-wait';
        msg = D.OSTRACON_TEXT.wait[Math.floor(Math.random() * D.OSTRACON_TEXT.wait.length)];
      }
    } else {
      var shA = el('div', 'ostracon');
      shA.appendChild(el('small', '', '陶片 A'));
      shA.appendChild(document.createTextNode(ca));
      var shB = el('div', 'ostracon');
      shB.appendChild(el('small', '', '陶片 B'));
      shB.appendChild(document.createTextNode(cb));
      row.appendChild(shA); row.appendChild(shB);

      if (r < 0.43) {
        verdictText = '陶片 A へ進み出た'; verdictCls = 'good'; moveCls = 'go-a'; chosenEl = shA;
        msg = '「' + ca + '」―― ' + D.OSTRACON_TEXT.pick[Math.floor(Math.random() * D.OSTRACON_TEXT.pick.length)];
      } else if (r < 0.86) {
        verdictText = '陶片 B へ進み出た'; verdictCls = 'good'; moveCls = 'go-b'; chosenEl = shB;
        msg = '「' + cb + '」―― ' + D.OSTRACON_TEXT.pick[Math.floor(Math.random() * D.OSTRACON_TEXT.pick.length)];
      } else {
        verdictText = '静止 ― 二枚のあいだに留まる'; verdictCls = 'mid'; moveCls = 'go-wait';
        msg = D.OSTRACON_TEXT.tie[Math.floor(Math.random() * D.OSTRACON_TEXT.tie.length)];
      }
    }

    $('oVerdict').className = 'oracle-verdict mid';
    $('oVerdict').textContent = '神殿の担ぎ手が聖船を掲げています…';
    $('oMessage').textContent = '';
    $('oracleOut').hidden = false;
    play('chime');
    $('oracleOut').scrollIntoView({ behavior: 'smooth', block: 'start' });

    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    oracleTimer = setTimeout(function () {
      vessel.className = 'barque-vessel g ' + moveCls;
      if (chosenEl) chosenEl.classList.add('chosen');
      $('oVerdict').className = 'oracle-verdict ' + verdictCls;
      $('oVerdict').textContent = verdictText;
      $('oMessage').textContent = msg + '（' + t.god + 'の言葉：' + t.spell + '）';
      play('barque');
    }, reduced ? 40 : 540);
  }

  // ---------- 冥界十二時の占い（セネトの投げ棒） ----------
  var duat = { hour: 0, throws: 0, rolling: false };

  function buildDuatTrack() {
    var box = $('duatTrack'); clear(box);
    for (var h = 1; h <= 12; h++) {
      var dot = el('div', 'duat-dot', String(h));
      dot.id = 'duatDot' + h;
      dot.title = '第' + h + 'の時：' + D.DUAT_GATES[h - 1].name;
      box.appendChild(dot);
    }
  }
  function renderDuatTrack(cur) {
    for (var h = 1; h <= 12; h++) {
      var dot = $('duatDot' + h);
      dot.className = 'duat-dot' + (h === cur ? ' now' : (h < cur ? ' passed' : ''));
    }
  }
  function castDuat() {
    if (duat.rolling) return;
    duat.rolling = true;
    if (duat.hour >= 12) { duat.hour = 0; duat.throws = 0; }

    var faces = [0, 0, 0, 0].map(function () { return Math.random() < 0.5 ? 1 : 0; });
    var whites = faces.reduce(function (a, b) { return a + b; }, 0);
    var steps = whites === 0 ? 5 : whites;
    var cols = $('sticks').querySelectorAll('.stick-col');

    for (var i = 0; i < cols.length; i++) {
      var st = cols[i].querySelector('.stick');
      var lb = cols[i].querySelector('small');
      st.classList.remove('tossing', 'dark');
      void st.offsetWidth;
      st.classList.add('tossing');
      if (faces[i] === 0) { st.classList.add('dark'); lb.textContent = '裏'; }
      else { lb.textContent = '表'; }
    }
    play('cast');

    var nextHour;
    if (duat.throws === 0) {
      var pattern = (faces[0] << 3) | (faces[1] << 2) | (faces[2] << 1) | faces[3];
      nextHour = ((pattern + Math.floor(Math.random() * 12)) % 12) + 1;
    } else {
      nextHour = Math.min(12, duat.hour + steps);
    }
    duat.throws++;
    duat.hour = nextHour;

    setTimeout(function () {
      duat.rolling = false;
      var gate = D.DUAT_GATES[nextHour - 1];
      $('stickReadout').textContent = whites === 0
        ? '白い面 0本（すべて裏） ― セネト最大の「5」が出ました！'
        : '白い面 ' + whites + '本 ／ 暗い面 ' + (4 - whites) + '本 ― 「' + steps + '」の目が出ました';

      renderDuatTrack(nextHour);
      setMedal($('duatGlyph'), gate.glyph);
      $('duatHr').textContent = '冥界・第' + gate.hr + 'の時 / 全12時';
      $('duatName').textContent = gate.name;
      $('duatLuck').className = 'duat-luck ' + gate.tone;
      $('duatLuck').textContent = gate.luck;
      $('duatMotif').textContent = gate.motif;
      $('duatAdvice').textContent = gate.advice;

      if (nextHour === 12) {
        $('duatStepNote').textContent = '太陽船は長い夜を越え、暁の再生（第12の時）に到達しました。';
        $('castDuatBtn').textContent = '新たな夜の旅を始める';
        play('reveal');
      } else {
        $('duatStepNote').textContent = 'さらに投げ棒を振ると、出た目（1〜5）だけ太陽船を暁（第12の時）へ向けて進められます。';
        $('castDuatBtn').textContent = 'さらに投げて太陽船を進める';
      }
      $('resetDuatBtn').hidden = false;
      $('duatOut').hidden = false;
      $('duatOut').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 360);
  }
  function resetDuat() {
    duat.hour = 0; duat.throws = 0; duat.rolling = false;
    renderDuatTrack(0);
    var cols = $('sticks').querySelectorAll('.stick-col');
    for (var i = 0; i < cols.length; i++) {
      cols[i].querySelector('.stick').className = 'stick';
      cols[i].querySelector('small').textContent = '表';
    }
    $('stickReadout').textContent = '4本の投げ棒が静かに並んでいます';
    $('castDuatBtn').textContent = '投げ棒を振る';
    $('resetDuatBtn').hidden = true;
    $('duatOut').hidden = true;
  }

  // ---------- 相性占い ----------
  function buildPerson(box, key, title) {
    box.appendChild(el('h3', '', title));
    var l1 = el('label', '', '名前（任意）'); l1.setAttribute('for', key + 'Name');
    var name = el('input'); name.type = 'text'; name.id = key + 'Name'; name.maxLength = 20; name.autocomplete = 'off';
    name.placeholder = 'ひらがな・カタカナ・ローマ字';
    var l2 = el('label', '', '守護神'); l2.setAttribute('for', key + 'God');
    var sel = el('select', 'select-field'); sel.id = key + 'God';
    var o0 = el('option', '', 'わからない（四つの軸から選ぶ）'); o0.value = ''; sel.appendChild(o0);
    TYPE_KEYS.forEach(function (k) { var o = el('option', '', TYPES[k].god + '（' + k + '型）'); o.value = k; sel.appendChild(o); });
    var axesBox = el('div'); axesBox.id = key + 'Axes';
    AXES.forEach(function (ax, i) {
      var fs = el('fieldset', 'pills two');
      var lg = el('legend', 'sr-only', ax.sa + 'か' + ax.sb); fs.appendChild(lg);
      [[ax.a, ax.la], [ax.b, ax.lb]].forEach(function (p) {
        var lab = el('label'), inp = el('input'); inp.type = 'radio'; inp.name = key + 'ax' + i; inp.value = p[0];
        lab.appendChild(inp); lab.appendChild(el('span', '', p[1])); fs.appendChild(lab);
      });
      axesBox.appendChild(fs);
    });
    var pick = el('div', 'pick'); pick.id = key + 'Pick';
    function refresh() {
      axesBox.hidden = !!sel.value;
      clear(pick);
      var code = personCode(key);
      if (code) {
        var t = TYPES[code];
        pick.appendChild(portraitEl(t, 'xs'));
        pick.appendChild(document.createTextNode('守護神：' + t.god + '（' + code + '型・' + t.title + '）'));
      }
    }
    sel.addEventListener('change', refresh);
    axesBox.addEventListener('change', refresh);
    [l1, name, l2, sel, axesBox, pick].forEach(function (n) { box.appendChild(n); });
    refresh();
  }
  function personCode(key) {
    var v = $(key + 'God').value;
    if (v) return v;
    var code = '';
    for (var i = 0; i < 4; i++) {
      var c = document.querySelector('input[name=' + key + 'ax' + i + ']:checked');
      if (!c) return '';
      code += c.value;
    }
    return code;
  }
  function swapCompatPersons() {
    var nameA = $('pAName').value, nameB = $('pBName').value;
    var codeA = personCode('pA'), codeB = personCode('pB');
    $('pAName').value = nameB; $('pBName').value = nameA;
    $('pAGod').value = codeB; $('pBGod').value = codeA;
    $('pAGod').dispatchEvent(new Event('change'));
    $('pBGod').dispatchEvent(new Event('change'));
    play('tap');
    toast('一人目と二人目を入れ替えました');
  }
  function prefillCompat() {
    $('compatShareMsg').textContent = '';
    if (state.invite) {
      $('compatInviteBanner').hidden = false;
      var it = TYPES[state.invite.code];
      $('compatInviteText').textContent = (state.invite.name ? state.invite.name + ' さん（' : '相手の方（') + '守護神：' + it.god + '・' + state.invite.code + '型）からの招待です。二人目にあなたの守護神を選んで占ってみましょう。';
      $('pAGod').value = state.invite.code;
      $('pAName').value = state.invite.name || '';
      $('pAGod').dispatchEvent(new Event('change'));
      if (state.saved && !$('pBGod').value) {
        $('pBGod').value = state.saved.code;
        $('pBName').value = state.saved.name;
        $('pBGod').dispatchEvent(new Event('change'));
      }
      return;
    }
    $('compatInviteBanner').hidden = true;
    var code = state.lastCode || (state.saved && state.saved.code) || '';
    var nm = state.name || (state.saved && state.saved.name) || '';
    if (!code || $('pAGod').value || $('pAName').value) return;
    $('pAGod').value = code; $('pAName').value = nm;
    $('pAGod').dispatchEvent(new Event('change'));
  }
  function runCompat() {
    var ca = personCode('pA'), cb = personCode('pB');
    var na = readName($('pAName').value, false), nb = readName($('pBName').value, false);
    $('compatOut').hidden = true;
    if (na.err || nb.err) { $('cErr').textContent = na.err || nb.err; return; }
    if (!ca || !cb) { $('cErr').textContent = '二人とも、守護神を選ぶか、四つの軸をすべて選んでください。'; return; }
    $('cErr').textContent = '';
    var r = compatibility(ca, cb), ta = TYPES[ca], tb = TYPES[cb];

    var hero = $('cHero'); clear(hero);
    [[ta, ca, na.name], [tb, cb, nb.name]].forEach(function (p, i) {
      if (i === 1) { var x = el('span', 'g', icons('ankh')); x.style.cssText = 'font-size:28px;color:#d4b46c'; x.setAttribute('aria-hidden', 'true'); hero.appendChild(x); }
      var who = el('div', 'who');
      who.appendChild(portraitEl(p[0], 'sm'));
      who.appendChild(document.createTextNode(p[0].god));
      who.appendChild(el('small', '', (p[2] ? p[2] + ' さん・' : '') + p[1] + '型'));
      hero.appendChild(who);
    });
    $('cScore').textContent = r.score;
    $('cRank').textContent = r.rank;
    $('cBond').textContent = r.rel.label;
    $('cMyth').textContent = r.rel.text;
    $('cMythRead').textContent = r.read;
    var ax = $('cAxes'); clear(ax);
    r.axes.forEach(function (a) { ax.appendChild(el('dt', '', a.head)); ax.appendChild(el('dd', '', a.text)); });

    var both = na.roman && nb.roman;
    $('cNameCard').hidden = !both;
    if (both) {
      var carts = $('cCarts'); clear(carts);
      carts.appendChild(el('div', 'cartouche g', toGlyphs(na.roman)));
      carts.appendChild(el('div', 'cartouche g', toGlyphs(nb.roman)));
      var sa = nameCodes(na.roman), sb = nameCodes(nb.roman), shared = [];
      sa.forEach(function (c) { if (sb.indexOf(c) >= 0 && shared.indexOf(c) < 0) shared.push(c); });
      var note = $('cNameNote'); clear(note);
      if (shared.length) {
        note.appendChild(document.createTextNode('二人の名には、同じ文字が' + shared.length + '種類あります： '));
        var s = el('span', 'g', shared.map(gl).join(' ')); s.style.fontSize = '26px'; note.appendChild(s);
      } else {
        note.textContent = '二人の名に共通する文字はありません。互いに持たない音を補い合う名です。';
      }
    }

    var pairStr = (na.name ? na.name + '（' + ta.god + '）' : ta.god) + ' × ' + (nb.name ? nb.name + '（' + tb.god + '）' : tb.god);
    state.compatShareText = pairStr + ' の相性は ' + r.score + '%（' + r.rel.label + '）― ' + r.rank + '\n『ナイルの星詠』\n#ナイルの星詠 #古代エジプト占い';
    state.compatSummary = [
      '【ナイルの星詠 ― 相性占い】',
      pairStr,
      '相性：' + r.score + '% ― ' + r.rank,
      '神話での間柄：' + r.rel.label + '（' + r.rel.text + '）'
    ].join('\n');

    $('compatOut').hidden = false;
    play('reveal');
    $('compatOut').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- 夢占い（検索・タグ・絞り込み・悪夢祓いの儀式） ----------
  var dreamFilter = 'all', dreamSelected = -1;

  function renderDreams() {
    var list = $('dreamList'); clear(list);
    var rawQ = ($('dreamSearch').value || '').trim();
    $('dreamClearBtn').hidden = !rawQ;
    var q = normalizeKana(rawQ);
    var cats = [], matched = [];

    var tagBtns = $('dreamTags').querySelectorAll('button');
    for (var ti = 0; ti < tagBtns.length; ti++) {
      tagBtns[ti].classList.toggle('sel', rawQ === tagBtns[ti].getAttribute('data-tag'));
    }

    D.DREAMS.forEach(function (d, idx) {
      if (dreamFilter === 'good' && !d.good) return;
      if (dreamFilter === 'bad' && d.good) return;
      if (q) {
        var hay = normalizeKana([d.t, d.m, d.cat, d.pun || '', (d.tags || []).join(' ')].join(' '));
        if (hay.indexOf(q) < 0) return;
      }
      matched.push({ d: d, idx: idx });
      if (cats.indexOf(d.cat) < 0) cats.push(d.cat);
    });

    $('dreamCount').textContent = rawQ
      ? '「' + rawQ + '」に一致する夢：' + matched.length + '件'
      : '全' + D.DREAMS.length + '件中 ' + matched.length + '件を表示';

    if (!matched.length) {
      list.appendChild(el('p', 'note', '一致する夢が見つかりませんでした。別の言葉や上のモチーフタグで試してください。'));
      return;
    }

    cats.forEach(function (cat) {
      list.appendChild(el('h3', '', cat));
      var chips = el('div', 'chips');
      matched.forEach(function (item) {
        if (item.d.cat !== cat) return;
        var b = el('button', item.idx === dreamSelected ? 'sel' : '', item.d.t);
        b.type = 'button';
        b.addEventListener('click', function () { showDream(item.idx, b); });
        chips.appendChild(b);
      });
      list.appendChild(chips);
    });
  }

  function renderPurify(stepDone) {
    var stage = $('purifyStage'); clear(stage);
    D.PURIFY_STEPS.forEach(function (st, idx) {
      var isDone = idx < stepDone, isActive = idx === stepDone;
      var box = el('div', 'purify-step ' + (isDone ? 'done' : isActive ? 'active' : 'locked'));
      var head = el('div', 'purify-head');
      head.appendChild(el('span', 'g', icons(st.icon)));
      var txt = el('div');
      txt.appendChild(el('strong', '', '第' + (idx + 1) + 'の所作：' + st.btn + (isDone ? '（済）' : '')));
      txt.appendChild(el('div', 'note', isDone || isActive ? st.chant : st.note));
      head.appendChild(txt);
      box.appendChild(head);
      if (isActive) {
        var b = el('button', 'btn', st.btn);
        b.type = 'button';
        b.addEventListener('click', function () {
          play(idx === D.PURIFY_STEPS.length - 1 ? 'reveal' : 'purify');
          renderPurify(stepDone + 1);
        });
        box.appendChild(b);
      }
      stage.appendChild(box);
    });
    if (stepDone >= D.PURIFY_STEPS.length) {
      stage.appendChild(el('div', 'purify-done-banner', '悪夢は清められ、朝の光に封じられました。安心してお過ごしください。'));
    }
  }

  function showDream(i, btn) {
    dreamSelected = i;
    var d = D.DREAMS[i], out = $('dreamOut');
    var all = $('dreamList').querySelectorAll('button');
    for (var k = 0; k < all.length; k++) all[k].classList.remove('sel');
    if (btn) btn.classList.add('sel');
    clear(out);
    out.appendChild(el('div', 'verdict ' + (d.good ? 'good' : 'bad'), d.good ? '吉' : '凶'));
    out.appendChild(el('p', '', 'もし人が夢の中で「' + d.t + '」のを見たなら ― ' + (d.good ? '吉。' : '凶。') + d.m));
    if (d.pun) out.appendChild(el('p', 'note', '語呂合わせ：' + d.pun));
    $('purifyBox').hidden = d.good;
    if (!d.good) renderPurify(0);
    play('chime');
    $('dreamCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ---------- 護符づくり ----------
  var CHANT = {
    protect: '災いは我が前で結び目に絡め取られ、我に届かない。',
    health: '我が身はパピルスのごとく青く、日ごとに新しく伸びる。',
    love: '良きものは良き者のもとへ来る。我が心は開かれている。',
    success: '我が手に杖あり。為すべきことは、我が手で成る。',
    wisdom: '我は聞き、記し、忘れない。知恵は我が筆に宿る。',
    renew: '我は朝日とともに生まれ直す。昨日は我を縛らない。',
    stable: '我が柱は立てられた。風が吹いても、我は揺るがない。',
    wealth: '黄金は朽ちず、我が倉は満ちる。満ちたものを我は分かち合う。'
  };
  function buildWishes() {
    var box = $('wishList');
    D.WISHES.forEach(function (w, i) {
      var lab = el('label'), inp = el('input'); inp.type = 'radio'; inp.name = 'wish'; inp.value = w.id; if (i === 0) inp.checked = true;
      var sp = el('span');
      var sw = el('span', 'wish-swatch g', gl(w.glyph));
      sw.style.setProperty('--wc', w.color);
      sw.setAttribute('aria-hidden', 'true');
      var meta = el('span', 'wish-meta');
      meta.appendChild(el('strong', '', w.label));
      meta.appendChild(el('small', '', w.name));
      sp.appendChild(sw); sp.appendChild(meta);
      lab.appendChild(inp); lab.appendChild(sp); box.appendChild(lab);
    });
  }
  function runTalisman() {
    var n = readName($('tName').value, true);
    $('talismanOut').hidden = true;
    $('talismanSaveMsg').textContent = '';
    if (n.err) { $('tErr').textContent = n.err; return; }
    $('tErr').textContent = '';
    var id = document.querySelector('input[name=wish]:checked').value;
    var w = D.WISHES.filter(function (x) { return x.id === id; })[0];
    var topIcons = icons('wedjat shen wedjat');
    var mainGlyph = gl(w.glyph);
    var cartText = toGlyphs(n.roman);
    var formulaGlyphs = glyphs('S034 U028 S029');
    var chantText = '「' + n.name + 'の名はここに刻まれた。' + CHANT[w.id] + '」';

    $('tTitle').textContent = n.name + ' さんの護符 ― ' + w.name;
    $('tCard').style.setProperty('--tc', w.color);
    $('tTop').textContent = topIcons;
    $('tMain').textContent = mainGlyph;
    $('tCart').textContent = cartText;
    $('tFormula').textContent = formulaGlyphs;
    $('tDesc').textContent = w.desc;
    $('tColor').textContent = w.colorName;
    $('tChant').textContent = chantText;

    state.lastTalismanOpts = {
      name: n.name,
      roman: n.roman,
      wishId: w.id,
      wishLabel: w.label,
      wishName: w.name,
      color: w.color,
      topIcons: topIcons,
      mainGlyph: mainGlyph,
      cartouche: cartText,
      formulaGlyphs: formulaGlyphs,
      chant: chantText
    };

    $('talismanOut').hidden = false;
    play('reveal');
    $('talismanOut').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- 神々の図鑑 ----------
  function buildGods(filterQuery) {
    var list = $('godList'); clear(list);
    var q = normalizeKana((filterQuery || '').trim());
    var count = 0;

    TYPE_KEYS.forEach(function (k) {
      var t = TYPES[k];
      if (q) {
        var hay = normalizeKana([t.god, k, t.title, t.symbol, t.center, t.desc, t.shadow].join(' '));
        if (hay.indexOf(q) < 0) return;
      }
      count++;
      var det = el('details'), sum = el('summary');
      sum.appendChild(portraitEl(t, 'sm'));
      var nm = el('span', 'nm');
      nm.appendChild(document.createTextNode(t.god + ' '));
      nm.appendChild(el('span', 'g god-sum-glyph', glyphs(t.glyph)));
      nm.appendChild(el('small', '', t.title + '・' + k + '型'));
      sum.appendChild(nm); det.appendChild(sum);
      var body = el('div', 'body'), dl = el('dl');

      var intro = el('div', 'god-intro');
      intro.appendChild(portraitEl(t, 'md'));
      var cut = t.desc.indexOf('あなたは');
      intro.appendChild(el('p', '', cut > 0 ? t.desc.slice(0, cut) : t.desc));
      body.appendChild(intro);

      function row(a, b) { dl.appendChild(el('dt', '', a)); dl.appendChild(el('dd', '', b)); }
      row('象徴', t.symbol);
      row('信仰の中心地', t.center);
      row('このタイプの人', cut > 0 ? t.desc.slice(cut) : '');
      row('護符', D.AMULETS[t.amulet].name);
      row('影（シュト）の兆し', t.shadow);
      row('相性のよい守護神', TYPES[t.match].god + '（' + t.match + '型）');
      var rels = [];
      D.RELATIONS.forEach(function (r) {
        if (r[0] === t.id) rels.push(TYPES[BY_ID[r[1]]].god + '（' + r[2] + '）');
        else if (r[1] === t.id) rels.push(TYPES[BY_ID[r[0]]].god + '（' + r[2] + '）');
      });
      if (rels.length) row('神話でのつながり', rels.join('、'));
      body.appendChild(dl);

      var cb = el('button', 'god-compat-btn', t.god + ' との相性を占う →');
      cb.type = 'button';
      cb.addEventListener('click', function () {
        state.invite = null;
        $('pBGod').value = k;
        $('pBName').value = '';
        $('pBGod').dispatchEvent(new Event('change'));
        play('tap');
        show('s-compat');
      });
      body.appendChild(cb);
      det.appendChild(body);
      list.appendChild(det);
    });

    if (!count) {
      list.appendChild(el('p', 'note', '一致する神が見つかりませんでした。別の言葉で試してください。'));
    }
  }

  // ---------- 初期化 ----------
  var gls = document.querySelectorAll('[data-g]');
  for (var i = 0; i < gls.length; i++) gls[i].textContent = icons(gls[i].getAttribute('data-g'));
  $('svgHeartGlyph').textContent = icons('heart');
  $('svgFeatherGlyph').textContent = icons('feather');

  var gos = document.querySelectorAll('[data-go]');
  for (var j = 0; j < gos.length; j++) {
    gos[j].addEventListener('click', function () {
      play('tap');
      if (this.getAttribute('data-go') === 's-home') state.invite = null;
      show(this.getAttribute('data-go'));
    });
  }

  $('quickNavInner').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-nav]') : null;
    if (!b) return;
    var target = b.getAttribute('data-nav');
    play('tap');
    if (target === 's-home') { state.invite = null; show('s-home'); return; }
    if (target === 's-start' && state.saved) {
      renderResult({ code: state.saved.code, ratios: state.saved.ratios, isA: state.saved.isA, sub: state.saved.sub }, state.saved, false);
      show('s-result');
      return;
    }
    show(target);
  });

  $('homeBrandBtn').addEventListener('click', function () {
    if (state.curScreen === 's-home') return;
    play('tap');
    state.invite = null;
    show('s-home');
  });

  var today = new Date();
  var maxDate = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
  $('birth').max = maxDate;
  $('lookupBirth').max = maxDate;

  buildPerson($('pA'), 'pA', '一人目');
  buildPerson($('pB'), 'pB', '二人目');
  buildOracleGods();
  buildDuatTrack();
  renderDreams();
  buildWishes();
  buildGods('');
  setupWeighButton();

  state.saved = loadProfile();
  if (state.saved) {
    state.name = state.saved.name;
    state.roman = state.saved.roman;
    state.birth = state.saved.birth;
    state.lastCode = state.saved.code;
    $('name').value = state.saved.name;
    $('birth').value = state.saved.birth;
  }
  updateQuickNavLabels();
  renderHomeTicker();
  renderSavedBanner();

  // モーダル操作
  $('imgModalClose').addEventListener('click', closeImgModal);
  $('imgModalCloseBtn').addEventListener('click', closeImgModal);
  $('imgModal').addEventListener('click', function (e) { if (e.target === this) closeImgModal(); });
  $('imgModalDownload').addEventListener('click', function () {
    if (!modalState.preview || !EX) return;
    EX.saveCanvas(modalState.preview.canvas, modalState.preview.filename).then(function (r) {
      toast(r.ok ? 'PNG画像を保存しました' : '画像の保存に失敗しました');
      if (modalState.onSaved) modalState.onSaved(r.ok);
      play('chime');
    });
  });

  document.addEventListener('keydown', function (e) {
    if (!$('imgModal').hidden && e.key === 'Escape') { closeImgModal(); return; }
    if (state.curScreen !== 's-quiz') return;
    var tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    var map = { '1': 2, '2': 1, '3': 0, '4': -1, '5': -2 };
    if (map[e.key] !== undefined) { e.preventDefault(); answer(map[e.key]); }
    else if ((e.key === 'ArrowLeft' || e.key === 'Backspace') && state.idx > 0) {
      e.preventDefault(); state.idx--; renderQuestion(true);
    }
  });

  // 目次イベント
  $('resumeResultBtn').addEventListener('click', function () {
    if (!state.saved) return;
    play('chime');
    renderResult({ code: state.saved.code, ratios: state.saved.ratios, isA: state.saved.isA, sub: state.saved.sub }, state.saved, false);
    show('s-result');
  });
  $('clearProfileBtn').addEventListener('click', function () {
    if (!clearConfirmArmed) {
      clearConfirmArmed = true;
      this.textContent = '本当に消去？';
      clearTimeout(clearConfirmTimer);
      clearConfirmTimer = setTimeout(function () {
        clearConfirmArmed = false;
        $('clearProfileBtn').textContent = '消去';
      }, 4000);
      return;
    }
    clearConfirmArmed = false;
    clearProfile();
    $('name').value = '';
    $('birth').value = '';
    toast('この端末の記録を消しました');
  });

  // 診断開始・質問イベント
  $('name').addEventListener('input', updateLiveStartName);
  $('birth').addEventListener('change', updateLiveStartBirth);
  $('birth').addEventListener('input', updateLiveStartBirth);
  $('lookupBirth').addEventListener('change', renderDecanLookup);
  $('lookupBirth').addEventListener('input', renderDecanLookup);

  $('startBtn').addEventListener('click', function () {
    var n = readName($('name').value, true), birth = $('birth').value;
    if (n.err) { $('err').textContent = n.err; return; }
    if (!birth) { $('err').textContent = '生年月日を入力してください。'; return; }
    if (birth > $('birth').max || birth < '1900-01-01') { $('err').textContent = '生年月日を正しく入力してください。'; return; }
    $('err').textContent = '';
    var mode = document.querySelector('input[name=mode]:checked');
    state.name = n.name; state.roman = n.roman; state.birth = birth;
    state.qs = D.QUESTIONS.slice(0, mode ? +mode.value : 12);
    state.answers = []; state.idx = 0;
    renderQuestion(false);
    show('s-quiz');
  });
  $('scale5').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (b) answer(+b.getAttribute('data-v'));
  });
  $('backBtn').addEventListener('click', function () { if (state.idx > 0) { state.idx--; renderQuestion(true); } });
  $('quitQuizBtn').addEventListener('click', function () { play('tap'); show('s-home'); });

  // 結果画面：共有結果からの相性遷移・PNG・X・LINE・結果URL・相性招待・コピー
  $('sharedToCompatBtn').addEventListener('click', function () {
    if (!state.viewingProfile) return;
    state.invite = { code: state.viewingProfile.code, name: state.viewingProfile.name };
    play('tap');
    show('s-compat');
  });
  $('saveGodImgBtn').addEventListener('click', function () {
    if (!state.lastCardOpts || !EX) return;
    var btn = $('saveGodImgBtn');
    btn.disabled = true;
    EX.renderGodCardPreview(state.lastCardOpts).then(function (preview) {
      btn.disabled = false;
      play('chime');
      openImgModal('守護神カード（PNG）', preview, function (ok) {
        $('resultShareMsg').textContent = ok ? '守護神カード（PNG）を保存しました。' : '画像の保存に失敗しました。';
      });
    });
  });
  $('shareXBtn').addEventListener('click', function () {
    if (!state.shareUrl) return;
    play('tap');
    openShareX(state.shareText, state.shareUrl);
  });
  $('shareLineBtn').addEventListener('click', function () {
    if (!state.shareUrl) return;
    play('tap');
    openShareLine(state.shareText, state.shareUrl);
  });
  $('copyResultUrlBtn').addEventListener('click', function () {
    if (!state.shareUrl) return;
    copyText(state.shareUrl).then(function (ok) {
      var msg = ok ? '同じ結果を再現できるURLをコピーしました。' : 'URLをコピーできませんでした。';
      $('resultShareMsg').textContent = msg;
      toast(ok ? '結果再現URLをコピーしました' : 'コピーできませんでした');
      play('tap');
    });
  });
  $('inviteCompatBtn').addEventListener('click', function () {
    var prof = state.viewingProfile;
    if (!prof) return;
    var url = buildInviteUrl(prof.code, prof.name);
    copyText(url).then(function (ok) {
      var msg = ok ? '相性占いの招待リンクをコピーしました。' : '招待リンクをコピーできませんでした。';
      $('resultShareMsg').textContent = msg;
      toast(ok ? '相性招待リンクをコピーしました' : 'コピーできませんでした');
      play('tap');
    });
  });
  $('copyBtn').addEventListener('click', function () {
    copyText(state.summary).then(function (ok) {
      var msg = ok ? '診断結果のテキストをコピーしました。' : 'コピーできませんでした。';
      $('resultShareMsg').textContent = msg;
      toast(ok ? '結果をコピーしました' : 'コピーできませんでした');
      play('tap');
    });
  });

  // 相性画面
  $('compatBtn').addEventListener('click', runCompat);
  $('swapCompatBtn').addEventListener('click', swapCompatPersons);
  $('compatShareSelfBtn').addEventListener('click', function () {
    var ca = personCode('pA');
    var na = readName($('pAName').value, false);
    if (na.err) { $('cErr').textContent = na.err; return; }
    if (!ca) { $('cErr').textContent = '招待リンクを作るには、一人目の守護神を選んでください。'; return; }
    $('cErr').textContent = '';
    var url = buildInviteUrl(ca, na.name);
    copyText(url).then(function (ok) {
      var msg = ok ? '招待リンクをコピーしました。相手に送ると一人目が入力された状態で開きます。' : 'コピーできませんでした。';
      $('compatShareMsg').textContent = msg;
      toast(ok ? '招待リンクをコピーしました' : 'コピーできませんでした');
      play('tap');
    });
  });
  $('shareCompatXBtn').addEventListener('click', function () {
    if (!state.compatShareText) return;
    play('tap');
    openShareX(state.compatShareText, baseUrl());
  });
  $('shareCompatLineBtn').addEventListener('click', function () {
    if (!state.compatShareText) return;
    play('tap');
    openShareLine(state.compatShareText, baseUrl());
  });
  $('copyCompatBtn').addEventListener('click', function () {
    if (!state.compatSummary) return;
    copyText(state.compatSummary).then(function (ok) {
      toast(ok ? '相性占いの結果をコピーしました' : 'コピーできませんでした');
      play('tap');
    });
  });

  // オストラコン神託
  var oModes = document.querySelectorAll('input[name=oracleMode]');
  for (var m = 0; m < oModes.length; m++) {
    oModes[m].addEventListener('change', function () {
      var isYN = this.value === 'yn';
      $('oModeYN').hidden = !isYN;
      $('oModeAB').hidden = isYN;
      $('oErr').textContent = '';
    });
  }
  $('oExamplesYN').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-q]') : null;
    if (!b) return;
    $('oQuestion').value = b.getAttribute('data-q');
    $('oErr').textContent = '';
    play('tap');
  });
  $('oExamplesAB').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-a]') : null;
    if (!b) return;
    $('oChoiceA').value = b.getAttribute('data-a');
    $('oChoiceB').value = b.getAttribute('data-b');
    $('oErr').textContent = '';
    play('tap');
  });
  $('oracleBtn').addEventListener('click', runOracle);
  $('oracleRetryBtn').addEventListener('click', function () {
    $('oracleOut').hidden = true;
    $('oQuestion').value = '';
    $('oChoiceA').value = '';
    $('oChoiceB').value = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // 冥界十二時の占い
  $('castDuatBtn').addEventListener('click', castDuat);
  $('resetDuatBtn').addEventListener('click', function () { play('tap'); resetDuat(); });

  // 夢占い
  $('dreamSearch').addEventListener('input', renderDreams);
  $('dreamClearBtn').addEventListener('click', function () {
    $('dreamSearch').value = '';
    renderDreams();
    $('dreamSearch').focus();
  });
  $('dreamTags').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-tag]') : null;
    if (!b) return;
    var tag = b.getAttribute('data-tag');
    $('dreamSearch').value = $('dreamSearch').value.trim() === tag ? '' : tag;
    play('tap');
    renderDreams();
  });
  $('dreamFilter').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b) return;
    dreamFilter = b.getAttribute('data-f');
    var all = $('dreamFilter').querySelectorAll('button');
    for (var k = 0; k < all.length; k++) all[k].classList.toggle('sel', all[k] === b);
    play('tap');
    renderDreams();
  });

  // 護符づくり
  $('tName').addEventListener('input', updateLiveTalismanName);
  $('talismanBtn').addEventListener('click', runTalisman);
  $('saveTalismanImgBtn').addEventListener('click', function () {
    if (!state.lastTalismanOpts || !EX) return;
    var btn = $('saveTalismanImgBtn');
    btn.disabled = true;
    EX.renderTalismanPreview(state.lastTalismanOpts).then(function (preview) {
      btn.disabled = false;
      play('chime');
      openImgModal('あなたの護符（PNG）', preview, function (ok) {
        $('talismanSaveMsg').textContent = ok ? '護符の画像（PNG）を保存しました。' : '画像の保存に失敗しました。';
      });
    });
  });

  // 図鑑
  $('godSearch').addEventListener('input', function () { buildGods(this.value); });
  var godsAllOpen = false;
  $('godToggleAllBtn').addEventListener('click', function () {
    godsAllOpen = !godsAllOpen;
    var dets = $('godList').querySelectorAll('details');
    for (var d = 0; d < dets.length; d++) dets[d].open = godsAllOpen;
    this.textContent = godsAllOpen ? 'すべて閉じる' : 'すべて開く';
    play('tap');
  });

  // URLルート適用（結果再現URL #r=... / 相性招待URL #compat=...）
  function applyUrlRoute() {
    var shared = parseResultFromUrl();
    if (shared) {
      renderResult(shared.res, shared.profile, true);
      show('s-result');
      return;
    }
    var inv = parseInviteFromUrl();
    if (inv) {
      state.invite = inv;
      show('s-compat');
    }
  }
  applyUrlRoute();
  window.addEventListener('hashchange', applyUrlRoute);

  window.__egypt = {
    toRoman: toRoman, toGlyphs: toGlyphs, nameCodes: nameCodes, nameBreakdown: nameBreakdown,
    computeType: computeType, compatibility: compatibility, relationOf: relationOf,
    egyptDate: egyptDate, calendarReading: calendarReading, decanReading: decanReading,
    moonPhase: moonPhase, festivalInfo: festivalInfo, dailyFortune: dailyFortune,
    buildResultUrl: buildResultUrl, parseResultFromUrl: parseResultFromUrl,
    buildInviteUrl: buildInviteUrl, gl: gl, state: state
  };
})();
