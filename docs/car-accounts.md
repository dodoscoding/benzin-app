# Araç hesabından yakıt okuma

Ayarlar › Araç hesapları (API). Burada yalnızca garajdaki araçların markaları görünür. Tüm
markalar Ayarlar › Geliştirici: tüm markalar altındadır (liste: `app/src/carLink/brands.ts`). Okunan değer, aracın onu bildirdiği zamanla bir seviye girişi olarak
kaydedilir ve tahmin buna göre düzelir. Gerçek bir araçla henüz denenmedi.

## BMW ve MINI

1. BMW hesabında CarData bölümünü aç, bir Client ID oluştur ve CarData API iznini etkinleştir.
2. Uygulamaya Client ID'yi yaz, açılan BMW sayfasında kodu onayla, "Onayladım"a dokun.
3. "Yakıtı BMW'den al". BMW günde 50 sorguya izin verir. Bağlandıktan sonra uygulama
   açıldığında yakıt en çok yarım saatte bir kendiliğinden de alınır. Araç bildiriyorsa dört
   tekerin lastik basıncı da "Lastik basıncı ve hava" sayfasına gelir. Volvo lastik için yalnızca
   uyarı verir, basınç değeri vermez.

Client ID ve yenileme anahtarı yalnızca iOS Anahtar Zinciri'nde durur. "Tüm verileri sil" bunları da siler.

## Volvo

Yalnızca geliştirici testi: developer.volvocars.com'daki VCC API anahtarı ve kısa ömürlü test
access token. İkisi de kaydedilmez. Her kullanıcının kendi Volvo ID'siyle girmesi için Volvo'nun
uygulama yayımlama onayı gerekir.

## App Store'a çıkmadan önce

BMW'nin kişisel erişiminin dağıtılan bir uygulamada kullanılmasına dair açık bir izin bulunamadı.
Yazılı izin yoksa `app/src/carLink/CarLinkCard.tsx` içindeki `CAR_ACCOUNTS` değerini `false` yap.
