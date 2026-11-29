'use strict';
// Yan çubuktaki ETK's Kota Ekranı paneli: hizmetlerin sınırları çubuklarla. Veri extension.js'ten postMessage ile gelir;
// sayfa her şeyi textContent ile yazar (veri HTML olarak yorumlanmaz).
const vscode = require('vscode');
const crypto = require('crypto');

class KotaPaneli {
    constructor() {
        this.gorunum = null;
        this.model = null;
    }

    resolveWebviewView(gorunum) {
        this.gorunum = gorunum;
        gorunum.webview.options = { enableScripts: true };
        gorunum.webview.html = sayfa(crypto.randomBytes(16).toString('base64'));
        gorunum.webview.onDidReceiveMessage(m => {
            if (!m) return;
            if (m.komut === 'hazir') this.gonder();
            else if (m.komut === 'izin') vscode.commands.executeCommand('kotaCubugu.claudeIzni');
            else if (m.komut === 'tasi') vscode.commands.executeCommand('kotaCubugu.tasi', m.kod, m.yon);
        });
        gorunum.onDidChangeVisibility(() => { if (gorunum.visible) this.gonder(); });
        gorunum.onDidDispose(() => { this.gorunum = null; });
    }

    // dalgala: elle yenilemeden geldiyse değer değişmese de bütün çubuklar dalgalanır.
    guncelle(model, dalgala) {
        this.model = model;
        this.gonder(dalgala);
    }

    gonder(dalgala) {
        if (this.gorunum && this.model) this.gorunum.description = this.model.zaman; // başlıkta adın yanında soluk saat
        if (this.gorunum && this.gorunum.visible && this.model) this.gorunum.webview.postMessage({ tur: 'model', model: this.model, dalgala: !!dalgala });
    }
}

