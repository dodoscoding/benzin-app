# Yerel yakıt API’si

Proje kökünde Node.js 24 ile `node server/fuel.mjs` çalıştırın. Sunucu yalnızca Mac’in 127.0.0.1 adresinde 8792 numaralı portu dinler. iPhone Simulator aynı adresi kullanır. Fiziksel iPhone bu adresten Mac'e bağlanamaz.

Benzin'in iOS geliştirme sürümünde **Sürüş testi → Yakıt simülasyonu → Yerel API’ye bağlan** yolunu izleyin. Bağlantı kurulunca **Yerel API · Bağlı** görünür. Marka düğmeleri aynı sunucudaki üç ayrı sanal aracı seçer. Motor durumuna dokunmak sanal motoru açar veya kapatır. Sürüş düğmeleri tek adımda mesafe ekler. Yakıt bittiğinde mesafe sınırlanır ve motor kapanır. Dolum da motoru kapatır. Fiyat cihazda hesaplanır ve sunucuya gönderilmez.

| Model | Başlangıç | 50 km sonrası | Menzil | 2 €/L maliyeti |
|---|---:|---:|---:|---:|
| BMW 320i | 38,35 L | 34,75 L | 482 km | 7,20 € |
| Mercedes C200 | 31,68 L | 27,63 L | 341 km | 8,10 € |
| Mazda 3 | 36,72 L | 33,52 L | 523 km | 6,40 € |

## Veri akışı

Tüm isteklerde `X-Benzin-Test: 1` gerekir. Tarayıcı kaynaklı Origin başlığı kabul edilmez. `POST /session` beş dakikalık bir deneme anahtarı döndürür. Diğer çağrılarda `Authorization: Bearer <token>` kullanılır. Bu mekanizma yalnızca hata senaryolarını denemek içindir. Gerçek üretici anahtarı kullanmayın.

- `GET /vehicles` üç araç ve ortak sürüm kimliği döndürür. `ml`, `used`, `added` ve `last` mililitre cinsindendir. Son hareket sürüşte negatif, dolumda pozitiftir.
- `POST /vehicles/bmw`, `/vehicles/mercedes` veya `/vehicles/mazda` için son sürümü `If-Match` başlığında gönderin. Örnek gövde `{"action":50}`. Kabul edilen eylemler 10, 50, start, stop, fill, add10 ve reset. Eski sürümle yazma girişimi 409 döndürür.
- `DELETE /session` oturumu sonlandırır. Sunucunun bellek içindeki araç durumu değişmez. Uygulama yeniden açıldığında tekrar bağlanmak gerekir. Sunucuyu yeniden başlatmak üç aracı da sıfırlar.

## API testleri

Ekranın altındaki deneme düğmeleri kontrollü hata üretir. Oturum süresi dolduğunda istemci bir kez yeniler. Kota testi tüm sanal araçları beş saniye bekletir. Hatalı yanıt son geçerli verinin yerine yazılmaz. Bağlantı kesildiğinde son okuma veya örnek başlangıç verisiyle yerel hesaplama yapılır. **Yenile** sunucudaki duruma geri döner. Çevrimdışı denemeler sunucuya gönderilmez.

Sunucu testleri için `node --test server/fuel.test.mjs` komutunu çalıştırın. Ekran testi `app/tests/ios/FuelUITests.swift` dosyasındadır. Testte iOS Simulator’a kurulu Debug uygulaması, Metro ve yerel API gerekir. Gerçek GPS, araç hesabı ve canlı widget kullanılmaz.
