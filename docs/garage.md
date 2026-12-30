# Garaj

Kayıtlı aracın görseli **Araç bilgileri → Garaj** ile seçilir. Arama ve listeleme sırasında fotoğraf isteği yapılmaz. Bir model açılınca tek ön çapraz PNG yüklenir. Renk seçimi ve boyama cihazda çalışır. Yedi hazır rengin yanında **Başka ton** ile renk karesinden ve ton çubuğundan istenen renk seçilir. Araç parmak kalkınca boyanır. Kırmızı kaynak görseldir. Diğer renkler yaklaşık gösterilir.

**Görseli seç** ile forma dönün. **Kaydet** seçili araç kimliğini ve rengini SQLite'a yazar. **Vazgeç** kayıtlı seçimi değiştirmez. Ana ekrandan **Araç bilgileri · Garaj** ile forma dönülür. Örnek ekranlar genel kasa görsellerini kullanır.

## Kurulumda araç görseli

İlk araç ve sonradan eklenen her araç beş adımda kaydedilir. Fotoğraf, aracın yılı fotoğraftaki kasanın satıldığı yıllar içindeyse (`catalog.json` içindeki `from` ve `to`) ya da fotoğrafın yılından en çok 3 yıl uzaksa kendiliğinden kullanılır. Yoksa kasa tipinin çizimi gösterilir ve eski ya da yeni yılın fotoğrafı sürücüye önerilir. Fotoğraf yüklenemezse kurulumda ve ana ekranda çizim durur, fotoğraf sonraki sefer yeniden denenir. Kayıtta boyanmış görsel ana ekran için saklanır; kayıt bunu beklemez.

İlk adımda, arama boşken, Kıbrıs'ta yaygın on iki marka logosu ve adıyla gösterilir. Markaya dokunmak adını aramaya yazar ve modelleri listelenir. Logo çizimleri [Simple Icons](https://simpleicons.org)'tandır (CC0; Mercedes 9.21.0, diğerleri 16.41.0). Logolar sahiplerinin ticari markalarıdır ve yalnızca markayı belirtmek için kullanılır. Marka eklemek için `app/src/setup/makes.ts` listesine adını, başka markada olmayan bir rengi (`#rrggbb`) ve 24×24 SVG yolunu ekleyin. Testler, rengin öbür markalardan ayrıldığını, açık ve koyu temada logo için yeterince görünür, arkasındaki sönük yazı için de okunur kaldığını denetler. Ad, arama sonuçlarındaki model adlarının başıyla aynı olmalı; testler bunu denetler. Izgara üç sütunludur; son satırın hizalı kalması için marka sayısı üçün katı olmalıdır.

## Boyama

Telefonda fotoğrafı `app/modules/car-paint` içindeki Swift kodu, ekranı durdurmadan boyar. Aynı hesap `app/src/garage/garage.ts` içindeki `paint` işlevinde de vardır. Testler onu kullanır, uygulama da yerel kod yoksa veya hata verirse ona döner. Biri değişirse öteki de değişmelidir.

Uygulamayla gelen 60 fotoğraf `app/src/garage/references` klasöründe PNG olarak durur. Yeni bir fotoğraf `references.ts` listesine de eklenir. Dosyalar `zopflipng` ile kayıpsız küçültüldü.

## Açılışta araç görseli

Uygulama kaynak PNG’leri modele göre saklar. Ayrıca ana ekranda gösterilen son aracın boyanmış görselini ve tekerlek konumlarını cihazda tutar. Model ve renk eşleştiğinde açılışta bu kaydı kullanır. Kaynak PNG’ye veya ağ bağlantısına ihtiyaç duymaz. Hazır görsel yoksa kaynak yüklenebilir. Boyama ve tekerlek hesabı animasyon tamamlandığında veya atlandığında başlar. Bu ilk seferde araç kısa bir süre sonra görünür. **Tüm verileri sil** bu kayıtları da kaldırır.

Aşağıdaki kareler yıldız göründükten 350 ms sonra alındı. iPhone 17 simülatöründeki Release sürümünde gümüş Toyota Vitz ve yarım depo kullanıldı. Sıçrama, tek karede eklenen mavi alanın dolum sırasında ulaşılan en büyük mavi alana oranıdır. Süre, yıldızdan ilk belirgin doluma kadar geçen zamandır.

![Önce dolum bekliyor. Düzeltmeden sonra ilk ve sonraki açılışlarda dolum başlamış.](images/garage-opening.png)

## Görsel kaynağı

Uygulama varsayılan olarak `app/src/garage/catalog.json` içindeki `png` adresine doğrudan HTTPS GET isteği yapar. API anahtarı veya ayrı sunucu gerekmez. Görseli barındıran CarImagery bu istek sırasında IP adresini ve istenen görseli görebilir. Renk kodu cihazda kalır. [API belgeleri](https://carimageryapi.com/docs) ve [görsel kullanım koşulları](https://carimageryapi.com/terms) geçerlidir. Bağlantılar uygulama içi görüntüleme için kullanılır. Görselleri bağımsız koleksiyon olarak dağıtmayın.

## Eksik fotoğraflar

`npm run car-photos -w app` kurulumda fotoğrafı olmayan model ve yılları, Kıbrıs’ta en çok görülenlerden başlayarak listeler. `npm run car-photos -w app -- --get 100` bunları CarImagery’den ister ve adreslerini `catalog.json` dosyasına ekler. Aylık ücretsiz hak (100) bitince durur. `--paid` eklenirse hesaptaki krediyi de harcar (görsel başına 0,02 €). Önce `app/scripts/wanted-photos.json` listesi istenir: her satır ad, istenecek yıl ve o kasanın satıldığı ilk ve son yıldır; fotoğraf bu yılların hepsinde görünür. Anahtar `CARIMAGERY_KEY` değişkeninden okunur ve depoya yazılmaz. Yeni e-posta onaylanana kadar yalnızca 10 görsel verilir.

Görselleri yapay zekâ çizdiği için her yeni fotoğrafa kaydetmeden önce bakın: dosyalar Git dışındaki `garage-assets` klasörüne iner, `garage-assets/new.html` hepsini adlarıyla gösterir. Yanlış aracın satırını `catalog.json` dosyasından silin. Kasa yanlışsa `car-photos.mjs` içindeki `VARIANTS` listesine ekleyip yeniden isteyin.

## Test

Uygulama klasöründe `npm test` ağ erişimi gerektirmeyen kontrolleri çalıştırır. `GARAGE_TEST_CDN=1 npm test` gerçek HTTPS bağlantılarını ve her araçta sekiz rengi sınar. Yerel orijinaller varsa `GARAGE_COMPARE_LOCAL=1` eklemek PNG dosyalarının piksellerini de karşılaştırır.

## İsteğe bağlı yerel geliştirme

Proje kökünde Git dışında tutulan `garage-assets/<id>.png` dosyalarını kullanmak için uygulama klasöründe `EXPO_PUBLIC_GARAGE_LOCAL=1 npx expo start --localhost --port 8196` çalıştırın. İkinci terminalde aynı klasörde `GARAGE_TEST_PORT=8196 npm test` ile Metro rotasını sınayabilirsiniz. Dosya biçimi 600 × 400, 8 bit RGBA, kırmızı gövde ve saydam arka plandır.

`EXPO_PUBLIC_GARAGE_URL` tanımlıysa HTTPS dizini varsayılan kaynağın önüne geçer. Uygulama bu adrese `/<id>.png` ekler. Bu değer herkese açıktır ve anahtar içermemelidir.