// Dikkat: sayfa bir şablon dizgisi içinde; içteki betikte ters tırnak ve dolar-süslü kullanılmaz.
function sayfa(nonce) {
    return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style nonce="${nonce}">
  body { padding: 0 10px 8px; color: var(--vscode-foreground); font-family: var(--vscode-font-family); font-size: 12px; line-height: 1.35; }
  .gizli { position: absolute; width: 0; height: 0; overflow: hidden; }
  .soluk { color: var(--vscode-descriptionForeground); }
  .ikon { width: 12px; height: 12px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
  .ikonlu { display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; font-variant-numeric: tabular-nums; }

  .bolum { padding: 6px 0 4px; border-bottom: 1px solid var(--vscode-panel-border, transparent); }
  .bolum:last-child { border-bottom: none; }
  .baslik { display: flex; align-items: center; gap: 6px; min-height: 20px; }
  .logo { flex: none; display: inline-flex; align-items: center; }
  .logo-ikon { width: 16px; height: 16px; stroke: none; }
  .logo.kod { font-weight: 700; font-size: 11px; }
  .baslik .plan { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tasi { display: inline-flex; opacity: 0; transition: opacity .12s; }
  .bolum:hover .tasi, .bolum:focus-within .tasi { opacity: 1; }

  .satir { margin: 4px 0 5px; }
  .ust-satir { display: flex; align-items: center; gap: 8px; }
  .ust-satir .ad { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .yuzde { flex: none; min-width: 4ch; text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }

  .iz { display: block; width: calc(100% - 4px); margin: 0 2px; overflow: visible; } /* yükseklik dalga ayarından */
  .iz path { fill: none; stroke-width: var(--kalinlik, 4px); stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
  .iz .bos { stroke: color-mix(in srgb, var(--vscode-foreground) 16%, transparent); }
  .iz .dolu { stroke: url(#isi); } /* ısı haritası: renk çubuğun konumuna bağlı, doldukça kırmızı açılır */
  .tema-renk .iz .dolu { stroke: var(--vscode-progressBar-background, #0E70C0); }

  .durum { display: flex; align-items: center; gap: 6px; margin: 4px 0; }
  .hata { display: flex; align-items: flex-start; gap: 5px; margin: 4px 0; color: var(--vscode-errorForeground); }
  .hata .ikon { margin-top: 2px; }
  .doner { animation: don 1s linear infinite; }
  @keyframes don { to { transform: rotate(360deg); } }

  button { font-family: inherit; font-size: 12px; border: none; border-radius: 2px; padding: 2px 8px; cursor: pointer;
           color: var(--vscode-button-foreground); background: var(--vscode-button-background); }
  button:hover { background: var(--vscode-button-hoverBackground); }
  button.simge { display: inline-flex; padding: 3px; border-radius: 3px; background: none; color: var(--vscode-icon-foreground, inherit); }
  button.simge:hover:not(:disabled) { background: var(--vscode-toolbar-hoverBackground); }
  button.simge:disabled { opacity: .3; cursor: default; }
  button:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
</style>
</head>
<body>
<svg class="gizli" aria-hidden="true">
  <symbol id="i-saat" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="M8 4.5V8l2.3 1.5"/></symbol>
  <symbol id="i-kumsaati" viewBox="0 0 16 16"><path d="M4 2h8M4 14h8"/><path d="M5 2v2.5c0 1.5 3 2.5 3 3.5s-3 2-3 3.5V14"/><path d="M11 2v2.5c0 1.5-3 2.5-3 3.5s3 2 3 3.5V14"/></symbol>
  <symbol id="i-tamam" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.8"/></symbol>
  <symbol id="i-yukari" viewBox="0 0 16 16"><path d="M4 10l4-4 4 4"/></symbol>
  <symbol id="i-asagi" viewBox="0 0 16 16"><path d="M4 6l4 4 4-4"/></symbol>
  <symbol id="i-kilit" viewBox="0 0 16 16"><rect x="3.5" y="7" width="9" height="6.5" rx="1"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></symbol>
  <symbol id="i-uyari" viewBox="0 0 16 16"><path d="M8 2.2l6.5 11.3h-13z"/><path d="M8 6.5v3.2M8 11.6v.1"/></symbol>
  <symbol id="i-bekle" viewBox="0 0 16 16"><path d="M8 2a6 6 0 1 0 6 6"/></symbol>
  <!-- userSpaceOnUse: geçiş her çubuğun kendi 0–100 viewBox'ına yayılır -->
  <linearGradient id="isi" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="0">
    <stop offset="0" stop-color="#2FB869"/>
    <stop offset=".3" stop-color="#8CCF45"/>
    <stop offset=".5" stop-color="#E5CF35"/>
    <stop offset=".68" stop-color="#F4A43A"/>
    <stop offset=".84" stop-color="#EE6A34"/>
    <stop offset="1" stop-color="#DC3838"/>
  </linearGradient>
  <linearGradient id="ag-renk" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#00B95C"/><stop offset=".35" stop-color="#FBBC04"/><stop offset=".6" stop-color="#FC413D"/><stop offset="1" stop-color="#3186FF"/>
  </linearGradient>
  <symbol id="logo-CC" viewBox="0 0 24 24"><path fill="#D97757" d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.970 2.970 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.030.456.898.243.832.091.255h.158V9.010l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.030.049.061 1.549.146.662.036h1.622l3.020.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.810 2.509 2.330.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.620h-.128v.17l.444.649 2.345 3.521.122 1.080-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.530.286-1.900.17-.632-.012-.042-.14.018-1.434 1.967-2.180 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.440-1.882.930-1.086-.006-.158h-.055L4.132 18.560l-1.130.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z"/></symbol>
  <symbol id="logo-CX" viewBox="0 0 24 24"><path fill="currentColor" d="M13.795 23.856q-1.188 0-2.256-.448a6.1 6.1 0 0 1-1.9-1.247 5.8 5.8 0 0 1-1.875.306 5.8 5.8 0 0 1-2.944-.777 6.1 6.1 0 0 1-2.184-2.12q-.807-1.34-.808-2.99 0-.682.19-1.482a6.3 6.3 0 0 1-1.472-2.002 5.76 5.760 0 0 1 .024-4.85q.546-1.177 1.52-2.024a5.5 5.5 0 0 1 2.303-1.2A5.55 5.55 0 0 1 5.485 2.62 6.060 6.060 0 0 1 7.575.925 5.85 5.85 0 0 1 10.21.313q1.187 0 2.255.447a6.1 6.1 0 0 1 1.9 1.248 5.8 5.8 0 0 1 1.875-.306q1.59 0 2.944.776a5.9 5.9 0 0 1 2.16 2.12q.832 1.34.832 2.99 0 .682-.19 1.483a6.2 6.2 0 0 1 1.472 2.024q.522 1.13.522 2.378 0 1.272-.546 2.449a6.1 6.1 0 0 1-1.543 2.048 5.45 5.45 0 0 1-2.28 1.177 5.4 5.4 0 0 1-1.115 2.402 5.8 5.8 0 0 1-2.066 1.695 5.850 5.850 0 0 1-2.635.612M7.93 20.913q1.188 0 2.066-.495l4.463-2.542a.52.52 0 0 0 .238-.448v-2.024L8.95 18.676a.97.97 0 0 1-1.044 0L3.419 16.11a.7.7 0 0 1-.024.165v.282q0 1.201.57 2.213.594.99 1.639 1.554 1.044.59 2.326.589m.238-3.838q.143.07.26.07a.46.46 0 0 0 .238-.07l1.781-1.012-5.722-3.296q-.522-.306-.522-.918v-5.11a4.27 4.27 0 0 0-1.9 1.602 4.13 4.13 0 0 0-.712 2.354q0 1.155.594 2.213.593 1.060 1.543 1.601zm5.627 5.227q1.258 0 2.279-.565a4.25 4.25 0 0 0 1.614-1.554q.594-.99.594-2.213v-5.085q0-.283-.237-.424l-1.805-1.036v6.568q0 .613-.522.919l-4.487 2.566q1.163.825 2.564.824m.902-8.617v-3.202l-2.683-1.507-2.707 1.507v3.202l2.707 1.507zm-6.933-7.51q0-.612.522-.918l4.488-2.567a4.340 4.340 0 0 0-2.564-.824q-1.260 0-2.280.565a4.25 4.25 0 0 0-1.614 1.554q-.57.99-.57 2.213v5.062q0 .283.237.447l1.781 1.036zm12.061 11.253a4.13 4.13 0 0 0 1.876-1.6 4.2 4.2 0 0 0 .712-2.355q0-1.154-.593-2.213-.594-1.060-1.544-1.6l-4.440-2.543q-.142-.095-.26-.071a.46.46 0 0 0-.238.07l-1.780.99 5.745 3.319q.26.141.38.377a.9.9 0 0 1 .142.518zm-4.772-11.96q.522-.33 1.045 0l4.510 2.614v-.424q0-1.130-.57-2.142a4.1 4.1 0 0 0-1.59-1.648q-1.020-.613-2.374-.613-1.187 0-2.066.495L9.545 6.292a.52.52 0 0 0-.238.448v2.025z"/></symbol>
  <symbol id="logo-AG" viewBox="0 0 96 96"><path fill="url(#ag-renk)" d="M85.973 89.344c5.25 3.937 13.125 1.312 5.907-5.906-21.657-21-17.063-78.75-43.97-78.75-26.905 0-22.312 57.75-43.968 78.75-7.875 7.874.656 9.843 5.906 5.906C30.192 75.563 28.88 51.28 47.911 51.28c19.031 0 17.719 24.282 38.062 38.063Z"/></symbol>
</svg>
<div id="govde"></div>
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  const kayitli = (vscode.getState() || {}).cubuklar || {}; // "kod|ad" → son gösterilen yüzde
  const SVGNS = 'http://www.w3.org/2000/svg';
  const govde = document.getElementById('govde');
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)');

  const el = (etiket, sinif, metin) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (metin != null) e.textContent = metin; return e; };
  const svgEl = (etiket, sinif) => { const e = document.createElementNS(SVGNS, etiket); if (sinif) e.setAttribute('class', sinif); return e; };
  const LOGOLAR = new Set(['CC', 'CX', 'AG']);
  function ikon(ad, sinif, kimlik) {
    const s = svgEl('svg', 'ikon' + (sinif ? ' ' + sinif : ''));
    s.setAttribute('aria-hidden', 'true');
    const u = svgEl('use');
    u.setAttribute('href', '#' + (kimlik || 'i-' + ad));
    s.append(u);
    return s;
  }
  // Kelime yerine simge: anlamı ipucunda (title) ve ekran okuyucu etiketinde kalır.
  function ikonlu(ad, metin, baslik, sinif) {
    const e = el('span', 'ikonlu' + (sinif ? ' ' + sinif : ''));
    e.append(ikon(ad));
    if (metin) e.append(metin);
    if (baslik) { e.title = baslik; e.setAttribute('aria-label', baslik); }
    return e;
  }
  function simgeDugme(ad, baslik, tikla) {
    const d = el('button', 'simge');
    d.type = 'button';
    d.title = baslik;
    d.setAttribute('aria-label', baslik);
    d.append(ikon(ad));
    d.addEventListener('click', tikla);
    return d;
  }

  // ---------- Dalgalı çubuk ----------
  // Değer değişince dolu kısım bir süre ilerleyen bir dalga olur, sonra düzleşir.
  // Her tepe ve çukurun yüksekliği rastgeledir; yükseklikler dalgayla birlikte kayar, her değişimde desen yenilenir.
  // Ayarlar (Ayarlar → ETK's Kota Ekranı) modelle gelir; ayarUygula() bu değerleri günceller.
  let DALGA_PX = 20, HIZ = 1.5, KALINLIK = 4;             // tepeler arası px; saniyede tepe; çubuk kalınlığı px
  let DALGA_MS = 3200, GECIS_MS = 1100, SONUM_MS = 1000; // toplam süre, değere kayma, sönme
  let GENLIK_PX = 3.5, YUKSEKLIK = 12, ORTA = 6;          // en yüksek tepe; çubuk yüksekliği (tepe + kalınlık)
  let EN_AZ = 0.12;                                       // en alçak tepe, en yükseğin bu kadarı
  let ayar = { dalga: true, elleDalga: true };

  function ayarUygula(a) {
    a = a || {};
    ayar = { dalga: a.dalga !== false, elleDalga: a.elleDalga !== false };
    const sure = Math.max(1, Math.min(10, Number(a.sure) || 3.2));
    DALGA_MS = sure * 1000;
    GECIS_MS = Math.min(1100, DALGA_MS * 0.45);
    SONUM_MS = Math.min(1000, DALGA_MS * 0.4);
    // Sayılar extension.js'te sınırlanır; burada yalnız güvenlik için yeniden kırpılır.
    const sayi = (v, vars, enAz, enCok) => { v = Number(v); return isFinite(v) ? Math.max(enAz, Math.min(enCok, v)) : vars; };
    GENLIK_PX = sayi(a.yukseklik, 3.5, 0.5, 10);
    EN_AZ = 1 - sayi(a.rastgelelik, 88, 0, 100) / 100;
    DALGA_PX = sayi(a.dalgaBoyu, 20, 6, 80);
    HIZ = sayi(a.hiz, 1.5, 0.2, 5);
    KALINLIK = sayi(a.kalinlik, 4, 1, 10);
    YUKSEKLIK = Math.ceil(2 * GENLIK_PX + KALINLIK + 1); // tepe payı + kalınlık + 1 px
    ORTA = YUKSEKLIK / 2;
    document.body.style.setProperty('--kalinlik', KALINLIK + 'px');
    document.body.classList.toggle('tema-renk', a.renk === 'tema');
  }
  const hareketsiz = () => azHareket.matches || !ayar.dalga;
  const dalgalar = new Map(); // "kod|ad" → { g: gösterilen, g0, h: hedef, t0, canli, tohum, w, dolu, bos, yuzde, svg }
  let kare = 0;

  // k. tepe/çukur için tohuma bağlı, tekrarlanabilir rastgele yükseklik (EN_AZ…1).
  function tepeYuksekligi(tohum, k) {
    const r = Math.sin(k * 127.1 + tohum * 311.7) * 43758.5453;
    return EN_AZ + (1 - EN_AZ) * (r - Math.floor(r));
  }

  // Sinüs; genliği tepe/çukur noktalarındaki rastgele yüksekliklerin arasında yumuşakça (kosinüsle) geçer.
  function rastgeleDalga(q, tohum) {
    const u = q / Math.PI - 0.5; // tepe ve çukurlar u'nun tam sayı olduğu yerlerde
    const k = Math.floor(u);
    const s = (1 - Math.cos((u - k) * Math.PI)) / 2;
    return (tepeYuksekligi(tohum, k) * (1 - s) + tepeYuksekligi(tohum, k + 1) * s) * Math.sin(q);
  }

  function dalgaYolu(g, genlik, faz, w, tohum) {
    if (g <= 0) return '';
    if (genlik < 0.02) return 'M0 ' + ORTA + 'H' + g.toFixed(2);
    const boy = DALGA_PX * 100 / w; // dalga boyu, viewBox biriminde
    const adim = boy / 18;
    let d = '';
    for (let x = 0; ; x += adim) {
      if (x > g) x = g;
      const y = ORTA - genlik * GENLIK_PX * rastgeleDalga(x / boy * 2 * Math.PI - faz, tohum);
      d += (d ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2);
      if (x >= g) break;
    }
    return d;
  }

  function cubukCiz(d, genlik, faz) {
    if (!d.w) d.w = d.svg.getBoundingClientRect().width || 260;
    d.dolu.setAttribute('d', dalgaYolu(d.g, genlik, faz, d.w, d.tohum));
    const bas = d.g <= 0 ? 0 : d.g + (KALINLIK + 3) * 100 / d.w; // dolu ile boş arasında küçük aralık
    d.bos.setAttribute('d', bas >= 100 ? '' : 'M' + bas.toFixed(2) + ' ' + ORTA + 'H100');
    d.yuzde.textContent = Math.round(d.g) + '%';
  }

  function kareCiz(simdi) {
    kare = 0;
    let suren = false;
    for (const d of dalgalar.values()) {
      if (!d.canli) continue;
      const t = Math.max(0, simdi - d.t0);
      if (t >= DALGA_MS) {
        d.g = d.h;
        d.canli = false;
        cubukCiz(d, 0, 0);
        continue;
      }
      const k = Math.min(1, t / GECIS_MS);
      d.g = d.g0 + (d.h - d.g0) * (1 - Math.pow(1 - k, 3));
      const genlik = Math.min(1, t / 200) * Math.min(1, (DALGA_MS - t) / SONUM_MS);
      cubukCiz(d, genlik, t / 1000 * 2 * Math.PI * HIZ);
      suren = true;
    }
    if (suren) kare = requestAnimationFrame(kareCiz);
  }

  function cubuk(anahtar, kullanilan, yuzdeEl) {
    const hedef = Math.max(0, Math.min(100, Number(kullanilan) || 0));
    const svg = svgEl('svg', 'iz');
    svg.setAttribute('viewBox', '0 0 100 ' + YUKSEKLIK);
    svg.style.height = YUKSEKLIK + 'px';
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'progressbar');
    svg.setAttribute('aria-valuemin', '0');
    svg.setAttribute('aria-valuemax', '100');
    svg.setAttribute('aria-valuenow', String(hedef));
    const bos = svgEl('path', 'bos'), dolu = svgEl('path', 'dolu');
    svg.append(bos, dolu);

    let d = dalgalar.get(anahtar);
    if (!d) {
      // Panel gizlenip açılınca sayfa yeniden kurulur; son değerden başla ki yalnız değişen çubuk dalgalansın.
      const k = Number(kayitli[anahtar]);
      const ilk = isFinite(k) ? k : 0;
      d = { g: ilk, g0: ilk, h: ilk, t0: 0, canli: false };
      dalgalar.set(anahtar, d);
    }
    Object.assign(d, { svg, bos, dolu, yuzde: yuzdeEl, w: 0, gorulen: true });
    if (d.h !== hedef) {
      d.h = hedef;
      if (hareketsiz()) { d.g = hedef; d.canli = false; }
      else { d.g0 = d.g; d.t0 = performance.now(); d.tohum = Math.random() * 1000; d.canli = true; }
    }
    return svg;
  }

  window.addEventListener('resize', () => {
    for (const d of dalgalar.values()) { d.w = 0; if (!d.canli) cubukCiz(d, 0, 0); }
  });

  // ---------- Çizim ----------
  let odak = null; // taşıma sonrası klavye odağı aynı düğmeye dönsün

  function ciz(m, dalgala) {
    ayarUygula(m.ayarlar);

    const eskiUst = new Map();
    for (const b of govde.children) eskiUst.set(b.dataset.kod, b.getBoundingClientRect().top);
    for (const d of dalgalar.values()) d.gorulen = false;
    govde.replaceChildren();

    m.hizmetler.forEach((h, i) => {
      const b = el('div', 'bolum');
      b.dataset.kod = h.kod;
      const bas = el('div', 'baslik');
      // Hizmet adı yazı yerine logoyla; ad ipucunda ve ekran okuyucu etiketinde.
      const ad = el('span', 'logo');
      ad.title = h.ad;
      ad.setAttribute('role', 'img');
      ad.setAttribute('aria-label', h.ad);
      if (LOGOLAR.has(h.kod)) ad.append(ikon('', 'logo-ikon', 'logo-' + h.kod));
      else { ad.textContent = h.kod; ad.classList.add('kod'); }
      const plan = el('span', 'plan soluk', h.plan || '');
      if (h.plan) plan.title = h.plan;
      bas.append(ad, plan);
      if (h.okunuyor) {
        const bekle = el('span', 'ikonlu soluk');
        bekle.title = 'Okunuyor…';
        bekle.setAttribute('aria-label', 'Okunuyor');
        bekle.append(ikon('bekle', 'doner'));
        bas.append(bekle);
      }
      if (h.yas) bas.append(ikonlu('saat', h.yas, h.veriZamani, 'soluk'));
      const tasi = el('span', 'tasi');
      const tasiDugme = (yon, simge, baslik) => {
        const d = simgeDugme(simge, baslik, () => { odak = { kod: h.kod, yon }; vscode.postMessage({ komut: 'tasi', kod: h.kod, yon }); });
        d.dataset.yon = String(yon);
        d.disabled = yon < 0 ? i === 0 : i === m.hizmetler.length - 1;
        return d;
      };
      tasi.append(tasiDugme(-1, 'yukari', 'Yukarı taşı'), tasiDugme(1, 'asagi', 'Aşağı taşı'));
      bas.append(tasi);
      b.append(bas);

      if (h.kapali) {
        const k = el('div', 'durum');
        k.append(ikonlu('kilit', '', 'Kota kapalı: oturum anahtarı için izin verilmedi.', 'soluk'));
        const d = el('button', '', 'İzin ver');
        d.addEventListener('click', () => vscode.postMessage({ komut: 'izin' }));
        k.append(d);
        b.append(k);
      }
      for (const s of h.satirlar) {
        const r = el('div', 'satir');
        const u = el('div', 'ust-satir');
        const sAd = el('span', 'ad', s.ad);
        sAd.title = s.ad;
        const yuzde = el('span', 'yuzde');
        u.append(sAd);
        if (s.yenilendi) u.append(ikonlu('tamam', '', s.ipucu, 'soluk'));
        else if (s.kalan) u.append(ikonlu('kumsaati', s.kalan + (s.saat ? ' (' + s.saat + ')' : ''), s.ipucu, 'soluk'));
        u.append(yuzde);
        r.append(u, cubuk(h.kod + '|' + s.ad, s.kullanilan, yuzde));
        b.append(r);
      }
      if (h.hata) {
        const hata = el('div', 'hata');
        hata.append(ikon('uyari'), el('span', '', h.hata));
        b.append(hata);
      }
      govde.append(b);
    });

    let canliVar = false;
    const simdi = performance.now();
    for (const [anahtar, d] of dalgalar) {
      if (!d.gorulen) { dalgalar.delete(anahtar); continue; }
      // Elle yenileme: değeri aynı kalan çubuk da yerinde dalgalanıp durulur (zaten dalgalanan olduğu gibi sürer).
      if (dalgala && ayar.elleDalga && !d.canli && !azHareket.matches) { d.g0 = d.g; d.t0 = simdi; d.tohum = Math.random() * 1000; d.canli = true; }
      if (d.canli) canliVar = true;
      else cubukCiz(d, 0, 0);
    }
    if (canliVar && !kare) kare = requestAnimationFrame(kareCiz);
    const durum = {};
    for (const [anahtar, d] of dalgalar) durum[anahtar] = d.h;
    vscode.setState({ cubuklar: durum });

    // Sıra değiştiyse bölümler yeni yerine kayarak gitsin.
    if (!azHareket.matches) {
      for (const b of govde.children) {
        const once = eskiUst.get(b.dataset.kod);
        const fark = once === undefined ? 0 : once - b.getBoundingClientRect().top;
        if (fark) b.animate([{ transform: 'translateY(' + fark + 'px)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
      }
    }
    if (odak) {
      for (const b of govde.children) {
        if (b.dataset.kod !== odak.kod) continue;
        const dugmeler = [...b.querySelectorAll('.tasi button')];
        const d = dugmeler.find(x => x.dataset.yon === String(odak.yon) && !x.disabled) || dugmeler.find(x => !x.disabled);
        if (d) d.focus();
      }
      odak = null;
    }
  }

  window.addEventListener('message', e => { if (e.data && e.data.tur === 'model') ciz(e.data.model, e.data.dalgala); });
  vscode.postMessage({ komut: 'hazir' });
</script>
</body>
</html>`;
}

module.exports = { KotaPaneli };
