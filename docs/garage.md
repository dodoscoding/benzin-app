# Garaj

Uygulamada **Sürüş testi → Garaj** ile araç seçilir. Arama ve listeleme sırasında fotoğraf isteği yapılmaz. Bir model açılınca tek ön çapraz PNG yüklenir. Renk seçimi, HEX girişi ve boyama cihazda çalışır. Kırmızı kaynak görseldir. Diğer renkler yaklaşık gösterilir. Ford Transit kasası henüz doğrulanmadı.

**Aracı kaydet** seçili araç kimliğini ve aracın rengini SQLite'a yazar. Uygulama son açılan tek kaynak görseli önbellekte tutar. Çevrimdışıyken başka bir modele geçmek için bağlantı gerekir. Geliştirme önizlemesinde Pano başlangıçta kayıtlı aracı kullanır. Örnek kurulumda yapılan seçimler geçicidir.

Global sekmesinde 186 hazır fotoğraf bulunur. Telefonun Benzin Test 9 sürümünde önceki iki BMW kaydıyla birlikte 188 fotoğraf vardır. KKTC seçkisi 80 araç içerir. Yeni 60 aracın kırmızı kaynak görselleri uygulamaya gömülüdür. 29 görsel Car Image API ücretsiz kişisel değerlendirme planından, 31 görsel CarImagery'den gelir. Ticari dağıtım öncesi [Meter lisansını](https://carimage.dev/terms) yeniden kontrol edin. **Yıl seç** satırları marka ve modeli doldurur. Aramada yıl belirtilmişse o yıl da forma aktarılır. Seçki için [global satış verileri](https://www.focus2move.com/world-car-market-2025/) ve [KKTC ilanları](https://www.kktcarabam.com/index.php/firma/kagan-dayi-auto) referans alındı. Bu seçki satış sıralaması değildir. Her yıl yalnızca kendi görseliyle listelenir. Yeni bir kayıt eklerken mevcut kimlikleri koruyun ve kırmızı kaynak görseli [CarImagery kütüphanesinden](https://carimageryapi.com/cars) doğrulayın.

## Yıla göre dinamik fotoğraf

**Marka, model ve yıl seç** ekranı 5.227 yerel model önerisini arar. Öneriler CarData kayıtlarından ve galeri kataloğundan gelir. Yıl aralıkları seçim yardımcısıdır. Eksik model ve yıllar elle de girilebilir. Listeyi gezmek görsel isteği oluşturmaz. Hazır katalogda aynı ad ve yıl varsa doğrudan o fotoğraf açılır.

Node 24 ile proje kökünde `node server/garage.mjs` çalıştırın. Sunucu `CARIMAGERY_KEY` değerini ortamdan veya proje kökündeki Git dışı `.env.local` dosyasından okur. Anahtarı uygulama ortamına veya EXPO_PUBLIC değişkenine koymayın.

Geliştirme sürümünde iOS simülatörü varsayılan olarak `http://127.0.0.1:8791` kullanır. Fiziksel cihaz ve dağıtım için `EXPO_PUBLIC_GARAGE_API` değerini erişim denetimli özel HTTPS hizmetinin kök adresine ayarlayın. Sunucu yalnızca yerel arayüzü dinler. X-Garage başlığı kimlik doğrulaması sağlamaz. Herkese açık dağıtım için önce kullanıcı yetkilendirmesi ve istek limitleri ekleyin.

Sunucu marka, model, yıl ve kırmızı rengi CarImagery'ye iletir. Hazırlanan görsel için istemci bekleme süresine uyar. Hazır URL ve eşzamanlı istekler sunucu çalıştığı sürece aynı marka, model ve yıl için paylaşılır. Yeni görsel istekleri hesaptaki kotayı veya varsa ücretli bakiyeyi kullanabilir. Sağlayıcı her araç için sonuç vermeyebilir. Renk değişikliği cihazda kalır.

Sunucu testlerini proje kökünde `node --test server/garage.test.mjs` ile çalıştırın. Uygulama klasöründe `npm test -- references.test.ts` paket içindeki 60 görselin çevrimdışı yükleme ve renk testlerini çalıştırır.

## Görsel kaynağı

`bundle:` ile başlayan kayıtlar `app/src/garage/references.ts` üzerinden doğrudan paket içinden okunur. `references/` altındaki her JSON, PNG dosyasının base64 karşılığını taşır. Görsel sunucusuna istek yapılmaz.

Benzin Test 9 için `docs/benzin-test-build-9.patch` dosyası 20193e78d694ae99399816330f2588f0f63034d2 tabanına uygulanır. Aynı 60 görseli iki kere saklamamak için bu projedeki `app/src/garage/references/` dizinini aynı yola kopyalayın. Test uygulaması ve widget yapı numarası 9 olmalıdır.

