'use strict';
// ETK's Kota Ekranı (eski adı Kota Çubuğu): Claude Code, Codex ve Antigravity kotasını durum çubuğunda ve yan çubuktaki panelde gösterir.
const vscode = require('vscode');
const { antigravityOku, codexOku, claudeOku, claudePlani } = require('./okuyucular');
const { KotaPaneli } = require('./panel');

const IZIN = 'kotaCubugu.claudeIzni'; // true | false | undefined (henüz sorulmadı)
const SIRA = 'kotaCubugu.sira'; // panel ve durum çubuğundaki hizmet sırası: ['CX', 'CC', 'AG']
const TIK_MS = 15000;

// enAzSn: ayar ne olursa olsun bu hizmet en sık bu kadar saniyede bir sorulur.
const HIZMETLER = [
    { kod: 'CC', ad: 'Claude Code', oku: claudeOku, enAzSn: 300 },
    { kod: 'CX', ad: 'Codex', oku: codexOku, enAzSn: 0 },
    { kod: 'AG', ad: 'Antigravity', oku: antigravityOku, enAzSn: 0 }
];

function sureMetni(ms) {
    const dk = Math.ceil(ms / 60000);
    const g = Math.floor(dk / 1440), s = Math.floor((dk % 1440) / 60), d = dk % 60;
    return g ? (s ? `${g} g ${s} sa` : `${g} g`) : s ? (d ? `${s} sa ${d} dk` : `${s} sa`) : `${d} dk`;
}

function kalanSure(iso) {
    const ms = iso ? Date.parse(iso) - Date.now() : NaN;
    if (!isFinite(ms)) return '';
    return ms <= 0 ? 'yenilendi' : `yenilenme ${sureMetni(ms)} sonra`;
}

