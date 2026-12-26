# Araç hesabından yakıt okuma

Ayarlar › Araç hesapları (API). Burada yalnızca garajdaki araçların markaları görünür. Tüm
markalar Ayarlar › Geliştirici: tüm markalar altındadır (liste: `app/src/carLink/brands.ts`). Okunan değer, aracın onu bildirdiği zamanla bir seviye girişi olarak
kaydedilir ve tahmin buna göre düzelir. Gerçek bir araçla henüz denenmedi.

## BMW ve MINI

1. BMW hesabında CarData bölümünü aç, bir Client ID oluştur ve CarData API iznini etkinleştir.
2. Uygulamaya Client ID'yi yaz, açılan BMW sayfasında kodu onayla, "Onayladım"a dokun.
3. "Yakıtı BMW'den al". BMW günde 50 sorguya izin verir. Bağlandıktan sonra uygulama
   açıldığında yakıt en çok yarım saatte bir kendiliğinden de alınır. Araç bildiriyorsa dört
   tekerin lastik basıncı da "Lastik basıncı ve hava" sayfasına gelir.

Client ID ve yenileme anahtarı yalnızca iOS Anahtar Zinciri'nde durur. "Tüm verileri sil" bunları da siler.

## Hyundai ve Kia (yalnızca Avrupa)

1. Pleos Playground'a (pleos.ai) üye ol, Workspace › My Vehicle Data API altında markanı seç.
2. Bluelink veya Kia Connect hesabınla gir. Aracın ana kullanıcısı olman gerekir.
3. Verilen Client ID ve Client Secret'ı uygulamaya yaz. Yakıt yüzdesi ve dört tekerin basıncı gelir.

## Škoda

MyŠkoda uygulamasında (go.skoda.eu/api-keys) kişisel bir API anahtarı oluştur, anahtarı ve şasi
numarasını uygulamaya yaz. Yakıt yüzdesi gelir, lastik basıncı gelmez. Saatte 20 sorgu sınırı var.

## Smartcar (deneme)

Ford, Renault, Peugeot, Citroën, Opel, Fiat, Jeep, Land Rover ve Mazda için. Ücretsiz planda bir
araç bağlanır.

1. dashboard.smartcar.com'da üye ol ve bir uygulama oluştur. Yönlendirme adresi sorulursa
   `http://localhost:8000` yaz.
2. Veri olarak yakıt (FuelLevel) ve lastik (Wheel, Tires) sinyallerini seç.
3. Vehicle Access sayfasının verdiği bağlantıyı aç, markanı seç ve araç hesabınla gir.
4. Client ID ve Client Secret'ı uygulamaya yaz.

Smartcar, Client Secret'ın bir sunucuda durmasını istiyor. Bu alan yalnızca sahibin kendi denemesi
içindir. Uygulama başkalarına dağıtılacaksa ortak hesap ve bir sunucu gerekir.

## Volvo

1. developer.volvocars.com'da bir uygulama oluştur ve Publish'e bas. Kendi aracın için onay beklemek
   gerekmediği bildiriliyor.
2. Redirect URI olarak `https://localhost/fuellog` yaz.
3. VCC API anahtarı, Client ID ve Client Secret'ı uygulamaya yaz, Volvo sayfasında gir. Sonunda
   açılmayan sayfanın adresini uygulamaya yapıştır.

Volvo yakıtı litre olarak verir. Lastik için yalnızca uyarı verir, basınç değeri vermez.

Bütün anahtarlar yalnızca iOS Anahtar Zinciri'nde durur. "Tüm verileri sil" bunları da siler.

## App Store'a çıkmadan önce

Škoda anahtarı yalnızca kişisel kullanım içindir. BMW'nin kişisel erişiminin dağıtılan bir uygulamada kullanılmasına dair açık bir izin bulunamadı.
Yazılı izin yoksa `app/src/carLink/reading.ts` içindeki `CAR_ACCOUNTS` değerini `false` yap.