Diğer kayıtlarda uygulama varsayılan olarak `app/src/garage/catalog.json` içindeki `png` adresine doğrudan HTTPS GET isteği yapar. API anahtarı veya ayrı sunucu gerekmez. Görseli barındıran CarImagery bu istek sırasında IP adresini ve istenen görseli görebilir. Renk kodu cihazda kalır. [API belgeleri](https://carimageryapi.com/docs) ve [görsel kullanım koşulları](https://carimageryapi.com/terms) geçerlidir. Bağlantılar uygulama içi görüntüleme için kullanılır. Görselleri bağımsız koleksiyon olarak dağıtmayın.

## Test

Uygulama klasöründe `npm test` ağ erişimi gerektirmeyen kontrolleri çalıştırır. `GARAGE_TEST_CDN=1 npm test` gerçek HTTPS bağlantılarını ve her araçta sekiz rengi sınar. Yerel orijinaller varsa `GARAGE_COMPARE_LOCAL=1` eklemek PNG dosyalarının baytlarını da karşılaştırır.

## İsteğe bağlı yerel geliştirme

Proje kökünde Git dışında tutulan `garage-assets/<id>.png` dosyalarını kullanmak için uygulama klasöründe `EXPO_PUBLIC_GARAGE_LOCAL=1 npx expo start --localhost --port 8196` çalıştırın. İkinci terminalde aynı klasörde `GARAGE_TEST_PORT=8196 npm test` ile Metro rotasını sınayabilirsiniz. Dosya biçimi 600 × 400, 8 bit RGBA, kırmızı gövde ve saydam arka plandır.

`EXPO_PUBLIC_GARAGE_URL` tanımlıysa HTTPS dizini varsayılan kaynağın önüne geçer. Uygulama bu adrese `/<id>.png` ekler. Bu değer herkese açıktır ve anahtar içermemelidir.

## Yıla göre kaynak kontrolü

Garajda bir yıl seçip **Yıla göre görsel kaynağını kontrol et** düğmesini kullanın. Bu işlem görsel üretmez. Sağlayıcıların sorgu kotalarını kullanabilir. Sonuçlar sunucuda beş dakika tutulur. Anahtarlar yalnızca kökteki .env.local dosyasına yazılır.

| Yıl | Sunucu değişkeni | Kontrol |
| --- | --- | --- |
| 2020+ | CARIMAGE_API_KEY | Car Image API tam eşleşmesi ve ön çapraz, yan, arka çapraz kırmızı görsel hazırlığı |
| 2010–2019 | CARIMAGERY_KEY | Tek açı bilgisi |
| 2000–2009 | REVCARDATA_KEY | RevCarData tam eşleşme ve temsili kaynak bağlantıları |
| 2000 öncesi | OPENVERSE_CLIENT_ID ve OPENVERSE_CLIENT_SECRET | Openverse arşiv bağlantıları, kimlik bilgileri yoksa anonim sorgu |

Arşiv kaynakları otomatik uygulanmaz. Her yıl için ayrıca seçilebilen tek açılı CarImagery isteği, plate=none ile yalnızca ücretsiz, faturalandırmasız ve bakiyesiz hesapta kalan kota doğrulanırsa gönderilir. Önceden kaydedilen görseller değişmez.

## Ücretsiz üç açı için sağlayıcı değerlendirmesi

Kabul ölçütleri aynı araç için en az üç farklı açı, filigransız çıktı ve satın alma veya tek seferlik deneme kredisi gerektirmeyen sürekli ücretsiz kullanımdır. Uygulamada boyama için ayrıca görseli değiştirme izni ve uygun bir kaynak gerekir.

| Alternatif | Açı | Ücretsiz erişim ve sınır |
| --- | --- | --- |
| [CarImages](https://carimagesapi.com/pricing) | 8 | Ücretsiz görseller filigranlıdır. |
| [PlateToVIN](https://platetovin.net/car-images) | 5 | Ücretsiz önizlemeler düşük çözünürlüklü ve filigranlıdır. [Lisans koşulları](https://platetovin.net/terms) filigransız kullanım için etkin ücretli plan gerektirir. |
| [CarsXE](https://carsxe.com/vehicle-images) | Açı seçimi sunuluyor. Ücretsiz üç tutarlı, filigransız açı doğrulanamadı. | [Fiyatlandırma](https://carsxe.com/pricing) ücretsiz test kredilerinin bir defalık olduğunu belirtiyor. |
| [IMAGIN.studio](https://docs.imagin.studio/guides/getting-images) | Sürekli ücretsiz üç filigransız açı doğrulanamadı. | Varsayılan koşullar değişiklik ve sunucu önbelleğini kısıtlıyor. Cihazda boyama için ek izin gerekir. |

Mevcut [Car Image API](https://carimage.dev/pricing) 30 başlangıç görselini filigransız sunuyor. Bu hak kişisel kullanım ve değerlendirme içindir. Her açı ayrı sayılır. Hizmetin sürekli ücretsiz ticari kullanımı doğrulanmadı.

2020 ve sonrası için anahtar yoksa kaynak kontrolü dış servis çağırmaz. Kayıtlı araç açılırken önce son cihaz önbelleği, sonra aynı ad ve yıla sahip katalog kaydı kullanılır. Yoksa CarImagery isteği kullanıcı seçimine bırakılır. Sunucu da bu yıllar için açık CarImagery seçimi içermeyen görsel isteğini 409 ile reddeder. Sağlayıcı başlığı seçim bildirir, kimlik doğrulaması sağlamaz.
