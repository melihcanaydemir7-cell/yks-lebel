# OKX Coin Seçici ve Emir Botu

Yapay zekâ kullanmayan, kurallarla çalışan bir spot al-sat botu. Sermayeyi 5 slota böler.
Boş bir slot olduğunda coinleri tarar, en yüksek puanlıyı alır ve koruma emirlerini
**hemen borsaya** koyar. Bot kapansa bile zarar kes ve kâr al emirleri OKX'te durmaya devam eder.

> ⚠️ Bu bot kâr garantisi vermez. Önce **demo modda** (sahte para) çalıştır.
> Gerçek paraya ancak sonuçları gördükten sonra ve küçük miktarla geç.

## Nasıl çalışır

```
Tara → Seç → Al → Koruma emirlerini koy → Bekle
  ↑                                         │
  └──────── Satış oldu, slot boşaldı ◄──────┘
```

**Coin seçimi** (`config.yaml` → `scoring`):
1. OKX'teki tüm USDT paritelerinden stablecoinler, kaldıraçlı tokenlar, düşük hacimliler
   ve son 7 günde işlem yapılmış coinler elenir.
2. Son 24 saatte +%25'ten, son 7 günde +%60'tan fazla çıkmış coinler elenir (zirveden alma).
3. 20 günlük ortalamanın altındaki coinler elenir.
4. Kalanlar puanlanır: son 7 ve 30 günde BTC'den ne kadar iyi gittiği, hacmin ne kadar arttığı.
5. **Piyasa filtresi:** BTC 50 günlük ortalamasının altındaysa yeni alım yapılmaz.

**Çıkış kuralları** (`config.yaml` → `exits`), hepsi borsada emir olarak:
| Durum | Ne olur |
|---|---|
| Fiyat −%10 | Hepsi satılır (zarar kes) |
| Fiyat +%12 | %25'i satılır, zarar kes emri kaldırılır |
| Sonrasında | Kalan %75 için iz süren stop: fiyat tepeden %8 düşünce satılır |
| 30 gün doldu | Ne olursa olsun satılır |

## Kurulum

Python 3.10 veya üstü gerekir.

```bash
cd crypto-bot
pip install -r requirements.txt
cp .env.example .env      # sonra .env dosyasını doldur
```

### 1. API anahtarı

OKX → Profil → **API** → Anahtar oluştur:
- İzinler: **yalnızca "Trade" (İşlem)**. **"Withdraw" (Para çekme) KAPALI.**
- Mümkünse IP kısıtlaması ekle (botu çalıştıracağın sunucunun IP'si).
- Demo için: OKX'te **Demo Trading** moduna geçip anahtarı orada oluştur.

Anahtarı, gizli anahtarı ve parolayı (passphrase) `.env` dosyasına yaz.
`.env` dosyasını kimseyle paylaşma.

> **OKX TR notu:** OKX TR farklı bir API adresi kullanıyorsa `config.yaml` içindeki
> `exchange.base_url` değerini değiştir. OKX TR'nin API sunup sunmadığını hesabından kontrol et.

### 2. Telegram bildirimi (isteğe bağlı)

Telegram'da @BotFather ile bir bot oluştur ve verdiği token'ı `TELEGRAM_BOT_TOKEN` alanına yaz.
Kendi chat id'ni öğren (ör. @userinfobot) ve `TELEGRAM_CHAT_ID` alanına yaz.
Her alım, kâr al ve kapanışta mesaj gelir.

## Kullanım

```bash
python -m bot scan          # Şu an en iyi 10 coini gösterir. Alım yapmaz, API anahtarı gerekmez.
python -m bot scan -v       # Elenen coinleri ve nedenlerini de gösterir
python -m bot run           # Botu başlatır (sürekli çalışır)
python -m bot status        # Bakiye, açık pozisyonlar, son işlemler
python -m bot panic         # ACİL DURDURMA: her şeyi piyasadan satar, alımı durdurur
python -m bot resume        # Acil durdurmadan sonra alımı tekrar açar
```

Önerilen sıra:
1. `scan` ile birkaç gün boyunca bot hangi coinleri seçiyor, izle.
2. `config.yaml` içinde `demo: true` iken `run` ile 2-4 hafta demo hesapta çalıştır.
3. Sonuçlar iyiyse `demo: false` yap, gerçek hesabın API anahtarını gir ve küçük parayla başla.

## 7/24 çalıştırma

Ucuz bir Linux sunucu (VPS, ayda ~4-6 $) önerilir. Sunucuda botu bir servis olarak
çalıştırırsan çökse ya da sunucu yeniden başlasa bile otomatik açılır.

`/etc/systemd/system/cryptobot.service`:
```ini
[Unit]
Description=OKX coin bot
After=network-online.target

[Service]
WorkingDirectory=/home/KULLANICI/crypto-bot
ExecStart=/usr/bin/python3 -m bot run
Restart=always
RestartSec=30

[Install]
WantedBy=multi-user.target
```
```bash
sudo systemctl enable --now cryptobot
journalctl -u cryptobot -f     # canlı kayıtları izle
```

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `config.yaml` | Tüm ayarlar (yüzdeler, slot sayısı, puanlama ağırlıkları) |
| `.env` | API anahtarları (gizli) |
| `state.json` | Botun açık pozisyonları ve geçmişi (bot yazar, elle değiştirme) |
| `bot.log` | Kayıtlar |
| `bot/strategy.py` | Coin seçme kuralları |
| `bot/trader.py` | Alım, koruma emirleri, takip, satış |
| `bot/okx.py` | OKX API bağlantısı |

## Bilinen sınırlar

- Kapanan işlemlerdeki kâr/zarar **yaklaşık** hesaplanır (tetik fiyatı veya son fiyat üzerinden).
  Kesin rakamlar için OKX'teki işlem geçmişine bak.
- Bot sadece kendi açtığı pozisyonları yönetir. Hesapta elle aldığın coinlere dokunmaz.
- Testler (`python -m pytest`) sahte bir borsayla çalışır. Gerçek OKX bağlantısı
  önce demo hesapta denenmeli.
