'use strict';
// Üç hizmetin kotasını okur. VS Code'a bağlı değildir (node ile tek başına denenebilir).
// Her okuyucu { pencereler: [{ ad, kullanilan, sifirlanma }], zaman } ya da { hata } döndürür.

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const http = require('http');
const https = require('https');

const HOME = os.homedir();

const yuzde = x => Math.max(0, Math.min(100, Math.round(Number(x) || 0)));
const buyukHarf = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

function istek(mod, secenek, govde, zamanAsimi) {
    return new Promise((coz, reddet) => {
        const basliklar = { ...secenek.headers };
        if (govde != null) basliklar['Content-Length'] = Buffer.byteLength(govde);
        const r = mod.request({ ...secenek, headers: basliklar, timeout: zamanAsimi }, yanit => {
            const parcalar = [];
            let boy = 0;
            yanit.on('data', p => {
                boy += p.length;
                if (boy > 2e6) r.destroy(new Error('yanıt çok büyük'));
                else parcalar.push(p);
            });
            yanit.on('end', () => {
                let data = null;
                try { data = JSON.parse(Buffer.concat(parcalar).toString('utf8')); } catch (e) { /* JSON değil */ }
                coz({ status: yanit.statusCode, data, retryAfter: Number(yanit.headers['retry-after']) || 0 });
            });
        });
        r.on('error', reddet);
        r.on('timeout', () => r.destroy(new Error('zaman aşımı')));
        r.end(govde == null ? undefined : govde);
    });
}

function dakikaAdi(dk) {
    if (!dk) return 'pencere';
    if (dk === 10080) return 'hafta';
    if (dk % 1440 === 0) return `${dk / 1440} gün`;
    if (dk % 60 === 0) return `${dk / 60} saat`;
    return `${dk} dk`;
}

// ---------- Antigravity: yerel hub, anahtar daemon/hub_<port>.json dosyasında ----------

const AG_DIZINLERI = ['antigravity', 'antigravity-cli'].map(d => path.join(HOME, '.gemini', d, 'daemon'));

