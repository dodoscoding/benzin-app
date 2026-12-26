# Garaj

Uygulamada **Araç bilgileri → Garajdan görsel seç** ile araç seçilir. Arama ve listeleme sırasında fotoğraf isteği yapılmaz. Bir model açılınca tek ön çapraz PNG yüklenir. Renk seçimi, HEX girişi ve boyama cihazda çalışır. Kırmızı kaynak görseldir. Diğer renkler yaklaşık gösterilir. Ford Transit kasası henüz doğrulanmadı.

**Görseli seç** ile forma dönün. **Kaydet** seçili araç kimliğini ve rengini SQLite'a yazar. **Vazgeç** kayıtlı seçimi değiştirmez. Ana ekrandan **Araç bilgileri · Garaj** ile forma dönülür. Örnek ekranlar genel kasa görsellerini kullanır.

## Açılışta araç görseli

Uygulama kaynak PNG’leri modele göre saklar. Ayrıca ana ekranda gösterilen son aracın boyanmış görselini ve tekerlek konumlarını cihazda tutar. Model ve renk eşleştiğinde açılışta bu kaydı kullanır. Kaynak PNG’ye veya ağ bağlantısına ihtiyaç duymaz. Hazır görsel yoksa kaynak yüklenebilir. Boyama ve tekerlek hesabı animasyon tamamlandığında veya atlandığında başlar. Bu ilk seferde araç kısa bir süre sonra görünür. **Tüm verileri sil** bu kayıtları da kaldırır.

Aşağıdaki kareler yıldız göründükten 350 ms sonra alındı. iPhone 17 simülatöründeki Release sürümünde gümüş Toyota Vitz ve yarım depo kullanıldı. Sıçrama, tek karede eklenen mavi alanın dolum sırasında ulaşılan en büyük mavi alana oranıdır. Süre, yıldızdan ilk belirgin doluma kadar geçen zamandır.

![Önce dolum bekliyor. Düzeltmeden sonra ilk ve sonraki açılışlarda dolum başlamış.](images/garage-opening.png)

## Görsel kaynağı

Uygulama varsayılan olarak `app/src/garage/catalog.json` içindeki `png` adresine doğrudan HTTPS GET isteği yapar. API anahtarı veya ayrı sunucu gerekmez. Görseli barındıran CarImagery bu istek sırasında IP adresini ve istenen görseli görebilir. Renk kodu cihazda kalır. [API belgeleri](https://carimageryapi.com/docs) ve [görsel kullanım koşulları](https://carimageryapi.com/terms) geçerlidir. Bağlantılar uygulama içi görüntüleme için kullanılır. Görselleri bağımsız koleksiyon olarak dağıtmayın.

## Test

Uygulama klasöründe `npm test` ağ erişimi gerektirmeyen kontrolleri çalıştırır. `GARAGE_TEST_CDN=1 npm test` gerçek HTTPS bağlantılarını ve her araçta sekiz rengi sınar. Yerel orijinaller varsa `GARAGE_COMPARE_LOCAL=1` eklemek PNG dosyalarının baytlarını da karşılaştırır.

## İsteğe bağlı yerel geliştirme

Proje kökünde Git dışında tutulan `garage-assets/<id>.png` dosyalarını kullanmak için uygulama klasöründe `EXPO_PUBLIC_GARAGE_LOCAL=1 npx expo start --localhost --port 8196` çalıştırın. İkinci terminalde aynı klasörde `GARAGE_TEST_PORT=8196 npm test` ile Metro rotasını sınayabilirsiniz. Dosya biçimi 600 × 400, 8 bit RGBA, kırmızı gövde ve saydam arka plandır.

`EXPO_PUBLIC_GARAGE_URL` tanımlıysa HTTPS dizini varsayılan kaynağın önüne geçer. Uygulama bu adrese `/<id>.png` ekler. Bu değer herkese açıktır ve anahtar içermemelidir.
