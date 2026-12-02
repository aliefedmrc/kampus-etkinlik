# Kampüs Etkinlikleri API — Sprint 10

Öğrenci numarası **2416501079**

Express ve Mongoose ile MongoDB üzerinde etkinlik yönetimi. Kullanıcı kaydı, JWT ile giriş ve etkinlik sahipliği kontrolü içerir.

## Kurulum

Node.js 20 veya üzeri gerekir. `backend/` içinde:

```bash
npm install
```

Mevcut `.env` dosyasını koru. İlk kurulumda `.env.example` dosyasını `.env` olarak kopyalayıp `MONGODB_URI` alanına kendi bağlantını yaz. Atlas'ta kullandığın IP adresi izin listesinde olmalı.

```bash
npm run setup:jwt
npm run seed
npm run dev
```

`setup:jwt`, `.env` içinde JWT ayarları eksikse rastgele bir anahtar ve `JWT_EXPIRES_IN=1h` ekler. MongoDB adresini ve mevcut JWT ayarlarını korur; anahtarı ekrana yazmaz. Sunucu, `JWT_SECRET` veya geçerli bir süre olmadan açılmaz. Kodda yedek secret yoktur.

`seed`, **kullanıcıları ve etkinlikleri siler**, parolası rastgele üretilip bcrypt ile hash'lenen bir örnek kullanıcı ve ona ait altı etkinlik oluşturur. İki etkinlik geçmiş tarihlidir. Seed kullanıcısıyla giriş yapmak gerekmez; `/auth/register` ile kendi deneme hesabını oluştur. Seed tekrar çalıştırılabilir. Normal açılışta yalnızca `npm run dev` yeterlidir.

Windows PowerShell, `npm.ps1` çalıştırmayı engellerse aynı komutlarda `npm.cmd` kullan.

DNS kaynaklı Atlas bağlantı sorunu olan ortamda, backend klasöründe:

```powershell
node -e "require('node:dns').promises.setServers(['1.1.1.1','8.8.8.8']); import('./src/seed.js')"
node -e "require('node:dns').promises.setServers(['1.1.1.1','8.8.8.8']); import('./src/server.js')"
```

## API sözleşmesi

| Metot | Adres | Erişim | Başarı / hata |
| --- | --- | --- | --- |
| GET | `/health` | Herkese açık | 200 ve öğrenci numarası |
| POST | `/auth/register` | Herkese açık | 201; eksik alan/kısa parola 400, aynı e-posta 409 |
| POST | `/auth/login` | Herkese açık | 200 `{ token, user }`; hatalı giriş 401 |
| GET | `/auth/me` | Bearer token | 200 kullanıcı; geçersiz token 401 |
| GET | `/events` | Herkese açık | 200, tarihe göre sıralı |
| GET | `/events?search=atölye&category=Atölye` | Herkese açık | 200, filtrelenmiş liste |
| GET | `/events/upcoming` | Herkese açık | 200; bugün ve sonrası, tarih/saat sıralı |
| GET | `/events/:id` | Herkese açık | 200; geçersiz/olmayan kimlik 404 |
| POST | `/events` | Bearer token | 201; token yok/geçersiz 401, hatalı veri 400 |
| PATCH | `/events/:id` | Bearer token ve sahiplik | 200; 401, 403, 404 veya hatalı veri için 400 |
| DELETE | `/events/:id` | Bearer token ve sahiplik | 204, gövde yok; 401, 403 veya 404 |

Hata biçimi her yerde `{ "error": { "message": "…" } }`.

Kayıtta `name`, `email`, `password` gerekir. Parola en az 6 karakter olmalı; bcrypt'in 72 bayt sınırını aşan parolalar 400 ile reddedilir. E-posta trim/lowercase ile normalize edilir ve benzersiz indeksle korunur. Aynı anda yinelenen kayıt isteklerinden biri de 409 alır. Parola yalnızca `passwordHash` olarak saklanır. Kullanıcı yanıtı yalnızca `_id`, `name`, `email` içerir; hash hiçbir yanıta eklenmez.

Giriş için `email` ve `password` gönderilir. Yanlış parola ve olmayan e-posta aynı `401` yanıtını verir: `Invalid email or password`. JWT payload'ında kullanıcı kimliği `sub` olarak, ayrıca `iat` ve `exp` bulunur. Korumalı istekte `Authorization: Bearer <token>` kullanılır. İmza ve süre `verify` ile kontrol edilir; bozuk, Bearer öneksiz, başka anahtarla imzalanmış ve süresi dolmuş token'lar 401 alır. Silinmiş kullanıcı da kabul edilmez.

Etkinlik oluştururken `owner` token'daki kullanıcıdır; body'de verilen owner yok sayılır. PATCH/DELETE önce etkinliği bulur (yoksa 404), sonra sahibini karşılaştırır (farklıysa 403). PATCH yalnızca gönderilen alanları değiştirir. `_id`, `owner`, `createdAt`, `updatedAt`, `__v`, MongoDB operatörleri ve bilinmeyen alanlar değiştirilemez.

Etkinlikte `title`, `category`, `date` zorunludur. Kategoriler `Seminer`, `Atölye`, `Söyleşi`, `Yarışma`; katılım türleri `yuz-yuze`, `online`, `hibrit`. Tarih istek/yanıtta `GG-AA-YYYY`, veritabanında gerçek Date'tir. Yanlış biçim ve geçersiz takvim günü 400 döndürür. UTC gün sınırı kullanılır. Eski Sprint 8 tarih metinleri bağlantı sırasında Date türüne dönüştürülür.

`search` başlıkta harf büyüklüğünü ayırmadan düz metin arar; `category` ile birlikte çalışır. Sprint 9'daki `q` (başlık/yer/açıklama), `minCapacity` ve `mode` filtreleri de kullanılabilir.

## Test

```bash
npm test
```

Sunucu açıkken, ikinci terminalde:

```bash
npx --yes newman run requests/kampus-api.json --reporters cli,json --reporter-json-export requests/run-results.json
```

PowerShell için `npx.cmd` kullanılabilir. Koleksiyon **projenin Sprint 10 kontrol dosyasıdır**, hocanın resmî koleksiyonu değildir. Slayttaki sözleşmeyi 36 istek ve 108 test ile denetler. A ve B kullanıcılarını her çalıştırmada benzersiz e-postalarla oluşturur, token'ları değişkenlere kaydeder ve deneme etkinliğini sonunda siler. Seed kayıtları korunur. `requests/run-results.json` bu koleksiyonun Newman raporudur.

Resmî Sprint 10 koleksiyonu paylaşıldığında sunucu açıkken ayrıca çalıştırılmalıdır. Sprint 9 koleksiyonunun tokensız POST/PATCH/DELETE beklentileri bu sprintin sözleşmesiyle değişmiştir; GET adresleri açık kalır.

Elle kontrol: A ve B kaydolup giriş yapar. A etkinlik oluşturur. B'nin PATCH ve DELETE istekleri 403, A'nın PATCH isteği 200, DELETE isteği 204 alır. Yanlış imzalı ve süresi dolmuş token kontrolleri `npm test` içindedir. Verilerin kalıcılığını denemek için sunucuyu yeniden başlat; bu sırada seed çalıştırma.

`.env`, gerçek Atlas bağlantısı ve JWT anahtarı Git'e eklenmez. `.env.example` yalnızca alan adlarını ve yerel örnek adresi içerir.
