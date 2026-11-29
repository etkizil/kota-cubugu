# ETK's Kota Ekranı

Claude Code, Codex ve Antigravity kotasını tek durum çubuğu öğesinde gösterir: `CC 54% · CX 34% · AG 50%`.
Her hizmet için en dolu pencerenin kullanılan yüzdesi yazar; üzerine gelince tüm pencereler ve yenilenme süreleri görünür.
%80'de sarı, %95'te kırmızı olur. Tıklayınca soldaki **Kota** paneli açılır: her hizmet logosu ve hesap tipiyle,
her sınır için bir çubukla görünür. Panel kompakttır, yazı yerine simge kullanır (anlamları üzerine gelince görünür):

- ⏳ + `2s 57d (17:22)`: yenilenmeye kalan süre ve yenilenme anı (bugünse saat, 7 gün içindeyse `Cmt 08:00`, sonrasıysa `12 Ara 08:00`); ✓: pencere yenilendi
- 🕒 + `5d`: verinin yaşı (`d` dakika, `s` saat, `g` gün)
- Başlıkta ad yanında son güncelleme saati; ↻ yeniler (sürerken döner); 🔒 + "İzin ver": Claude Code kotası kapalı; ⚠: hata

Çubuk ısı haritası gibi renk geçişlidir: yeşil, çimen yeşili, sarı, kehribar, turuncu ve kırmızı; doldukça kırmızıya doğru açılır.
Bir değer değişince çubuk birkaç saniye tepeleri rastgele yükseklikte bir dalgayla yeni değerine kayar. ↻ ile elle yenileyince değerler aynı kalsa da bütün çubuklar dalgalanıp durulur; yenilendiği böyle anlaşılır (sistemde "hareketi azalt" açıksa dalga olmaz).
Bir hizmetin üzerine gelince çıkan ˄ ˅ düğmeleri onu yukarı/aşağı taşır; sıra saklanır, durum çubuğu da aynı sırayı izler.

İpucunda her hizmetin hesap tipi de yazar (ör. Claude Code · Max 5x, Codex · Free, Antigravity · Google AI Pro).
Claude Code sınırları yanıttaki `limits` listesinden gelir: `session` → "5 saat", `weekly_all` → "hafta",
`weekly_scoped` + model → "hafta · Fable" gibi. Gelen sınırların kısa özeti **Output → ETK's Kota Ekranı** kanalına yazılır.

## Veriyi nereden okur

| Hizmet | Kaynak | Ağ |
|---|---|---|
| Antigravity | `~/.gemini/antigravity/daemon/hub_<port>.json` (süreci açık olan en yeni hub) → yerel `RetrieveUserQuotaSummary` | yalnız 127.0.0.1 |
| Codex | `~/.codex/sessions/…/*.jsonl` içindeki son `rate_limits` olayı (Codex en son kullanıldığındaki değer) | yok |
| Claude Code | `~/.claude/.credentials.json` oturum anahtarı → `api.anthropic.com/api/oauth/usage`; hesap tipi `~/.claude.json` → `oauthAccount` | yalnız Anthropic |

Claude Code kısmı ilk açılışta izin sorar; izin verilmezse `CC` hiç görünmez.
Komut: **ETK's Kota Ekranı: Claude Code iznini değiştir**. Anahtar saklanmaz ve değiştirilmez.

## Ayarlar

Panel başlığındaki ⚙ ya da **Ayarlar → ETK's Kota Ekranı**. Değişiklik panele hemen yansır.

| Ayar | Varsayılan | Ne yapar |
|---|---|---|
| `kotaCubugu.yenilemeSaniye` | 60 | Codex ve Antigravity yenileme aralığı, saniye (en az 30). Claude Code en sık 5 dakikada bir sorulur. |
| `kotaCubugu.dalga` | açık | Değer değişince çubuk dalgalanarak kayar; kapalıyken doğrudan atlar. |
| `kotaCubugu.dalgaElleYenilemede` | açık | ↻ ile yenileyince bütün çubuklar dalgalanıp durulur. |
| `kotaCubugu.dalgaYuksekligi` | 3.5 | En yüksek tepenin boyu, piksel (0.5–10). |
| `kotaCubugu.rastgelelik` | 88 | Tepe yüksekliklerinin rastgeleliği, % (0 = eşit tepeler, 100 = bazıları düz). |
| `kotaCubugu.dalgaSuresi` | 3.2 | Dalganın durulma süresi, saniye (1–10). |
| `kotaCubugu.dalgaBoyu` | 20 | İki tepe arası, piksel (6–80). |
| `kotaCubugu.dalgaHizi` | 1.5 | Akış hızı, saniyede geçen tepe (0.2–5). |
| `kotaCubugu.cubukKalinligi` | 4 | Çubuk kalınlığı, piksel (1–10). |
| `kotaCubugu.renk` | ısı haritası | Isı haritası (yeşil → kırmızı) ya da tema rengi. |
| `kotaCubugu.sifirlanmaSaati` | açık | Kalan sürenin yanında `(17:22)` gibi sıfırlanma anı. |

Eski sürümlerdeki kelime değerleri (`yuksek`, `cok` gibi) ilk açılışta kendiliğinden sayıya çevrilir.

## Kurulum

```text
npx --yes @vscode/vsce package --allow-missing-repository --skip-license
"%LOCALAPPDATA%\Programs\Antigravity IDE\bin\antigravity-ide.cmd" --install-extension kota-cubugu-<sürüm>.vsix
```

Sonra pencereyi yeniden yükle (**Developer: Reload Window**).

## Not

Resmi bir eklenti değildir; Anthropic, OpenAI ve Google ile bağlantısı yoktur. Hizmet logoları sahiplerine aittir ve
yalnız hangi hizmetin gösterildiğini belirtmek için kullanılır. Kota bilgileri bu hizmetlerin belgelenmemiş
uç noktalarından ve yerel dosyalarından okunur; sağlayıcılar değiştirirse çalışmayabilir.

Lisans: [MIT](LICENSE)