// Panel alt satırı: "Yenilenme: 28 Kas Cmt 08:00 (1 g 9 sa sonra)"
function yenilenmeMetni(iso) {
    const t = iso ? Date.parse(iso) : NaN;
    if (!isFinite(t)) return '';
    if (t <= Date.now()) return 'Yenilendi';
    const tarih = new Date(t).toLocaleString('tr-TR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return `Yenilenme: ${tarih} (${sureMetni(t - Date.now())} sonra)`;
}

// Sayısal ayarlar: [varsayılan, en az, en çok]. Eski sürümlerin kelime değerleri sayıya çevrilir.
const SAYI_AYARLARI = {
    dalgaYuksekligi: [3.5, 0.5, 10],
    rastgelelik: [88, 0, 100],
    dalgaSuresi: [3.2, 1, 10],
    dalgaBoyu: [20, 6, 80],
    dalgaHizi: [1.5, 0.2, 5],
    cubukKalinligi: [4, 1, 10]
};
const ESKI_DEGERLER = {
    dalgaYuksekligi: { dusuk: 2, orta: 3.5, yuksek: 5 },
    rastgelelik: { yok: 0, az: 45, cok: 88 }
};

function sayiAyar(ayar, ad) {
    const [vars, enAz, enCok] = SAYI_AYARLARI[ad];
    let v = ayar.get(ad, vars);
    if (typeof v === 'string') v = (ESKI_DEGERLER[ad] || {})[v] ?? parseFloat(v.replace(',', '.'));
    v = Number(v);
    return isFinite(v) ? Math.max(enAz, Math.min(enCok, v)) : vars;
}

// Ayar dosyasında eski kelime değeri ("yuksek", "cok") varsa bir kez sayıya çevirip yazar; Ayarlar ekranı geçersiz göstermesin.
async function eskiAyarlariTasi() {
    const ayar = vscode.workspace.getConfiguration('kotaCubugu');
    const kapsamlar = [['globalValue', vscode.ConfigurationTarget.Global], ['workspaceValue', vscode.ConfigurationTarget.Workspace]];
    for (const ad of Object.keys(ESKI_DEGERLER)) {
        const i = ayar.inspect(ad) || {};
        for (const [alan, hedef] of kapsamlar) {
            const eski = i[alan];
            if (typeof eski === 'string' && eski in ESKI_DEGERLER[ad]) {
                try { await ayar.update(ad, ESKI_DEGERLER[ad][eski], hedef); } catch (e) { /* yazılamazsa okurken yine çevrilir */ }
            }
        }
    }
}

// Kum saatinin yanında parantez içinde sıfırlanma anı: bugünse "16:40", 7 gün içindeyse "Cmt 16:40", daha sonraysa "12 Ara 16:40".
function sifirSaati(iso, simdi = Date.now()) {
    const t = iso ? Date.parse(iso) : NaN;
    if (!isFinite(t) || t <= simdi) return '';
    const z = new Date(t), b = new Date(simdi);
    const saat = z.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    if (z.toDateString() === b.toDateString()) return saat;
    if (t - simdi < 6.5 * 86400000) return `${z.toLocaleDateString('tr-TR', { weekday: 'short' })} ${saat}`;
    return `${z.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })} ${saat}`;
}

// Panelde kum saati simgesinin yanındaki kısa süre: "1g 9s", "3s 20d", "45d".
function kisaSure(iso) {
    const ms = iso ? Date.parse(iso) - Date.now() : NaN;
    if (!isFinite(ms) || ms <= 0) return '';
    const dk = Math.ceil(ms / 60000);
    const g = Math.floor(dk / 1440), s = Math.floor((dk % 1440) / 60), d = dk % 60;
    return g ? (s ? `${g}g ${s}s` : `${g}g`) : s ? (d ? `${s}s ${d}d` : `${s}s`) : `${d}d`;
}

// Saat simgesinin yanındaki veri yaşı: "şimdi" yerine boş, sonra "5d", "2s", "3g".
function kisaOnce(ms) {
    const dk = Math.floor(ms / 60000);
    if (dk < 1) return '';
    if (dk < 60) return `${dk}d`;
    const s = Math.floor(dk / 60);
    return s < 48 ? `${s}s` : `${Math.floor(s / 24)}g`;
}

// Kayıtlı sıraya göre; sırada olmayan (yeni) hizmetler sona, kendi aralarında varsayılan sırayla.
function sirala(hizmetler, sira) {
    const yer = k => { const i = (sira || []).indexOf(k); return i < 0 ? Infinity : i; };
    return hizmetler.map((h, i) => ({ h, i })).sort((a, b) => (yer(a.h.kod) - yer(b.h.kod)) || (a.i - b.i)).map(x => x.h);
}

function once(ms) {
    const dk = Math.floor(ms / 60000);
    if (dk < 1) return 'şimdi';
    if (dk < 60) return `${dk} dk önce`;
    const s = Math.floor(dk / 60);
    return s < 48 ? `${s} sa önce` : `${Math.floor(s / 24)} g önce`;
}

function cubuk(p) {
    const dolu = Math.round(p / 10);
    return '▰'.repeat(dolu) + '▱'.repeat(10 - dolu);
}

function activate(ctx) {
    const oge = vscode.window.createStatusBarItem('kotaCubugu', vscode.StatusBarAlignment.Right, 100);
    oge.name = "ETK's Kota Ekranı";
    oge.command = 'kotaCubugu.paneliAc';
    const kanal = vscode.window.createOutputChannel("ETK's Kota Ekranı");
    const yaz = s => kanal.appendLine(`[${new Date().toLocaleTimeString('tr-TR')}] ${s}`);
    const panel = new KotaPaneli();
    let ccPlan = ''; // Claude izni kapalıyken de hesap tipi gösterilir (~/.claude.json, anahtar değil)

    const durum = {};
    for (const h of HIZMETLER) durum[h.kod] = { veri: null, hata: '', sonDeneme: 0, bekleKadar: 0, is: null };

    const claudeAcik = () => ctx.globalState.get(IZIN) === true;
    const aralikMs = h => Math.max(h.enAzSn, vscode.workspace.getConfiguration('kotaCubugu').get('yenilemeSaniye', 60)) * 1000;

    async function oku(h, d) {
        try {
            const s = await h.oku();
            if (s.gunluk) yaz(s.gunluk);
            if (s.hata) {
                if (s.hata !== d.hata) yaz(`${h.ad}: ${s.hata}`);
                d.hata = s.hata;
                if (s.bekleMs) d.bekleKadar = Date.now() + s.bekleMs;
            } else {
                d.veri = s;
                d.hata = '';
            }
        } catch (e) {
            const m = (e && e.message) || String(e);
            if (m !== d.hata) yaz(`${h.ad}: ${m}`);
            d.hata = m;
        }
    }

    // Süren bir okuma varsa yenisi başlamaz, o beklenir.
    function hizmetiYenile(h, zorla) {
        const d = durum[h.kod];
        if (d.is) return d.is;
        if (h.kod === 'CC' && !claudeAcik()) return Promise.resolve();
        const simdi = Date.now();
        if (simdi < d.bekleKadar) return Promise.resolve();
        if (!zorla && simdi - d.sonDeneme < aralikMs(h)) return Promise.resolve();
        if (zorla && h.kod === 'CC' && simdi - d.sonDeneme < 60000) return Promise.resolve(); // elle yenilemede de Anthropic'e dakikada en çok bir
        d.sonDeneme = simdi;
        d.is = oku(h, d).finally(() => { d.is = null; });
        return d.is;
    }

    // Elle yenilemede başlıktaki ↻ dönen simgeye geçer (package.json → menus/view/title, kotaCubugu.yenileniyor).
    let elleSuren = 0;
    async function yenile(zorla) {
        if (zorla && elleSuren++ === 0) vscode.commands.executeCommand('setContext', 'kotaCubugu.yenileniyor', true);
        try {
            await Promise.all(HIZMETLER.map(h => hizmetiYenile(h, zorla)));
        } finally {
            if (zorla && --elleSuren === 0) vscode.commands.executeCommand('setContext', 'kotaCubugu.yenileniyor', false);
        }
        ciz(zorla); // elle yenilemede panel bütün çubukları dalgalandırır: yenilendiği görünsün
    }

    // Durum çubuğu, ipucu ve panel aynı modelden çizilir.
    function model() {
        const ayar = vscode.workspace.getConfiguration('kotaCubugu');
        return {
            ayarlar: {
                dalga: ayar.get('dalga', true),
                elleDalga: ayar.get('dalgaElleYenilemede', true),
                yukseklik: sayiAyar(ayar, 'dalgaYuksekligi'),
                rastgelelik: sayiAyar(ayar, 'rastgelelik'),
                sure: sayiAyar(ayar, 'dalgaSuresi'),
                dalgaBoyu: sayiAyar(ayar, 'dalgaBoyu'),
                hiz: sayiAyar(ayar, 'dalgaHizi'),
                kalinlik: sayiAyar(ayar, 'cubukKalinligi'),
                renk: ayar.get('renk', 'isi')
            },
            zaman: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
            hizmetler: sirala(HIZMETLER, ctx.globalState.get(SIRA)).map(h => {
                const d = durum[h.kod];
                const kapali = h.kod === 'CC' && !claudeAcik();
                const pencereler = !kapali && d.veri ? d.veri.pencereler : [];
                return {
                    kod: h.kod,
                    ad: h.ad,
                    plan: (d.veri && d.veri.plan) || (h.kod === 'CC' ? ccPlan : ''),
                    kapali,
                    veriZamani: !kapali && d.veri ? `veri ${once(Date.now() - d.veri.zaman)}` : '',
                    yas: !kapali && d.veri ? kisaOnce(Date.now() - d.veri.zaman) : '',
                    satirlar: pencereler.map(w => {
                        const ipucu = yenilenmeMetni(w.sifirlanma);
                        return {
                            ad: w.ad, kullanilan: w.kullanilan, sifirlanma: w.sifirlanma, ipucu,
                            kalan: kisaSure(w.sifirlanma),
                            saat: ayar.get('sifirlanmaSaati', true) ? sifirSaati(w.sifirlanma) : '',
                            yenilendi: ipucu === 'Yenilendi'
                        };
                    }),
                    enYuksek: pencereler.length ? Math.max(...pencereler.map(w => w.kullanilan)) : null,
                    hata: kapali ? '' : d.hata,
                    okunuyor: !kapali && !d.veri && !d.hata
                };
            })
        };
    }

    function ipucu(m) {
        const md = new vscode.MarkdownString('', true);
        md.appendMarkdown("**ETK's Kota Ekranı** · tıklayınca panel açılır\n\n");
        for (const h of m.hizmetler) {
            md.appendMarkdown(`---\n\n**${h.ad}**`);
            const ek = [h.plan, h.veriZamani].filter(Boolean).join(' · ');
            if (ek) md.appendText(` · ${ek}`);
            md.appendMarkdown(h.kapali ? ': kota kapalı\n\n' : '\n\n');
            for (const s of h.satirlar) {
                const k = kalanSure(s.sifirlanma);
                md.appendMarkdown(`\`${cubuk(s.kullanilan)}\` **${s.kullanilan}%** `);
                md.appendText(`${s.ad}${k ? ` · ${k}` : ''}`);
                md.appendMarkdown('  \n');
            }
            if (h.okunuyor) md.appendMarkdown('*okunuyor…*\n');
            if (h.hata) {
                md.appendMarkdown('\n$(warning) ');
                md.appendText(h.hata);
                md.appendMarkdown('\n');
            }
            md.appendMarkdown('\n');
        }
        return md;
    }

    function ciz(dalgala) {
        const m = model();
        const gorunen = m.hizmetler.filter(h => !h.kapali);
        const enYuksek = Math.max(0, ...gorunen.map(h => h.enYuksek || 0));
        oge.text = `$(dashboard) ${gorunen.length ? gorunen.map(h => `${h.kod} ${h.enYuksek === null ? '–' : `${h.enYuksek}%`}`).join(' · ') : 'Kota'}`;
        oge.tooltip = ipucu(m);
        oge.backgroundColor = enYuksek >= 95 ? new vscode.ThemeColor('statusBarItem.errorBackground')
            : enYuksek >= 80 ? new vscode.ThemeColor('statusBarItem.warningBackground') : undefined;
        oge.show();
        panel.guncelle(m, dalgala);
    }

    async function izinSor() {
        const evet = 'İzin ver', hayir = 'Hayır';
        const secim = await vscode.window.showInformationMessage(
            "ETK's Kota Ekranı: " +
            'Claude Code kotasını göstermek için ~/.claude/.credentials.json içindeki oturum anahtarı okunup ' +
            'yalnız api.anthropic.com adresine gönderilecek. Anahtar saklanmaz ve değiştirilmez. İzin veriyor musun?',
            evet, hayir);
        if (!secim) return; // kapatıldı: sonraki açılışta yine sorulur
        await ctx.globalState.update(IZIN, secim === evet);
        durum.CC.sonDeneme = 0;
        await yenile(false);
    }

    const zamanlayici = setInterval(() => { yenile(false); }, TIK_MS);
    ctx.subscriptions.push(
        oge,
        kanal,
        { dispose: () => clearInterval(zamanlayici) },
        vscode.window.registerWebviewViewProvider('kotaCubugu.panel', panel),
        vscode.commands.registerCommand('kotaCubugu.yenile', () => yenile(true)),
        vscode.commands.registerCommand('kotaCubugu.yenileniyor', () => { }), // yalnız dönen simge; tıklanınca bir şey yapmaz
        vscode.commands.registerCommand('kotaCubugu.paneliAc', async () => {
            await vscode.commands.executeCommand('kotaCubugu.panel.focus');
            await yenile(true);
        }),
        vscode.commands.registerCommand('kotaCubugu.claudeIzni', izinSor),
        vscode.commands.registerCommand('kotaCubugu.ayarlar', () =>
            vscode.commands.executeCommand('workbench.action.openSettings', `@ext:${ctx.extension.id}`)),
        // Ayar değişince panel yeniden paketleme gerekmeden hemen güncellenir.
        vscode.workspace.onDidChangeConfiguration(e => { if (e.affectsConfiguration('kotaCubugu')) ciz(); }),
        // Panelden: bir hizmeti bir sıra yukarı (-1) ya da aşağı (+1) taşır.
        vscode.commands.registerCommand('kotaCubugu.tasi', async (kod, yon) => {
            const sira = sirala(HIZMETLER, ctx.globalState.get(SIRA)).map(h => h.kod);
            const i = sira.indexOf(kod), j = i + (yon < 0 ? -1 : 1);
            if (i < 0 || j < 0 || j >= sira.length) return;
            [sira[i], sira[j]] = [sira[j], sira[i]];
            await ctx.globalState.update(SIRA, sira);
            ciz();
        })
    );

    ciz();
    eskiAyarlariTasi();
    claudePlani().then(p => { ccPlan = p; ciz(); });
    yenile(false);
    if (ctx.globalState.get(IZIN) === undefined) izinSor();
}

function deactivate() { }

module.exports = { activate, deactivate, kalanSure, yenilenmeMetni, once, cubuk, kisaSure, kisaOnce, sirala, sifirSaati };
