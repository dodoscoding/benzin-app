# Garaj

Uygulamada **Araç bilgileri → Garajdan görsel seç** ile araç seçilir. Arama ve listeleme sırasında fotoğraf isteği yapılmaz. Bir model açılınca tek ön çapraz PNG yüklenir. Renk seçimi, HEX girişi ve boyama cihazda çalışır. Kırmızı kaynak görseldir. Diğer renkler yaklaşık gösterilir. Ford Transit kasası henüz doğrulanmadı.

**Görseli seç** ile forma dönün. **Kaydet** seçili araç kimliğini ve rengini SQLite'a yazar. **Vazgeç** kayıtlı seçimi değiştirmez. Uygulama son açılan tek kaynak görseli önbellekte tutar. Çevrimdışıyken başka bir modele geçmek için bağlantı gerekir. Ana ekrandan **Araç bilgileri · Garaj** ile forma dönülür. Örnek ekranlar genel kasa görsellerini kullanır.

## Görsel kaynağı

Uygulama varsayılan olarak `app/src/garage/catalog.json` içindeki `png` adresine doğrudan HTTPS GET isteği yapar. API anahtarı veya ayrı sunucu gerekmez. Görseli barındıran CarImagery bu istek sırasında IP adresini ve istenen görseli görebilir. Renk kodu cihazda kalır. [API belgeleri](https://carimageryapi.com/docs) ve [görsel kullanım koşulları](https://carimageryapi.com/terms) geçerlidir. Bağlantılar uygulama içi görüntüleme için kullanılır. Görselleri bağımsız koleksiyon olarak dağıtmayın.

## Test

Uygulama klasöründe `npm test` ağ erişimi gerektirmeyen kontrolleri çalıştırır. `GARAGE_TEST_CDN=1 npm test` gerçek HTTPS bağlantılarını ve her araçta sekiz rengi sınar. Yerel orijinaller varsa `GARAGE_COMPARE_LOCAL=1` eklemek PNG dosyalarının baytlarını da karşılaştırır.

## İsteğe bağlı yerel geliştirme

Proje kökünde Git dışında tutulan `garage-assets/<id>.png` dosyalarını kullanmak için uygulama klasöründe `EXPO_PUBLIC_GARAGE_LOCAL=1 npx expo start --localhost --port 8196` çalıştırın. İkinci terminalde aynı klasörde `GARAGE_TEST_PORT=8196 npm test` ile Metro rotasını sınayabilirsiniz. Dosya biçimi 600 × 400, 8 bit RGBA, kırmızı gövde ve saydam arka plandır.

`EXPO_PUBLIC_GARAGE_URL` tanımlıysa HTTPS dizini varsayılan kaynağın önüne geçer. Uygulama bu adrese `/<id>.png` ekler. Bu değer herkese açıktır ve anahtar içermemelidir.