function surecCanli(pid) {
    try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

async function canliHublar() {
    const liste = [];
    for (const dizin of AG_DIZINLERI) {
        let adlar;
        try { adlar = await fsp.readdir(dizin); } catch (e) { continue; }
        for (const ad of adlar) {
            if (!/^hub_\d+\.json$/.test(ad)) continue;
            const dosya = path.join(dizin, ad);
            try {
                const [st, metin] = await Promise.all([fsp.stat(dosya), fsp.readFile(dosya, 'utf8')]);
                const j = JSON.parse(metin);
                if (Number.isInteger(j.pid) && Number.isInteger(j.httpPort) && typeof j.csrfToken === 'string' && surecCanli(j.pid)) {
                    liste.push({ pid: j.pid, port: j.httpPort, anahtar: j.csrfToken, zaman: st.mtimeMs });
                }
            } catch (e) { /* yarım yazılmış ya da bozuk dosya */ }
        }
    }
    return liste.sort((a, b) => b.zaman - a.zaman); // en yeni hub önce
}

function grupAdi(ad) {
    return String(ad || 'Model').replace(/\s*models?$/i, '').replace(/\s+and\s+/i, '/');
}

function agPencereAdi(pencere, ad) {
    const sozluk = { '5h': '5 saat', weekly: 'hafta', daily: 'gün', monthly: 'ay' };
    return sozluk[pencere] || pencere || ad || 'pencere';
}

function agCagri(hub, yontem, govde) {
    return istek(http, {
        host: '127.0.0.1', port: hub.port, method: 'POST',
        path: `/exa.language_server_pb.LanguageServerService/${yontem}`,
        headers: { 'Content-Type': 'application/json', 'Connect-Protocol-Version': '1', 'X-Codeium-Csrf-Token': hub.anahtar }
    }, JSON.stringify(govde), 8000);
}

// Hesap tipi (ör. "Google AI Pro"); okunamazsa boş, kota okumasını bozmaz.
async function agPlani(hub) {
    try {
        const r = await agCagri(hub, 'GetUserStatus', { metadata: { ideName: 'antigravity', extensionName: 'antigravity', locale: 'en' } });
        const u = (r.data && r.data.userStatus) || {};
        const t = u.userTier || {};
        const p = (u.planStatus && u.planStatus.planInfo) || {};
        return String(t.description || t.name || p.planName || '').slice(0, 60);
    } catch (e) {
        return '';
    }
}

async function antigravityOku() {
    const hublar = await canliHublar();
    if (!hublar.length) return { hata: 'Antigravity açık değil' };
    let son = '';
    for (const hub of hublar) {
        try {
            const r = await agCagri(hub, 'RetrieveUserQuotaSummary', {});
            const yanit = r.data && r.data.response;
            if (r.status !== 200 || !yanit) { son = `HTTP ${r.status}`; continue; }
            const gruplar = Array.isArray(yanit.groups) ? yanit.groups
                : Array.isArray(yanit.buckets) ? [{ displayName: 'Antigravity', buckets: yanit.buckets }] : [];
            const pencereler = [];
            for (const g of gruplar) {
                for (const b of (g && g.buckets) || []) {
                    if (!b || b.disabled === true || typeof b.remainingFraction !== 'number') continue;
                    pencereler.push({
                        ad: `${grupAdi(g.displayName)} · ${agPencereAdi(b.window, b.displayName)}`,
                        kullanilan: yuzde((1 - b.remainingFraction) * 100),
                        sifirlanma: typeof b.resetTime === 'string' ? b.resetTime : null
                    });
                }
            }
            if (!pencereler.length) { son = 'kota bilgisi boş'; continue; }
            return { pencereler, zaman: Date.now(), plan: await agPlani(hub) };
        } catch (e) { son = e.message; }
    }
    return { hata: `Antigravity cevap vermedi (${son})` };
}

// ---------- Codex: ~/.codex/sessions/YYYY/MM/DD/*.jsonl içindeki son rate_limits olayı ----------

async function altDizinler(dizin) {
    try {
        return (await fsp.readdir(dizin, { withFileTypes: true }))
            .filter(e => e.isDirectory()).map(e => e.name).sort().reverse();
    } catch (e) { return []; }
}

async function sonCodexDosyalari(adet) {
    const kok = path.join(HOME, '.codex', 'sessions');
    const dosyalar = [];
    for (const yil of await altDizinler(kok)) {
        for (const ay of await altDizinler(path.join(kok, yil))) {
            for (const gun of await altDizinler(path.join(kok, yil, ay))) {
                const d = path.join(kok, yil, ay, gun);
                let adlar = [];
                try { adlar = await fsp.readdir(d); } catch (e) { /* atla */ }
                for (const ad of adlar) {
                    if (!ad.endsWith('.jsonl')) continue;
                    try { dosyalar.push({ yol: path.join(d, ad), zaman: (await fsp.stat(path.join(d, ad))).mtimeMs }); } catch (e) { /* atla */ }
                }
                if (dosyalar.length >= adet) return dosyalar.sort((a, b) => b.zaman - a.zaman).slice(0, adet);
            }
        }
    }
    return dosyalar.sort((a, b) => b.zaman - a.zaman);
}

async function dosyaKuyrugu(yol, bayt) {
    const fh = await fsp.open(yol, 'r');
    try {
        const { size } = await fh.stat();
        const boy = Math.min(size, bayt);
        const tampon = Buffer.alloc(boy);
        await fh.read(tampon, 0, boy, size - boy);
        const metin = tampon.toString('utf8');
        return boy < size ? metin.slice(metin.indexOf('\n') + 1) : metin; // yarım ilk satırı at
    } finally {
        await fh.close();
    }
}

function codexPenceresi(w, olayZamani) {
    let sifir = null;
    if (typeof w.resets_at === 'number') sifir = w.resets_at > 1e12 ? w.resets_at : w.resets_at * 1000;
    else if (typeof w.resets_in_seconds === 'number' && olayZamani) sifir = olayZamani + w.resets_in_seconds * 1000;
    const doldu = sifir !== null && sifir <= Date.now(); // pencere yenilendiyse kullanılan sıfırdır
    return {
        ad: dakikaAdi(w.window_minutes),
        kullanilan: doldu ? 0 : yuzde(w.used_percent),
        sifirlanma: sifir !== null && !doldu ? new Date(sifir).toISOString() : null
    };
}

async function codexOku() {
    for (const dosya of await sonCodexDosyalari(8)) {
        let satirlar;
        try { satirlar = (await dosyaKuyrugu(dosya.yol, 512 * 1024)).split('\n'); } catch (e) { continue; }
        for (let i = satirlar.length - 1; i >= 0; i--) {
            if (!satirlar[i].includes('"rate_limits"')) continue;
            let o;
            try { o = JSON.parse(satirlar[i]); } catch (e) { continue; }
            const rl = o && o.payload && o.payload.rate_limits;
            if (!rl || !(rl.primary || rl.secondary)) continue;
            const olay = Date.parse(o.timestamp) || dosya.zaman;
            return {
                pencereler: [rl.primary, rl.secondary].filter(Boolean).map(w => codexPenceresi(w, olay)),
                zaman: olay,
                plan: buyukHarf(String(rl.plan_type || '').slice(0, 40))
            };
        }
    }
    return { hata: 'Codex günlüğünde kota bilgisi yok (Codex bir kez kullanılınca gelir)' };
}

// ---------- Claude Code: ~/.claude/.credentials.json anahtarıyla api.anthropic.com/api/oauth/usage ----------
// Yalnız kullanıcı izin verdiyse çağrılır. Anahtar okunur, saklanmaz, değiştirilmez; yalnız Anthropic'e gider.

// Hesap tipi ~/.claude.json → oauthAccount'tan (anahtar dosyası değil; izin gerekmez). Ör. default_claude_max_5x → "Max 5x".
function claudePlanAdi(hesap) {
    const a = hesap || {};
    const kademe = String(a.userRateLimitTier || a.organizationRateLimitTier || '');
    const m = kademe.match(/claude_(max|pro|team|enterprise)(?:_(\d+x))?/i);
    if (m) return buyukHarf(m[1].toLowerCase()) + (m[2] ? ` ${m[2]}` : '');
    return buyukHarf(String(a.organizationType || '').replace(/^claude_/, '').slice(0, 40));
}

async function claudePlani() {
    try {
        const c = JSON.parse(await fsp.readFile(path.join(HOME, '.claude.json'), 'utf8'));
        return claudePlanAdi(c.oauthAccount);
    } catch (e) {
        return '';
    }
}

// Sınırlar yanıttaki `limits` listesinden (gerçek yanıt 2026-11-26):
//   { kind: "session" | "weekly_all" | "weekly_scoped", group, percent, resets_at, scope: { model: { display_name: "Fable" }, surface } }
// Liste yoksa eski biçime düşülür: five_hour / seven_day / seven_day_<model> içinde utilization.
function kapsamAdi(scope) {
    if (!scope || typeof scope !== "object") return "";
    const ad = x => (x && typeof x === "object" ? x.display_name || x.id : x);
    return [ad(scope.model), ad(scope.surface)].filter(x => typeof x === "string" && x).join(" · ").slice(0, 60);
}

function claudeSiniri(l) {
    const tur = String(l.kind || "");
    const temel = tur === "session" ? "5 saat" : l.group === "weekly" || tur.startsWith("weekly") ? "hafta" : tur || "sınır";
    const kapsam = kapsamAdi(l.scope);
    return {
        ad: kapsam ? `${temel} · ${kapsam}` : temel,
        kullanilan: yuzde(l.percent),
        sifirlanma: typeof l.resets_at === "string" ? l.resets_at : null
    };
}

function claudePencereleri(data) {
    const liste = Array.isArray(data && data.limits) ? data.limits.filter(l => l && typeof l.percent === "number") : [];
    if (liste.length) return liste.map(claudeSiniri);
    const pencereler = [];
    for (const [anahtar, w] of Object.entries(data || {})) {
        const m = anahtar.match(/^(five_hour|seven_day)(?:_(.+))?$/);
        if (!m || !w || typeof w.utilization !== "number") continue;
        const model = m[2] ? m[2].split("_").map(buyukHarf).join(" ") : "";
        pencereler.push({
            ad: (m[1] === "five_hour" ? "5 saat" : "hafta") + (model ? ` · ${model}` : ""),
            kullanilan: yuzde(w.utilization),
            sifirlanma: typeof w.resets_at === "string" ? w.resets_at : null
        });
    }
    return pencereler;
}

// Günlüğe kısa özet: hangi sınırlar geldi (yanıtta anahtar yok).
function claudeOzeti(data) {
    const liste = Array.isArray(data && data.limits) ? data.limits : [];
    if (liste.length) {
        return "Claude sınırları: " + liste.map(l => `${l && l.kind}${kapsamAdi(l && l.scope) ? `(${kapsamAdi(l.scope)})` : ""}=${l && l.percent}`).join(", ");
    }
    const dolu = Object.entries(data || {}).filter(([, v]) => v !== null && v !== undefined).map(([k]) => k);
    return `Claude yanıtında limits yok; dolu alanlar: ${dolu.join(", ")}`;
}

async function claudeOku() {
    let o;
    try {
        o = JSON.parse(await fsp.readFile(path.join(HOME, '.claude', '.credentials.json'), 'utf8')).claudeAiOauth;
    } catch (e) {
        return { hata: 'Claude Code oturum dosyası bulunamadı' };
    }
    if (!o || typeof o.accessToken !== 'string' || !/^[\x21-\x7e]{10,4096}$/.test(o.accessToken)) {
        return { hata: 'Claude Code oturum açmamış' };
    }
    if (o.expiresAt && Date.now() >= o.expiresAt - 60000) {
        return { hata: 'Oturum anahtarının süresi dolmuş; Claude Code bir kez kullanılınca yenilenir' };
    }
    const r = await istek(https, {
        host: 'api.anthropic.com', method: 'GET', path: '/api/oauth/usage',
        headers: { Authorization: `Bearer ${o.accessToken}`, 'anthropic-beta': 'oauth-2025-04-20' }
    }, null, 10000);
    if (r.status === 429) return { hata: 'Anthropic sorgu sınırı; sonra yeniden denenecek', bekleMs: Math.max(r.retryAfter * 1000, 10 * 60000) };
    if (r.status !== 200 || !r.data || (!r.data.five_hour && !Array.isArray(r.data.limits))) return { hata: `Kota sorgusu başarısız (HTTP ${r.status})` };
    return {
        pencereler: claudePencereleri(r.data),
        zaman: Date.now(),
        plan: await claudePlani(),
        gunluk: claudeOzeti(r.data)
    };
}

module.exports = {
    antigravityOku, codexOku, claudeOku, claudePlani,
    dakikaAdi, grupAdi, codexPenceresi, claudePlanAdi, claudePencereleri, claudeOzeti
};
