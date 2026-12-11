/* ナイルの星詠 ― 守護神カード・護符のPNG書き出し（図録・活版テイスト） */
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

  function drawCartouche(ctx, cx, cy, glyphStr, borderColor, maxW) {
    var fontSize = 52;
    ctx.font = '400 ' + fontSize + 'px ' + GLYPH;
    var tw = ctx.measureText(glyphStr).width;
    while (tw > maxW - 84 && fontSize > 26) {
      fontSize -= 4;
      ctx.font = '400 ' + fontSize + 'px ' + GLYPH;
      tw = ctx.measureText(glyphStr).width;
    }
    var boxW = Math.max(200, Math.min(maxW, tw + 74));
    var boxH = Math.max(74, fontSize + 30);
    var x = cx - boxW / 2 - 8;
    var y = cy - boxH / 2;

    ctx.save();
    roundRect(ctx, x, y, boxW, boxH, boxH / 2);
    ctx.fillStyle = '#fffdf8';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + boxW + 12, y + boxH * 0.14);
    ctx.lineTo(x + boxW + 12, y + boxH * 0.86);
    ctx.lineWidth = 5;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    ctx.fillStyle = '#1f1a14';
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

  // ---------- 1. 守護神カード PNG（図録・活版スタイル） ----------
  function renderGodCardCanvas(opts) {
    var W = 1080, H = 1350;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');

    // 生成りの紙地
    ctx.fillStyle = '#f4efe3';
    ctx.fillRect(0, 0, W, H);

    // 外枠の二重罫線
    ctx.strokeStyle = '#b9ab90';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.strokeStyle = '#d6ccb8';
    ctx.lineWidth = 1;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // 上部のマットな藍プレート
    var topX = 76, topY = 76, topW = W - 152, topH = 524;
    ctx.fillStyle = '#1c2434';
    ctx.fillRect(topX, topY, topW, topH);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#c7b485';
    ctx.font = '400 22px ' + SERIF;
    ctx.fillText('ナイルの星詠 ― 古代エジプト占術の書', W / 2, topY + 46);

    ctx.fillStyle = '#d8d0be';
    ctx.font = '400 24px ' + SERIF;
    ctx.fillText(opts.name + ' の守護神  ／  ' + opts.code + ' 型', W / 2, topY + 86);

    // 端正な二重円紋章（発光・後光なし）
    var mx = W / 2, my = topY + 236;
    ctx.beginPath();
    ctx.arc(mx, my, 114, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(212,180,108,0.75)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(mx, my, 124, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(212,180,108,0.32)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    var gCount = opts.glyphCount || 1;
    var gSize = gCount >= 3 ? 66 : gCount === 2 ? 90 : 142;
    ctx.fillStyle = '#ead7a3';
    ctx.font = '400 ' + gSize + 'px ' + GLYPH;
    ctx.fillText(opts.glyphText, mx, my + 8);

    ctx.fillStyle = '#f6efde';
    ctx.font = '400 56px ' + SERIF;
    ctx.fillText(opts.god, W / 2, topY + 406);

    ctx.fillStyle = '#c9c2b2';
    ctx.font = '400 24px ' + SERIF;
    ctx.fillText(opts.title, W / 2, topY + 454);

    if (opts.subLabel) {
      ctx.fillStyle = '#c7b485';
      ctx.font = '400 20px ' + SERIF;
      ctx.fillText('副守護神：' + opts.subLabel, W / 2, topY + 492);
    }

    // 下部の紙面パネル
    var px = 76, py = 620, pw = W - 152, ph = 640;
    ctx.fillStyle = '#faf7ef';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#d6ccb8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px, py, pw, ph);

    // 真の名（レン）
    ctx.fillStyle = '#9b331e';
    ctx.font = '700 20px ' + SERIF;
    ctx.fillText('真の名（レン）のカルトゥーシュ', W / 2, py + 42);
    drawCartouche(ctx, W / 2, py + 108, opts.cartouche, '#1f1a14', pw - 120);

    // 四つの軸（細い罫線バー）
    var axTop = py + 184;
    var barX = px + 64, barW = pw - 128;
    (opts.axes || []).forEach(function (a, idx) {
      var y = axTop + idx * 48;
      ctx.font = '700 19px ' + SERIF;
      ctx.textAlign = 'left';
      ctx.fillStyle = a.isA ? '#1f1a14' : '#7b6f5e';
      ctx.fillText(a.la + ' ' + a.pa + '%', barX, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = a.isA ? '#7b6f5e' : '#1f1a14';
      ctx.fillText((100 - a.pa) + '% ' + a.lb, barX + barW, y);

      var by = y + 16, bh = 8;
      ctx.fillStyle = '#eee7d6';
      ctx.fillRect(barX, by, barW, bh);
      var wA = Math.max(0, Math.min(barW, barW * (a.pa / 100)));
      ctx.fillStyle = '#a8863d';
      ctx.fillRect(barX, by, wA, bh);
      ctx.fillStyle = '#1f5c55';
      ctx.fillRect(barX + wA, by, barW - wA, bh);
    });

    // ヘカの呪文（上下の罫線のみ）
    var spY = py + 392;
    ctx.strokeStyle = '#b9ab90';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + 64, spY); ctx.lineTo(px + pw - 64, spY);
    ctx.moveTo(px + 64, spY + 114); ctx.lineTo(px + pw - 64, spY + 114);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#9b331e';
    ctx.font = '700 18px ' + SERIF;
    ctx.fillText('ヘカの呪文', W / 2, spY + 26);

    ctx.fillStyle = '#1f1a14';
    ctx.font = '400 25px ' + SERIF;
    var spLines = wrapText(ctx, opts.spell, pw - 160).slice(0, 2);
    spLines.forEach(function (ln, idx) {
      var ly = spLines.length === 1 ? spY + 72 : spY + 58 + idx * 34;
      ctx.fillText(ln, W / 2, ly);
    });

    // 護符・生まれの暦
    var infoY = py + 546;
    ctx.fillStyle = '#1f1a14';
    ctx.font = '700 22px ' + SERIF;
    ctx.fillText('護符：' + opts.amuletName, W / 2, infoY);

    ctx.fillStyle = '#6a5f4f';
    ctx.font = '400 20px ' + SERIF;
    var calLines = wrapText(ctx, opts.calTitle, pw - 110).slice(0, 2);
    calLines.forEach(function (ln, idx) {
      ctx.fillText(ln, W / 2, infoY + 36 + idx * 28);
    });

    ctx.fillStyle = '#6a5f4f';
    ctx.font = '400 18px ' + SERIF;
    ctx.fillText('バー・イブ・レン・カー・シュト ― 魂の記録', W / 2, H - 62);

    return cv;
  }

  // ---------- 2. 護符（アミュレット）PNG ----------
  function renderTalismanCanvas(opts) {
    var W = 1080, H = 1350;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');

    ctx.fillStyle = '#f4efe3';
    ctx.fillRect(0, 0, W, H);

    // 聖碑（ステラ）のアーチ型フレーム
    var sx = 124, sy = 76, sw = W - 248, sh = H - 180;
    function stelePath(pad) {
      var x = sx + pad, y = sy + pad, w = sw - pad * 2, h = sh - pad * 2, r = w / 2;
      ctx.beginPath();
      ctx.arc(x + r, y + r, r, Math.PI, 0, false);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
    }

    stelePath(0);
    ctx.fillStyle = '#faf7ef';
    ctx.fill();

    stelePath(0);
    ctx.lineWidth = 6;
    ctx.strokeStyle = opts.color;
    ctx.stroke();
    stelePath(16);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = opts.color;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = opts.color;
    ctx.font = '400 68px ' + GLYPH;
    ctx.fillText(opts.topIcons, W / 2, sy + 165);

    ctx.fillStyle = '#6a5f4f';
    ctx.font = '700 24px ' + SERIF;
    ctx.fillText(opts.wishLabel + ' の護符', W / 2, sy + 240);

    ctx.fillStyle = opts.color;
    ctx.font = '400 240px ' + GLYPH;
    ctx.fillText(opts.mainGlyph, W / 2, sy + 425);

    ctx.fillStyle = '#1f1a14';
    ctx.font = '700 36px ' + SERIF;
    ctx.fillText(opts.wishName, W / 2, sy + 590);

    drawCartouche(ctx, W / 2, sy + 695, opts.cartouche, opts.color, sw - 160);

    ctx.fillStyle = '#6a5f4f';
    ctx.font = '400 22px ' + SERIF;
    ctx.fillText(opts.name + ' の真の名（レン）', W / 2, sy + 768);

    ctx.fillStyle = opts.color;
    ctx.font = '400 70px ' + GLYPH;
    ctx.fillText(opts.formulaGlyphs, W / 2, sy + 858);
    ctx.fillStyle = '#6a5f4f';
    ctx.font = '400 20px ' + SERIF;
    ctx.fillText('アンク・ウジャ・セネブ（生命・繁栄・健康）', W / 2, sy + 920);

    // 唱え言葉（上下罫線）
    var by = sy + 968;
    ctx.strokeStyle = '#c9bc9f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx + 80, by); ctx.lineTo(sx + sw - 80, by);
    ctx.moveTo(sx + 80, by + 148); ctx.lineTo(sx + sw - 80, by + 148);
    ctx.stroke();

    ctx.fillStyle = '#1f1a14';
    ctx.font = '400 25px ' + SERIF;
    var lines = wrapText(ctx, opts.chant, sw - 180).slice(0, 4);
    var startY = by + 74 - ((lines.length - 1) * 34) / 2;
    lines.forEach(function (ln, idx) {
      ctx.fillText(ln, W / 2, startY + idx * 34);
    });

    ctx.fillStyle = '#6a5f4f';
    ctx.font = '400 20px ' + SERIF;
    ctx.fillText('ナイルの星詠 ― ヘカの書', W / 2, H - 54);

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
