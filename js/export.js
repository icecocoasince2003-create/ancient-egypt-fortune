/* ナイルの星詠 ― 守護神カード・護符のPNG書き出し（Canvas） */
window.EGYPT_EXPORT = (function () {
  'use strict';

  var SERIF = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif';
  var GLYPH = '"EgyptGlyph", "Noto Sans Egyptian Hieroglyphs", "Segoe UI Historic", sans-serif';

  function ensureFont() {
    if (!document.fonts) return Promise.resolve();
    var p;
    try {
      p = Promise.all([
        document.fonts.ready,
        document.fonts.load('400 96px "EgyptGlyph"')
      ]);
    } catch (e) {
      p = document.fonts.ready;
    }
    return p.catch(function () {});
  }

  function roundRect(ctx, x, y, w, h, r) {
    var rad = typeof r === 'number' ? [r, r, r, r] : r;
    ctx.beginPath();
    ctx.moveTo(x + rad[0], y);
    ctx.lineTo(x + w - rad[1], y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad[1]);
    ctx.lineTo(x + w, y + h - rad[2]);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad[2], y + h);
    ctx.lineTo(x + rad[3], y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad[3]);
    ctx.lineTo(x, y + rad[0]);
    ctx.quadraticCurveTo(x, y, x + rad[0], y);
    ctx.closePath();
  }

  function wrapText(ctx, text, maxW) {
    var lines = [], cur = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (ch === '\n') { lines.push(cur); cur = ''; continue; }
      var test = cur + ch;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = ch;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawStarsBg(ctx, w, h, seed) {
    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#080d22');
    grad.addColorStop(0.55, '#131b40');
    grad.addColorStop(1, '#261a1a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    var glow = ctx.createRadialGradient(w / 2, h * 0.24, 10, w / 2, h * 0.24, w * 0.58);
    glow.addColorStop(0, 'rgba(226,184,74,0.22)');
    glow.addColorStop(1, 'rgba(226,184,74,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    var s = seed || 17;
    function rnd() {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    for (var i = 0; i < 150; i++) {
      var x = rnd() * w, y = rnd() * h * 0.85, r = rnd() * 2.1 + 0.5;
      ctx.fillStyle = 'rgba(243,220,154,' + (0.2 + rnd() * 0.65).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPapyrusGrain(ctx, x, y, w, h) {
    ctx.save();
    ctx.strokeStyle = 'rgba(130,92,32,0.065)';
    ctx.lineWidth = 1;
    for (var py = y + 8; py < y + h; py += 14) {
      ctx.beginPath();
      ctx.moveTo(x + 6, py);
      ctx.lineTo(x + w - 6, py);
      ctx.stroke();
    }
    for (var px = x + 12; px < x + w; px += 22) {
      ctx.beginPath();
      ctx.moveTo(px, y + 6);
      ctx.lineTo(px, y + h - 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCartouche(ctx, cx, cy, glyphStr, borderColor, maxW) {
    var fontSize = 54;
    ctx.font = '400 ' + fontSize + 'px ' + GLYPH;
    var tw = ctx.measureText(glyphStr).width;
    while (tw > maxW - 84 && fontSize > 26) {
      fontSize -= 4;
      ctx.font = '400 ' + fontSize + 'px ' + GLYPH;
      tw = ctx.measureText(glyphStr).width;
    }
    var boxW = Math.max(200, Math.min(maxW, tw + 78));
    var boxH = Math.max(76, fontSize + 32);
    var x = cx - boxW / 2 - 8;
    var y = cy - boxH / 2;

    ctx.save();
    roundRect(ctx, x, y, boxW, boxH, boxH / 2);
    ctx.fillStyle = 'rgba(255,250,232,0.78)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    // カルトゥーシュ右端の縦線（結び目）
    ctx.beginPath();
    ctx.moveTo(x + boxW + 12, y + boxH * 0.12);
    ctx.lineTo(x + boxW + 12, y + boxH * 0.88);
    ctx.lineWidth = 6;
    ctx.strokeStyle = borderColor;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.fillStyle = '#2c1f0e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '400 ' + fontSize + 'px ' + GLYPH;
    ctx.fillText(glyphStr, x + boxW / 2, cy + 2);
    ctx.restore();
    return boxH;
  }

  function saveCanvas(canvas, filename) {
    return new Promise(function (resolve) {
      function fallback() {
        try {
          var url = canvas.toDataURL('image/png');
          triggerDownload(url, filename);
          resolve({ ok: true, filename: filename });
        } catch (e) {
          resolve({ ok: false });
        }
      }
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (!blob) { fallback(); return; }
          var url = URL.createObjectURL(blob);
          triggerDownload(url, filename);
          setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
          resolve({ ok: true, filename: filename });
        }, 'image/png');
      } else {
        fallback();
      }
    });
  }

  function triggerDownload(url, filename) {
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // ---------- 1. 守護神カード PNG ----------
  function renderGodCardCanvas(opts) {
    var W = 1080, H = 1350;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');

    drawStarsBg(ctx, W, H, 42);

    // 外枠
    roundRect(ctx, 32, 32, W - 64, H - 64, 18);
    ctx.strokeStyle = 'rgba(226,184,74,0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();
    roundRect(ctx, 44, 44, W - 88, H - 88, 12);
    ctx.strokeStyle = 'rgba(226,184,74,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // ヘッダー
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#c9c3ab';
    ctx.font = '400 24px ' + SERIF;
    ctx.fillText('ナイルの星詠 ― 古代エジプト占術の書', W / 2, 94);

    ctx.fillStyle = '#7fe0d2';
    ctx.font = '700 28px ' + SERIF;
    ctx.fillText(opts.code + ' 型  ・  ' + opts.name + ' の守護神', W / 2, 138);

    // 後光の放射
    var mx = W / 2, my = 315;
    ctx.save();
    ctx.translate(mx, my);
    for (var i = 0; i < 20; i++) {
      ctx.rotate((Math.PI * 2) / 20);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 210, -0.06, 0.06);
      ctx.closePath();
      ctx.fillStyle = 'rgba(226,184,74,0.13)';
      ctx.fill();
    }
    ctx.restore();

    // メダル本体
    var mg = ctx.createRadialGradient(mx, my - 24, 16, mx, my, 132);
    mg.addColorStop(0, '#304190');
    mg.addColorStop(1, '#121a40');
    ctx.beginPath();
    ctx.arc(mx, my, 132, 0, Math.PI * 2);
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#e2b84a';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(mx, my, 144, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(226,184,74,0.55)';
    ctx.stroke();

    // 守護神ヒエログリフ
    var gCount = opts.glyphCount || 1;
    var gSize = gCount >= 3 ? 72 : gCount === 2 ? 98 : 154;
    ctx.fillStyle = '#f3dc9a';
    ctx.font = '400 ' + gSize + 'px ' + GLYPH;
    ctx.fillText(opts.glyphText, mx, my + 8);

    // 神名・肩書
    ctx.fillStyle = '#f3dc9a';
    ctx.font = '700 62px ' + SERIF;
    ctx.fillText(opts.god, W / 2, 502);

    ctx.fillStyle = '#d8d0b8';
    ctx.font = '400 26px ' + SERIF;
    ctx.fillText(opts.title, W / 2, 550);

    if (opts.subLabel) {
      ctx.fillStyle = '#7fe0d2';
      ctx.font = '400 22px ' + SERIF;
      ctx.fillText('副守護神：' + opts.subLabel, W / 2, 588);
    }

    // パピルスパネル
    var px = 76, py = 620, pw = W - 152, ph = 646;
    roundRect(ctx, px, py, pw, ph, 14);
    var pg = ctx.createLinearGradient(0, py, 0, py + ph);
    pg.addColorStop(0, '#f0e2bc');
    pg.addColorStop(1, '#dcc68f');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#b49a5c';
    ctx.stroke();

    ctx.save();
    roundRect(ctx, px, py, pw, ph, 14);
    ctx.clip();
    drawPapyrusGrain(ctx, px, py, pw, ph);
    ctx.restore();

    // 真の名（レン）カルトゥーシュ
    ctx.fillStyle = '#9c2f1b';
    ctx.font = '700 22px ' + SERIF;
    ctx.fillText('真の名（レン）のカルトゥーシュ', W / 2, py + 38);
    drawCartouche(ctx, W / 2, py + 104, opts.cartouche, '#2c1f0e', pw - 120);

    // 四つの軸バー（イブ）
    var axTop = py + 178;
    var barX = px + 60, barW = pw - 120;
    (opts.axes || []).forEach(function (a, idx) {
      var y = axTop + idx * 50;
      ctx.font = '700 20px ' + SERIF;
      ctx.textAlign = 'left';
      ctx.fillStyle = a.isA ? '#2c1f0e' : '#7a6542';
      ctx.fillText(a.la + ' ' + a.pa + '%', barX, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = a.isA ? '#7a6542' : '#2c1f0e';
      ctx.fillText((100 - a.pa) + '% ' + a.lb, barX + barW, y);

      var by = y + 16, bh = 12;
      roundRect(ctx, barX, by, barW, bh, 6);
      ctx.fillStyle = '#fbf4de';
      ctx.fill();
      ctx.strokeStyle = '#b49a5c';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      var wA = Math.max(0, Math.min(barW, barW * (a.pa / 100)));
      ctx.save();
      roundRect(ctx, barX, by, barW, bh, 6);
      ctx.clip();
      ctx.fillStyle = '#b98a25';
      ctx.fillRect(barX, by, wA, bh);
      ctx.fillStyle = 'rgba(23,118,110,0.8)';
      ctx.fillRect(barX + wA, by, barW - wA, bh);
      ctx.restore();
    });

    // ヘカの呪文
    var spY = py + 392;
    roundRect(ctx, px + 46, spY, pw - 92, 114, 10);
    ctx.fillStyle = 'rgba(255,250,232,0.6)';
    ctx.fill();
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#9c2f1b';
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#9c2f1b';
    ctx.font = '700 20px ' + SERIF;
    ctx.fillText('ヘカの呪文', W / 2, spY + 26);

    ctx.fillStyle = '#2c1f0e';
    ctx.font = '700 26px ' + SERIF;
    var spLines = wrapText(ctx, opts.spell, pw - 150).slice(0, 2);
    spLines.forEach(function (ln, idx) {
      var ly = spLines.length === 1 ? spY + 72 : spY + 58 + idx * 34;
      ctx.fillText(ln, W / 2, ly);
    });

    // 護符・生まれの暦
    var infoY = py + 544;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2c1f0e';
    ctx.font = '700 23px ' + SERIF;
    ctx.fillText('護符：' + opts.amuletName, W / 2, infoY);

    ctx.fillStyle = '#6a5636';
    ctx.font = '400 21px ' + SERIF;
    var calLines = wrapText(ctx, opts.calTitle, pw - 100).slice(0, 2);
    calLines.forEach(function (ln, idx) {
      ctx.fillText(ln, W / 2, infoY + 38 + idx * 30);
    });

    // フッター
    ctx.fillStyle = '#a9a58f';
    ctx.font = '400 20px ' + SERIF;
    ctx.fillText('レン・イブ・バー・カー・シュト ― 魂の記録', W / 2, H - 56);

    return cv;
  }

  // ---------- 2. 護符（アミュレット）PNG ----------
  function renderTalismanCanvas(opts) {
    var W = 1080, H = 1350;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');

    drawStarsBg(ctx, W, H, 99);

    // 聖碑（ステラ）のアーチ型フレーム
    var sx = 120, sy = 76, sw = W - 240, sh = H - 180;
    var archR = sw / 2;
    function stelePath(pad) {
      var x = sx + pad, y = sy + pad, w = sw - pad * 2, h = sh - pad * 2, r = w / 2;
      ctx.beginPath();
      ctx.arc(x + r, y + r, r, Math.PI, 0, false);
      ctx.lineTo(x + w, y + h - 22);
      ctx.quadraticCurveTo(x + w, y + h, x + w - 22, y + h);
      ctx.lineTo(x + 22, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - 22);
      ctx.closePath();
    }

    // パピルス塗り
    stelePath(0);
    var pg = ctx.createLinearGradient(0, sy, 0, sy + sh);
    pg.addColorStop(0, '#f3e7c4');
    pg.addColorStop(1, '#dac38b');
    ctx.fillStyle = pg;
    ctx.fill();

    // 繊維テクスチャ
    ctx.save();
    stelePath(0);
    ctx.clip();
    drawPapyrusGrain(ctx, sx, sy, sw, sh);
    ctx.restore();

    // 二重の聖色ボーダー
    stelePath(0);
    ctx.lineWidth = 12;
    ctx.strokeStyle = opts.color;
    ctx.stroke();
    stelePath(18);
    ctx.lineWidth = 4;
    ctx.strokeStyle = opts.color;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 上部アイコン（ウジャト・シェン・ウジャト）
    ctx.fillStyle = opts.color;
    ctx.font = '400 72px ' + GLYPH;
    ctx.fillText(opts.topIcons, W / 2, sy + 165);

    // 願いのラベル
    ctx.fillStyle = '#6a5636';
    ctx.font = '700 26px ' + SERIF;
    ctx.fillText(opts.wishLabel + ' の護符', W / 2, sy + 240);

    // 主護符の巨大グリフ
    ctx.save();
    ctx.shadowColor = 'rgba(226,184,74,0.45)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = opts.color;
    ctx.font = '400 250px ' + GLYPH;
    ctx.fillText(opts.mainGlyph, W / 2, sy + 430);
    ctx.restore();

    // 護符名称
    ctx.fillStyle = '#2c1f0e';
    ctx.font = '700 38px ' + SERIF;
    ctx.fillText(opts.wishName, W / 2, sy + 595);

    // 名のカルトゥーシュ
    drawCartouche(ctx, W / 2, sy + 700, opts.cartouche, opts.color, sw - 160);

    ctx.fillStyle = '#6a5636';
    ctx.font = '400 24px ' + SERIF;
    ctx.fillText(opts.name + ' の真の名（レン）', W / 2, sy + 772);

    // アンク・ウジャ・セネブ
    ctx.fillStyle = opts.color;
    ctx.font = '400 74px ' + GLYPH;
    ctx.fillText(opts.formulaGlyphs, W / 2, sy + 862);
    ctx.fillStyle = '#6a5636';
    ctx.font = '400 22px ' + SERIF;
    ctx.fillText('アンク・ウジャ・セネブ（生命・繁栄・健康）', W / 2, sy + 924);

    // 唱え言葉
    var bx = sx + 70, by = sy + 964, bw = sw - 140, bh = 162;
    roundRect(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = 'rgba(255,250,232,0.65)';
    ctx.fill();
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = opts.color;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#2c1f0e';
    ctx.font = '700 26px ' + SERIF;
    var lines = wrapText(ctx, opts.chant, bw - 56).slice(0, 4);
    var startY = by + bh / 2 - ((lines.length - 1) * 34) / 2;
    lines.forEach(function (ln, idx) {
      ctx.fillText(ln, W / 2, startY + idx * 34);
    });

    // 下部タイトル
    ctx.fillStyle = '#c9c3ab';
    ctx.font = '400 22px ' + SERIF;
    ctx.fillText('ナイルの星詠 ― ヘカの書', W / 2, H - 52);

    return cv;
  }

  function safeSlug(roman) {
    return (roman || 'egypt').replace(/[^a-z0-9_-]/gi, '') || 'egypt';
  }

  function renderGodCardPreview(opts) {
    return ensureFont().then(function () {
      var cv = renderGodCardCanvas(opts);
      return {
        canvas: cv,
        dataUrl: cv.toDataURL('image/png'),
        filename: 'egypt-guardian-' + opts.code.toLowerCase() + '-' + safeSlug(opts.roman) + '.png'
      };
    });
  }

  function renderTalismanPreview(opts) {
    return ensureFont().then(function () {
      var cv = renderTalismanCanvas(opts);
      return {
        canvas: cv,
        dataUrl: cv.toDataURL('image/png'),
        filename: 'egypt-talisman-' + opts.wishId + '-' + safeSlug(opts.roman) + '.png'
      };
    });
  }

  function downloadGodCard(opts) {
    return renderGodCardPreview(opts).then(function (r) {
      return saveCanvas(r.canvas, r.filename);
    });
  }

  function downloadTalisman(opts) {
    return renderTalismanPreview(opts).then(function (r) {
      return saveCanvas(r.canvas, r.filename);
    });
  }

  return {
    downloadGodCard: downloadGodCard,
    downloadTalisman: downloadTalisman,
    renderGodCardPreview: renderGodCardPreview,
    renderTalismanPreview: renderTalismanPreview,
    saveCanvas: saveCanvas,
    renderGodCardCanvas: renderGodCardCanvas,
    renderTalismanCanvas: renderTalismanCanvas
  };
})();
