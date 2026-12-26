# Araçtan yakıt ve lastik verisi

Ayarlar › Yakıt ve lastik verisi. Garajdaki her aracın kendi satırı ve sayfası vardır. Tahmin ve elle
giriş için üyelik veya ödeme gerekmez, OBD-II adaptörü ve sibop sensörü isteğe bağlıdır.

BMW, MINI, Ford, Land Rover, Jaguar, Hyundai, Kia, Genesis ve Škoda'da aracın sayfasında isteğe bağlı
bir "Canlı takip" bölümü vardır (liste: `app/src/carLink/brands.ts`). Volvo şimdilik yalnızca Ayarlar › Geliştirici: tüm markalar
altındadır, çünkü geliştirici sitesi yeni hesap açarken hata verdi. Bağlı bir hesap her markada aracın
kendi sayfasında görünür. Okunan değer, aracın onu bildirdiği zamanla bir seviye girişi
olarak kaydedilir ve tahmin buna göre düzelir. Gerçek bir araçla henüz denenmedi.

## BMW ve MINI

1. BMW veya MINI hesabında CarData bölümünü aç, bir Client ID oluştur ve CarData API iznini etkinleştir.
2. Uygulamaya Client ID'yi yaz, açılan sayfada kodu onayla, "Onayladım"a dokun.
3. BMW günde 50 sorguya izin verir. Bağlandıktan sonra uygulama
   açıldığında yakıt en çok yarım saatte bir kendiliğinden de alınır. Araç bildiriyorsa dört
   tekerin lastik basıncı da "Lastik basıncı ve hava" sayfasına gelir.

Client ID ve yenileme anahtarı yalnızca iOS Anahtar Zinciri'nde durur. "Tüm verileri sil" bunları da siler.

## Ford

Ford'un AB sözleşmesi geliştiricinin AB'de oturmasını istiyor (developer.ford.com).

1. developer.ford.com'da hesap aç, FordConnect Query için uygulama oluştur. Kişisel kullanımı ve bütün
   veri türlerini seç, Redirect URL olarak `https://localhost/fuellog` yaz.
2. Yaklaşık iki saat sonra Client ID ve Client Secret'ı uygulamaya yaz, Ford sayfasında gir. Sonunda
   açılmayan sayfanın adresini uygulamaya yapıştır.

Yakıt yüzdesi ve dört tekerin basıncı gelir. Ford yılda bir yeniden giriş ister. Giriş adımları Ford'un
belgesinde yok, github.com/marq24/ha-fordconnect-query projesinden alındı.

## Land Rover ve Jaguar

1. Uygulamada "Sertifikayı kopyala"ya dokun. Özel anahtar telefondan çıkmaz.
2. data.jlr.com'da InControl hesabınla gir, "device-based" türünde bir erişim oluştur, aracı ve bütün
   veri türlerini seç, sertifikayı yapıştır.
3. Verilen Client ID'yi uygulamaya yaz, açılan sayfada kodu onayla, "Onayladım"a dokun.

Yakıt yüzdesi ve dört tekerin basıncı gelir. Sertifika bir yıl geçerlidir, sonra hesap yeniden bağlanır.
JLR hesap başına bir erişime izin verir. Belgesi: developer.jlr.com. Belgede olmayan ayrıntılar
github.com/willbeeching/ha-jlr-incontrol projesindeki ölçümlerden alındı. Bu proje AB dışında, Kanada ve
Avustralya'da da çalıştığını yazıyor.

## Hyundai, Kia ve Genesis (yalnızca Avrupa)

1. Pleos Playground'a (pleos.ai) üye ol, Workspace › My Vehicle Data API altında markanı seç.
2. Bluelink, Kia Connect veya Genesis hesabınla gir. Aracın ana kullanıcısı olman gerekir.
3. Verilen Client ID ve Client Secret'ı uygulamaya yaz. Yakıt yüzdesi ve dört tekerin basıncı gelir.

## Škoda

MyŠkoda uygulamasında (go.skoda.eu/api-keys) kişisel bir API anahtarı oluştur, anahtarı ve şasi
numarasını uygulamaya yaz. Yakıt yüzdesi gelir, lastik basıncı gelmez. Saatte 20 sorgu sınırı var.

## Volvo

1. developer.volvocars.com'da bir uygulama oluştur ve Publish'e bas. Kendi aracın için onay beklemek
   gerekmediği bildiriliyor.
2. Redirect URI olarak `https://localhost/fuellog` yaz.
3. VCC API anahtarı, Client ID ve Client Secret'ı uygulamaya yaz, Volvo sayfasında gir. Sonunda
   açılmayan sayfanın adresini uygulamaya yapıştır.

Volvo yakıtı litre olarak verir. Lastik için yalnızca uyarı verir, basınç değeri vermez.

Bütün anahtarlar yalnızca iOS Anahtar Zinciri'nde durur. "Tüm verileri sil" bunları da siler.

## Hesabı olmayan araçlar

Her aracın sayfasında yakıt ve lastik basıncı bölümü vardır. Cihaz yoksa tahmin ve elle girilen
değerler görünür. Yakıt bir OBD-II adaptöründen, lastik basıncı Bluetooth yayınında adı "BR" olan
sibop sensörlerinden de okunur (`app/src/tyreSensors`). Sensörler yalnızca yayın yapar: uygulama ekranda
açıkken duyulur, park halinde birkaç dakikada bir. Yayın biçimi üçüncü taraf kaynaklardandır
(github.com/omadon/TPMS_BLE_BR, github.com/andi38/TPMS) ve gerçek sensörle henüz denenmedi.

## App Store'a çıkmadan önce

Škoda anahtarı yalnızca kişisel kullanım içindir. BMW'nin kişisel erişiminin dağıtılan bir uygulamada kullanılmasına dair açık bir izin bulunamadı.
Yazılı izin yoksa `app/src/carLink/reading.ts` içindeki `CAR_ACCOUNTS` değerini `false` yap.
