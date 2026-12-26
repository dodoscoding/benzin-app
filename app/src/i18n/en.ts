/**
 * The app in English, by its Turkish text. The Turkish text in the code is the key, so a text that
 * is missing here doesn't compile.
 *
 * `{name}` stands for a value. Two texts are for one and for any other `{n}`. What follows a `|` in a
 * key is never shown: it tells apart two meanings that are the same word in Turkish.
 */
export const en = {
  // Shared
  Vazgeç: 'Cancel',
  Kaydet: 'Save',
  Sil: 'Delete',
  Kapat: 'Close',
  Tamam: 'Done',
  Geri: 'Back',
  Devam: 'Continue',
  Evet: 'Yes',
  Hayır: 'No',
  Düzelt: 'Correct it',
  Düzenle: 'Edit',
  Temizle: 'Clear',
  Tümü: 'All',
  Bugün: 'Today',
  Dün: 'Yesterday',
  bugün: 'today',
  dün: 'yesterday',
  'Şimdi değil': 'Not now',
  'Tekrar dene': 'Try again',
  'Tekrar dene.': 'Try again.',
  Kaydedilemedi: 'Not saved',
  'Kaydedilemedi.': 'Not saved.',
  'Kaydedilemedi. Tekrar dene.': 'Not saved. Try again.',
  'Ana ekran': 'Main screen',
  Yolculuklar: 'Trips',
  Araçlarım: 'My cars',
  Ayarlar: 'Settings',
  Araç: 'Car',
  Yakıt: 'Fuel',
  Kilometre: 'Odometer',
  'Yakıt ekle': 'Add fuel',
  'Km gir': 'Enter km',
  'Depo doldu': 'Full tank',
  'Kısmi alım': 'Partial fill-up',
  'Ayarları aç': 'Open settings',
  'Nasıl çalışır?': 'How does it work?',
  'Seyrüsefer ve sigorta': 'Road licence and insurance',
  'Lastik basıncı': 'Tyre pressure',
  'Araç bilgileri': 'Car details',
  'Aracı kaldır': 'Remove car',
  'Yakıt seviyesi bilinmiyor': 'Fuel level unknown',
  'Aktif araç değişti.': 'The open car has changed.',
  'Aktif araç değişti. Lütfen tekrar dene.': 'The open car has changed. Please try again.',
  'Değerler alışılmadık': 'Unusual values',
  'Depo {tank} L, tüketim {average} L/100 km. Doğru mu?':
    'Tank {tank} L, consumption {average} L/100 km. Is that right?',
  'Doğru, kaydet': 'Yes, save',
  'Araç kaydedildi': 'Car saved',
  'Araç kaydedildi ama yakıt seviyesi kaydedilemedi. Tekrar dene.':
    'The car was saved, but the fuel level was not. Try again.',
  'Görsel seçimi kaydedilemedi. Garajdan tekrar seçebilirsin.':
    'The picture was not saved. You can choose it again in the garage.',
  'Örn. Kara Şimşek': 'E.g. Black Lightning',
  'Araca verdiğin isim': 'Your name for the car',

  // The app around the pages
  'Takip kapalı': 'Tracking is off',
  'Takip açık': 'Tracking is on',
  'Konum izni “Her Zaman” ve “Kesin Konum” açık olmalı':
    'Location access must be “Always”, with “Precise Location” on',
  'Takip durumu okunamadı.': 'The tracking status could not be read.',
  'Siliniyor…': 'Deleting…',
  'Araca isim ver': 'Name the car',
  'Bu isim ana ekranda ve widget’ta görünür.':
    'This name appears on the main screen and in the widget.',
  'Araç adı boş olamaz.': 'The car needs a name.',
  'İsim kaydedilemedi.': 'The name was not saved.',
  'Araç kayıtları okunamadı.': 'Your cars could not be read.',
  'Takip değiştirilemedi. Konum izinlerini kontrol edip tekrar dene.':
    'Tracking could not be changed. Check the location access and try again.',
  'Ana ekrana dön': 'Back to the main screen',
  'Sürüş testi': 'Drive test',
  'Takibi başlat': 'Start tracking',
  Aracım: 'My car',
  'Henüz yolculuk yok': 'No trips yet',
  gönderilmedi: 'not sent',

  // Car accounts
  'Yeni veri yok. Aracın son bildirimi: {when}.': 'Nothing new. The car last reported on {when}.',
  '{litres} L kaydedildi. Aracın bildirim zamanı: {when}.':
    '{litres} L saved. The car reported it on {when}.',
  'Kayıtlı bağlantı okunamadı.': 'The saved connection could not be read.',
  'Bekle…': 'Please wait…',
  'Bağlantı kurulamadı. Tekrar dene.': 'Could not connect. Try again.',
  'Client ID biçimini kontrol et.': 'Check the format of the Client ID.',
  'Hesap bağlandı.': 'Account connected.',
  'Bu hesapta ana kullanıcısı olduğun araç yok.':
    'There is no car in this account that you are the main user of.',
  'Hangi araç?': 'Which car?',
  'Bağlantı telefondan silindi. BMW sitesinden de iznini kaldırabilirsin.':
    'The connection was deleted from the phone. You can also withdraw the permission on BMW’s website.',
  'Araç hesabı (isteğe bağlı)': 'Car account (optional)',
  'Yalnızca garajındaki araçların markaları görünür. Bilgiler telefonundan doğrudan üreticiye gider.':
    'Only the makes of the cars in your garage are shown. Your details go straight from your phone to the manufacturer.',
  'Tüm markalar (geliştirici)': 'All makes (developer)',
  'Değerler aktif araca ({car}) kaydedilir.': 'The values are saved for the open car ({car}).',
  'Bağlamak için önce BMW aracını aktif araç yap.': 'To connect, open your BMW in the app first.',
  'Markası anlaşılamadı. Araç bilgilerinde adına markasını yaz (ör. BMW 320i).':
    'The make is not clear. Add it to the car’s name in its details (e.g. BMW 320i).',
  'Bu marka için uygulamada henüz API yok. OBD-II adaptörünü deneyebilirsin.':
    'The app has no API for this make yet. You can try an OBD-II adapter.',
  'Mercedes verisini yalnızca şirketlere satıyor. OBD-II adaptörünü deneyebilirsin.':
    'Mercedes sells its data to companies only. You can try an OBD-II adapter.',
  'Uygulama açıldığında yakıt ve lastik basınçları kendiliğinden alınır, en çok yarım saatte bir.':
    'The fuel and tyre pressures are read by themselves when the app opens, at most every half hour.',
  'Son otomatik okuma ({when}): {result}': 'Last automatic reading ({when}): {result}',
  'Şimdi al': 'Read now',
  'Lastik basınçları alındı.': 'Tyre pressures received.',
  'Lastik basınçlarında yeni veri yok.': 'No new tyre pressures.',
  'BMW bağlantısı kaldırıldı.': 'The BMW account was disconnected.',
  'BMW hesabı bağlı değil.': 'No BMW account is connected.',
  'Okunuyor…': 'Reading…',
  'Bağlantı kurulamadı.': 'Could not connect.',
  'BMW hesabı garajdaki başka bir araca bağlı.':
    'The BMW account is connected to another car in your garage.',
  'Bağlantıyı kaldır': 'Disconnect',
  'Şasi …{vin}': 'VIN …{vin}',
  'BMW sayfasında bu kodu onayla: {code}': 'Confirm this code on BMW’s page: {code}',
  'BMW sayfasını aç': 'Open BMW’s page',
  Onayladım: 'I have confirmed it',
  'BMW hesabını bağla': 'Connect a BMW account',
  'VCC API anahtarı': 'VCC API key',
  'BMW bağlantısı geçersiz. Hesabı yeniden bağla.':
    'The BMW connection is no longer valid. Connect the account again.',
  'BMW bağlantıyı başlatmadı. Client ID’yi ve CarData API iznini kontrol et.':
    'BMW did not start the connection. Check the Client ID and its CarData API permission.',
  'BMW beklenmeyen bir yanıt verdi.': 'BMW gave an unexpected answer.',
  'BMW onayı henüz gelmedi. Kodu onaylayıp tekrar dene.':
    'BMW has not confirmed it yet. Confirm the code and try again.',
  'BMW araç listesi alınamadı.': 'BMW’s list of cars could not be loaded.',
  'BMW veri listesi oluşturulamadı.': 'BMW’s data list could not be created.',
  'BMW araç bilgisi alınamadı.': 'The car’s data could not be loaded from BMW.',
  'Araç yakıt miktarını bildirmiyor.': 'The car does not report its fuel.',
  'Bağlamak için önce bağlayacağın aracı aktif araç yap.':
    'To connect, open the car that you want to connect in the app first.',
  'Pleos Playground’a üye ol, Workspace › My Vehicle Data API altında Hyundai’yi seç, Bluelink hesabınla gir ve verilen anahtarları buraya yaz. Yakıt ve lastik basıncı gelir.':
    'Join Pleos Playground, choose Hyundai under Workspace › My Vehicle Data API, sign in with your Bluelink account and type the keys that you get here. You get the fuel and the tyre pressures.',
  'Pleos Playground’a üye ol, Workspace › My Vehicle Data API altında Kia’yı seç, Kia Connect hesabınla gir ve verilen anahtarları buraya yaz. Yakıt ve lastik basıncı gelir.':
    'Join Pleos Playground, choose Kia under Workspace › My Vehicle Data API, sign in with your Kia Connect account and type the keys that you get here. You get the fuel and the tyre pressures.',
  'MyŠkoda uygulamasında kişisel bir API anahtarı oluştur, anahtarı ve aracın şasi numarasını buraya yaz. Yakıt gelir, lastik basıncı gelmez.':
    'Create a personal API key in the MyŠkoda app, and type the key and the car’s VIN here. You get the fuel but no tyre pressures.',
  'Deneme: ücretsiz planla bir araç bağlanır. Smartcar’da uygulama oluştur, yakıt ve lastik verilerini seç, Vehicle Access sayfasındaki bağlantıyla aracını bağla. Sonra Client ID ve Client Secret’ı buraya yaz. Bilgiler Smartcar üzerinden gelir.':
    'Trial: the free plan connects one car. Create an application at Smartcar, choose the fuel and tyre data, and connect your car with the link on the Vehicle Access page. Then type the Client ID and Client Secret here. The data comes through Smartcar.',
  'Volvo ID’nle gir, bir uygulama oluştur ve Publish’e bas. Bütün izinleri seç, Redirect URI olarak {address} yaz. Volvo yakıtı verir, lastik basıncını vermez.':
    'Sign in with your Volvo ID, create an application and press Publish. Choose all permissions, and type {address} as the Redirect URI. Volvo gives the fuel but no tyre pressures.',
  'şasi …{vin}': 'VIN …{vin}',
  'Bütün alanları doldur.': 'Fill in all the fields.',
  'Bu hesapta araç bulunamadı.': 'No car was found in this account.',
  'Smartcar’da bağlı araç yok. Önce Vehicle Access sayfasından aracını bağla.':
    'No car is connected at Smartcar. Connect yours on the Vehicle Access page first.',
  'Şasi numarası 17 karakter olmalı. Ruhsatta yazar.':
    'The VIN must have 17 characters. It is in the car’s registration document.',
  'Hesap bağlı ({car}). Uygulama açıldığında veriler kendiliğinden alınır, en çok yarım saatte bir.':
    'Account connected ({car}). The data is read by itself when the app opens, at most every half hour.',
  'Anahtarlar telefondan silindi. Üreticinin sitesinden de kaldırabilirsin.':
    'The keys were deleted from the phone. You can also remove them on the manufacturer’s website.',
  'Volvo sayfasında girişi tamamla. Sonunda açılmayan bir sayfa görürsün, bu normaldir. Adres çubuğundaki adresin tamamını kopyalayıp buraya yapıştır.':
    'Finish signing in on Volvo’s page. At the end you see a page that does not open, which is normal. Copy the whole address from the address bar and paste it here.',
  'Adres (https://localhost/…)': 'Address (https://localhost/…)',
  Bağla: 'Connect',
  'Anahtar alma sayfasını aç': 'Open the page that gives the keys',
  'API anahtarı': 'API key',
  'Şasi numarası (VIN)': 'Vehicle identification number (VIN)',
  'Hesabı bağla': 'Connect the account',
  'Bağlantı kaldırıldı.': 'The account was disconnected.',
  'Bu araca bağlı hesap yok.': 'No account is connected to this car.',
  'Üreticinin sorgu sınırı doldu. Daha sonra tekrar dene.':
    'The manufacturer’s request limit is reached. Try again later.',
  'Client ID ve Client Secret kabul edilmedi. Süresi dolduysa Pleos’ta yenile.':
    'The Client ID and Client Secret were not accepted. If they have expired, renew them at Pleos.',
  'Client ID ve Client Secret kabul edilmedi.':
    'The Client ID and Client Secret were not accepted.',
  'Araç bilgisi alınamadı.': 'The car’s data could not be loaded.',
  'Araç yakıt veya lastik basıncı bildirmiyor.':
    'The car reports neither its fuel nor its tyre pressures.',
  'Škoda yanıt vermedi. API anahtarını ve şasi numarasını kontrol et.':
    'Škoda did not answer. Check the API key and the VIN.',
  'Smartcar araç bilgisini vermedi.': 'Smartcar did not give the car’s data.',
  'Smartcar bu araç için yakıt veya lastik basıncı vermedi. Planında veya araçta olmayabilir.':
    'Smartcar gave no fuel or tyre pressures for this car. Your plan or the car may not have them.',
  'Adres eksik veya bu girişe ait değil. Adres çubuğunun tamamını yapıştır.':
    'The address is incomplete or belongs to another sign-in. Paste everything in the address bar.',
  'Volvo girişi tamamlanamadı. Client ID ve Client Secret’ı kontrol edip yeniden dene.':
    'The Volvo sign-in could not be finished. Check the Client ID and Client Secret and try again.',
  'Volvo bağlantısı geçersiz. Hesabı yeniden bağla.':
    'The Volvo connection is no longer valid. Connect the account again.',
  'Volvo yanıt vermedi. VCC API anahtarını kontrol et.':
    'Volvo did not answer. Check the VCC API key.',

  // Road licence and insurance
  Seyrüsefer: 'Road licence',
  Sigorta: 'Insurance',
  'Tarih kaydedildi, bildirimler kapalı': 'Date saved, but notifications are off',
  'Hatırlatma gelmesi için iPhone Ayarları’ndan bildirimlere izin ver.':
    'To be reminded, allow notifications in the iPhone’s Settings.',
  '+ {kind} tarihi ekle': '+ {kind}: add date',
  'Tarihi değiştirir': 'Changes the date',
  '{kind} son günü': '{kind}: last valid day',
  'İlk hatırlatma kaç gün önce gelsin? Bir gün önce ve son gün de hatırlatılır.':
    'How many days ahead should the first reminder come? You are also reminded the day before and on the last day.',
  '{n} gün': ['{n} day', '{n} days'],
  'Tarihleri eklemek veya değiştirmek için açar': 'Opens the dates, to add or change them',
  '+ Tarih ekle': '+ Add date',
  'Son günlerini gir, süre bitmeden bildirimle hatırlatalım.':
    'Enter the last valid days, and we will remind you before they pass.',
  '{n} gün önce bitti': ['ended {n} day ago', 'ended {n} days ago'],
  'bugün bitiyor': 'ends today',
  'yarın bitiyor': 'ends tomorrow',
  '{n} gün kaldı': ['{n} day left', '{n} days left'],
  '{n} gün sonra bitiyor': ['ends in {n} day', 'ends in {n} days'],
  '{car} · Son gün {day}': '{car} · Last day {day}',

  // Garage
  'Başka ton': 'Another shade',
  'Parlaklık ve canlılık': 'Brightness and vividness',
  'Yukarı veya aşağı kaydırınca parlaklık değişir. Canlılık için eylemleri kullan.':
    'Swipe up or down to change the brightness. Use the actions for the vividness.',
  'Daha canlı': 'More vivid',
  'Daha soluk': 'Paler',
  'Renk tonu': 'Hue',
  '{n} derece': ['{n} degree', '{n} degrees'],
  'Parlaklık yüzde {light}, canlılık yüzde {vivid}':
    'Brightness {light} percent, vividness {vivid} percent',
  Siyah: 'Black',
  Beyaz: 'White',
  Gümüş: 'Silver',
  Kırmızı: 'Red',
  Mavi: 'Blue',
  Yeşil: 'Green',
  Mor: 'Purple',
  'Özel ton': 'Own shade',
  'Görsel yüklenemedi · Tekrar dene': 'Picture not loaded · Try again',
  Garaj: 'Garage',
  'Bu aracın kasası doğrulanmadı.': 'This car’s body has not been verified.',
  'Görsel · {source}': 'Picture · {source}',
  'Başka araç seç': 'Choose another car',
  'Ön çapraz': 'Front, at an angle',
  'Yaklaşık renk · Telefonda oluşturuldu': 'Approximate colour · Made on the phone',
  'Görseli seç': 'Use this picture',
  'Model yılı': 'Model year',
  'Bu modelde genel kasa görseli kullanılır.':
    'This model is shown with a general picture of its body type.',
  'Modeli seç': 'Use this model',
  KKTC: 'TRNC',
  'Listeye dön': 'Back to the list',
  '{n} araç · Araç görselleri': ['{n} car · Car pictures', '{n} cars · Car pictures'],
  'Araç ara': 'Search for a car',
  'Marka, model veya yıl': 'Make, model or year',
  'Bu aramayla eşleşen araç yok.': 'No car matches this search.',
  'Yıl seç ›': 'Choose the year ›',
  'Diğer modeller · {count}': 'Other models · {count}',
  'Bu modellerde genel kasa görseli kullanılır.':
    'These models are shown with a general picture of their body type.',
  Seç: 'Choose',
  'Daha fazla göster': 'Show more',

  // OBD-II
  'Araçtan yanıt gelmedi. Kontağı açıp tekrar dene.':
    'The car did not answer. Switch on the ignition and try again.',
  'Bu araç depo seviyesini OBD üzerinden bildirmiyor. Uygulama tahmin etmeye devam eder.':
    'This car does not report its fuel level over OBD. The app goes on estimating it.',
  'Adaptöre ulaşılamadı.': 'The adapter could not be reached.',
  // From modules/obd-bluetooth, which reports its errors in Turkish.
  'Adaptör meşgul': 'The adapter is busy',
  'Adaptör yanıt vermedi': 'The adapter did not answer',
  'Bluetooth kapalı veya izin verilmemiş': 'Bluetooth is off or not allowed',
  'Adaptör bulunamadı': 'The adapter was not found',
  'Adaptör bağlı değil': 'The adapter is not connected',
  'Bağlantı kapatıldı': 'The connection was closed',
  'Adaptöre bağlanılamadı': 'Could not connect to the adapter',
  'Adaptör bağlantısı koptu': 'The connection to the adapter was lost',
  'Bu cihaz bir OBD adaptörü değil': 'This device is not an OBD adapter',
  'Adaptör aranıyor…': 'Looking for the adapter…',
  'Adaptörünü seç.': 'Choose your adapter.',
  'Yakında adaptör bulunamadı.': 'No adapter was found nearby.',
  'Araçtan okunuyor…': 'Reading from the car…',
  'Tahmin bu değere göre düzeltildi. Bundan sonra uygulama açılınca kendisi okur.':
    'The estimate was corrected to this value. From now on the app reads it by itself when it opens.',
  'Aktif araç değişti. Tekrar oku.': 'The open car has changed. Read it again.',
  'Otomatik okuma açık: uygulama açılınca depo seviyesi adaptörden alınır.':
    'Automatic reading is on: the tank level is read from the adapter when the app opens.',
  'Otomatik okumayı kapat': 'Turn off automatic reading',
  'Otomatik okuma kapatıldı.': 'Automatic reading was turned off.',
  '{percent} kaydedildi.': '{percent} saved.',
  'Adaptöre veya araca ulaşılamadı.': 'The adapter or the car could not be reached.',
  'Araç bağlantısı (isteğe bağlı)': 'Connection to the car (optional)',
  'Kablosuz (Bluetooth LE) OBD-II adaptörün varsa depo seviyesini {car} aracından okuyabilirsin. Her araç bu bilgiyi vermez. Lastik basıncı OBD-II’den okunmaz.':
    'With a wireless (Bluetooth LE) OBD-II adapter you can read the fuel level from {car}. Not every car reports it. Tyre pressure is not read over OBD-II.',
  'Adaptör ara': 'Look for an adapter',
  'Araçtan okunan: {percent} (yaklaşık {litres} L). Göstergenle uyuşuyorsa kaydet.':
    'Read from the car: {percent} (about {litres} L). Save it if it matches your gauge.',
  'Tahmini buna göre düzelt': 'Correct the estimate to this',

  // The car form
  'Depo kapasitesi (L)': 'Tank size (L)',
  'Ortalama tüketim (L/100 km)': 'Average consumption (L/100 km)',
  'Değişiklikler mevcut aracına uygulanır. Geçmiş kayıtların korunur.':
    'Changes apply to your current car. Its history is kept.',
  'Garaj · Görseli değiştir  ›': 'Garage · Change the picture  ›',
  'Garajdan marka ve model seç  ›': 'Choose make and model in the garage  ›',
  'Genel kasa görseline dön': 'Go back to the general picture',
  'Yakıt bilgilerini otomatik doldur ›': 'Fill in the fuel details for me ›',
  '{spec} · Katalog tahmini': '{spec} · Catalogue estimate',
  'Marka, model ve motor seç': 'Choose make, model and engine',
  'Yeni seviye seçersen yakıt tahmini bu değerden devam eder.':
    'If you choose a new level, the fuel estimate goes on from there.',
  'Araç adını gir.': 'Enter a name for the car.',
  'Depo kapasitesi için sıfırdan büyük bir litre değeri gir.':
    'Enter a tank size in litres that is above zero.',
  'Ortalama tüketim için sıfırdan büyük bir değer gir.':
    'Enter an average consumption that is above zero.',
  'Depo, kayıtlı bir yakıt alımından küçük olamaz.':
    'The tank can’t be smaller than a fill-up you have saved.',
  '{name} kaldırılsın mı?': 'Remove {name}?',
  'Araç listeden ve widget’lardan çıkar, eşleştirmeleri silinir. Yakıt ve sürüş geçmişin saklanır. Aracı daha sonra Araçlarım’dan geri getirebilirsin.':
    'The car leaves the list and the widgets, and its pairings are deleted. Its fuel and trip history is kept. You can bring the car back later in My cars.',
  'Bu son aracın: takip durur ve araç ekleme ekranı açılır.':
    'This is your last car: tracking stops, and the page for adding a car opens.',
  'Araç şimdi kaldırılamaz': 'The car can’t be removed now',
  'Bu araçla bir yolculuk sürüyor. Yolculuk bitince tekrar dene.':
    'A trip with this car is in progress. Try again when it has ended.',
  'Araç kaldırılamadı. Tekrar dene.': 'The car was not removed. Try again.',
  'Takip durdurulamadı. Ayarlardan kontrol et.':
    'Tracking could not be stopped. Check it in the settings.',

  // The fuel list
  'Yakıt bilgilerini doldur': 'Fill in the fuel details',
  'Modelini ve motorunu seç. Depo kapasitesi ve tahmini karma tüketim forma aktarılır. Gerçek tüketimin farklı olabilir.':
    'Choose your model and engine. The tank size and the estimated combined consumption go into the form. What you really use may differ.',
  'Model ara': 'Search for a model',
  'Örn. C180 Coupé 2012': 'E.g. C180 Coupé 2012',
  '{n} seçenek · Yıl ve motoru kontrol et': [
    '{n} option · Check the year and the engine',
    '{n} options · Check the year and the engine',
  ],
  'Eşleşme bulunamadı. Model adını kısalt veya yılı kaldır.':
    'Nothing found. Shorten the model’s name or leave out the year.',
  'Marka ve model yaz.': 'Type a make and a model.',
  ' · başlangıç yılı': ' · first year',
  ' · Karma {range} L/100 km': ' · Combined {range} L/100 km',

  // The car's screens
  '{n} sürüş için araç seç': ['Choose the car for {n} trip', 'Choose the car for {n} trips'],
  'Sürüş · {car}': 'Driving · {car}',
  'Park edince araç seç': 'Choose the car once parked',
  'Soldan görünüm': 'From the left',
  'Sağdan görünüm': 'From the right',
  'Yakından görünüm': 'Close-up',
  ' · Araç değiştir veya düzenle': ' · Change or edit the car',
  ' · Düzenle': ' · Edit',
  'Sürüş testine dönmek için basılı tut': 'Hold to go to the drive test',
  'Tema seç': 'Choose a scene',
  'İsmi düzenle ›': 'Edit the name ›',
  'Araç bilgilerini düzenle ›': 'Edit the car’s details ›',
  'Tahmini menzil yaklaşık {km} km': 'Estimated range about {km} km',
  'Yakıt ayrıntısını açar': 'Opens the fuel details',
  'Tahmini menzil': 'Estimated range',
  'Seviyeyi gir': 'Enter the level',
  'Yolculukları açar': 'Opens the trips',
  'Son yolculuk, {when} {time}': 'Last trip, {when} {time}',
  'Kayıt geçmişi': 'Entry history',
  '{litres} L kaldı': '{litres} L left',
  '{litres} L boş': '{litres} L empty',
  'Depo yüzde {percent} dolu, {litres} litre': 'Tank {percent} percent full, {litres} litres',
  'Depo yaklaşık yüzde {percent} dolu, {litres} litre':
    'Tank about {percent} percent full, {litres} litres',
  'Güncelleme {stamp}': 'Updated {stamp}',
  'Gün batımı': 'Sunset',
  'Yağmurlu yol': 'Rainy road',
  'Karlı yol': 'Snowy road',
  'Yıldızlı gece': 'Starry night',
  Sade: 'Plain',
  Bitti: 'Done',

  // Entries
  'Alınan yakıt (L)': 'Fuel added (L)',
  'Kilometre sayacı': 'Odometer',
  'Önce yakıtı göstergedeki yere kadar çek.': 'First pull the fuel to where the gauge stands.',
  'Kaç litre aldın?': 'How many litres did you add?',
  'Kilometreyi yaz': 'Type the odometer reading',
  'Kaydı düzenle': 'Edit entry',
  'Depodaki seviye': 'Level in the tank',
  'Son kayıt {km} km · {when}': 'Last entry {km} km · {when}',
  'Henüz kilometre kaydı yok.': 'No odometer entries yet.',
  'Arabanın göstergesi neyi gösteriyor?': 'What does the car’s gauge show?',
  'Alınan yakıt': 'Fuel added',
  '{litres} litre eklendi, depoda {total}': '{litres} litres added, {total} in the tank',
  bilinmiyor: 'unknown',
  'Yakıtı sağa çek ya da litreyi yaz': 'Pull the fuel to the right, or type the litres',
  menzil: 'range',
  'Depo doldu mu?': 'Is the tank full?',
  'Tarih ve saat': 'Date and time',
  'Şimdiye dön': 'Back to now',
  'Şimdi · Değiştir': 'Now · Change',
  Tarih: 'Date',
  Saat: 'Time',
  'GG.AA.YYYY': 'DD.MM.YYYY',
  'SS:DD': 'HH:MM',
  'Depodaki seviye yanlış mı?': 'Is the level in the tank wrong?',
  '{litres} L ekle': 'Add {litres} L',
  'Bu kayıt artık mevcut değil.': 'This entry no longer exists.',
  'Önce araç bilgilerini kaydet.': 'Save the car’s details first.',
  'Geçerli bir tarih (GG.AA.YYYY) ve saat (SS:DD) gir.':
    'Enter a valid date (DD.MM.YYYY) and time (HH:MM).',
  'Gelecekte bir tarih seçemezsin.': 'The date can’t be in the future.',
  'Sıfırdan büyük bir litre değeri gir.': 'Enter an amount in litres that is above zero.',
  'Yakıt miktarı depo kapasitesini aşamaz.': 'The fuel can’t be more than the tank holds.',
  'Kilometreyi negatif olmayan bir tam sayı olarak gir.':
    'Enter the odometer as a whole number, zero or above.',
  'Bu saatte farklı bir kilometre kaydı var.': 'There is a different odometer entry at this time.',
  'Kilometre önceki kayıttan düşük olamaz.':
    'The odometer can’t be lower than in the entry before.',
  'Kilometre sonraki kayıttan yüksek olamaz.':
    'The odometer can’t be higher than in the entry after.',
  'Bu soru kapandı. Yakıt aldıysan “Yakıt ekle” ile kaydet.':
    'This question has closed. If you bought fuel, save it with “Add fuel”.',
  'Depo doldu mu, kısmi alım mı? Birini seç.': 'Full tank or partial fill-up? Choose one.',
  'Kaydı sil?': 'Delete entry?',
  '{when} tarihli kayıt silinecek. Tahminler yeniden hesaplanacak. Bu işlem geri alınamaz.':
    'The entry of {when} will be deleted and the estimates recalculated. This can’t be undone.',
  'Kayıt silinemedi': 'Entry not deleted',
  'Henüz kayıt yok. Ana ekrandan yakıt veya kilometre ekleyebilirsin.':
    'No entries yet. You can add fuel or the odometer reading on the main screen.',
  'Dolu depo': 'Full tank',

  // The fuel level
  Seçilmedi: 'Not chosen',
  Boş: 'Empty',
  Dolu: 'Full',
  'Göstergedeki yakıt (isteğe bağlı)': 'Fuel on the gauge (optional)',
  'Seviye seçimini temizle': 'Clear the level',
  'Göstergendeki yere kadar çek': 'Pull to where your gauge stands',
  'Yakıt seviyesi': 'Fuel level',
  'yaklaşık {litres} litre': 'about {litres} litres',

  // The fuel page
  'Tahmini menzil {km} kilometre, depo yüzde {percent} dolu, {litres} litre':
    'Estimated range {km} kilometres, tank {percent} percent full, {litres} litres',
  'Gerçek menzil bu aralıkta olabilir': 'The real range may be anywhere in here',
  'Menzili görmek için depoyu doldurduğunda yakıt ekle.':
    'To see the range, add fuel here when you fill the tank.',
  'Şehir içi tüketim': 'City consumption',
  'Şehir dışı tüketim': 'Highway consumption',
  'Son düzeltme': 'Last correction',
  'Yakıt alımları': 'Fill-ups',
  'Henüz yakıt alımı yok. İlk kaydın için “Yakıt ekle”ye dokun.':
    'No fill-ups yet. Tap “Add fuel” for your first one.',
  'Yolculuklar kilometre sayacından uzun. Başka araçla yaptıklarını Yolculuklar’da işaretle.':
    'The trips add up to more than the odometer. In Trips, mark the ones you made in another car.',
  'Depo doldurmaları arasında kayıtlı yol yok. Yakıt ve kilometre kayıtlarını kontrol et.':
    'No distance was recorded between full tanks. Check your fuel and odometer entries.',
  'Depo doldurmaları arasında ölçülen tüketim {average} L/100 km, beklenenden çok farklı. Kayıtlarını kontrol et. Doğruysa girilen ortalama tüketim yanlış olabilir.':
    'The consumption measured between full tanks is {average} L/100 km, far from what was expected. Check your entries. If they are right, the average consumption you entered may be wrong.',
  'Henüz yok': 'None yet',

  // My cars
  'Araç seçilmedi': 'No car chosen',
  'Bağlantı değişti': 'The connection has changed',
  'Araç ses sistemine bağlanıp tekrar dene.': 'Connect to the car’s sound system and try again.',
  'Ses sistemini eşleştir': 'Pair the sound system',
  '{device} bağlandığında yeni sürüşler {car} aracına kaydedilecek.':
    'When {device} is connected, new trips will be saved to {car}.',
  'Önceki eşleştirme kaldırılacak.': 'The earlier pairing will be removed.',
  'Kulaklık veya birden fazla araçta kullandığın bir cihazı seçme.':
    'Don’t choose headphones or a device you use in more than one car.',
  Eşleştir: 'Pair',
  'Sürüş sürüyor': 'Trip in progress',
  'Sıradaki sürüş için seçili': 'Chosen for the next trip',
  'Ana ekranda': 'On the main screen',
  'Yolculuğu taşı': 'Move the trip',
  'Yolculuk seçtiğin araca taşınır. İki aracın yakıt tahmini yeniden hesaplanır.':
    'The trip moves to the car you choose. The fuel estimates of both cars are recalculated.',
  'Bu araca taşı': 'Move to this car',
  Uygun: 'OK',
  'Kontrol et': 'Check',
  'Ana ekranda göster': 'Show on the main screen',
  'Bilgileri ve fotoğrafı': 'Details and photo',
  Sürüşler: 'Trips',
  'Eşleştirdiğin ses sistemi bağlanınca yeni sürüşler bu araca kaydedilir.':
    'When the sound system you paired is connected, new trips are saved to this car.',
  'Arabanın ses sistemine bağlanınca burada eşleştirebilirsin. Sonra sürüşler kendiliğinden bu araca kaydedilir.':
    'Once connected to the car’s sound system, you can pair it here. Trips are then saved to this car by themselves.',
  'Sıradaki sürüş bu araçla': 'Next trip is with this car',
  Kaldır: 'Remove',
  '{device} ile eşleştir': 'Pair with {device}',
  'Aracı otomatik tanı': 'Recognise the car automatically',
  'Şimdi bağlı olan': 'Connected now',
  'Eşleştirmek için aracın sayfasını aç. Birden çok araç varsa, tanınmayan sürüşler sen araç seçene kadar yakıt hesabına katılmaz.':
    'To pair it, open the car’s page. With more than one car, trips that aren’t recognised stay out of the fuel estimate until you choose a car.',
  'Bağlı cihaz yok': 'No device connected',
  'Araç ses sistemini iPhone’da ses çıkışı olarak seç':
    'Choose the car’s sound system as the iPhone’s audio output',
  '{car} ile eşleşti': 'Paired with {car}',
  'Bir araçla eşleşmedi': 'Not paired with a car',
  'Bağlantıyı yenile': 'Check the connection again',
  'Bluetooth, USB veya CarPlay ile ses çıkışı olan araç, sürüş algılandığında seçilir. Arka planda da çalışması için takibi ve “Her Zaman” konum iznini aç. Yalnızca şarj eden kablo tanınmaz.':
    'A car that plays sound over Bluetooth, USB or CarPlay is chosen when a trip is detected. For this to work in the background too, turn on tracking and “Always” location access. A cable that only charges is not recognised.',
  'Kilit ekranına “Aktif araç” widget’ını ekleyebilirsin.':
    'You can add the “Open car” widget to your lock screen.',
  'Kilit ekranı bildirimlerini kontrol et': 'Check the lock screen notifications',
  'Şu yolculuklarda hangi araçtaydın? Seçene kadar yakıt hesabına katılmazlar.':
    'Which car were you in on these trips? They stay out of the fuel estimate until you choose.',
  'Başka araç, hesaba katma': 'Another car, leave it out',
  'Sürüş sürüyor. Park edince araç seç.': 'Trip in progress. Choose the car once parked.',
  '+ Araç ekle': '+ Add car',
  'Kaldırılan araçlar': 'Removed cars',
  'Geri getir': 'Bring back',
  'Bildirim izni açık': 'Notifications are allowed',
  'Bildirim izni kapalı': 'Notifications are not allowed',
  'Canlı Etkinlik başlatılamazsa algılanan araç için yakıt ve menzil bildirimi gösterilir.':
    'If the Live Activity can’t start, a notification shows the fuel and range of the car that was recognised.',
  'iPhone Ayarları → Bildirimler bölümünden kilit ekranı bildirimlerini açabilirsin.':
    'You can turn on lock screen notifications in the iPhone’s Settings → Notifications.',

  // Location
  'Yolculukların kendiliğinden kaydedilsin': 'Let your trips record themselves',
  'Sen bir şeye basmadan yolculukların kaydedilir, menzil de ona göre güncellenir.':
    'Your trips are recorded without a tap, and the range follows.',
  'Bunun için konum iznini “Her Zaman” olarak vermen gerekiyor.':
    'For this, location access has to be set to “Always”.',
  'Konum kayıtların telefonunda kalır.': 'Your location records stay on your phone.',
  'Konum izni verilmedi, yolculukların kaydedilmiyor.':
    'Location access was not given, so your trips are not recorded.',
  'Konum Servisleri kapalı, yolculukların kaydedilmiyor. iPhone’da Ayarlar > Gizlilik ve Güvenlik > Konum Servisleri’ni aç.':
    'Location Services are off, so your trips are not recorded. On the iPhone, turn on Settings > Privacy & Security > Location Services.',
  'Konum izni kapalı, yolculukların kaydedilmiyor. Konum’u “Her Zaman” yap.':
    'Location access is off, so your trips are not recorded. Set Location to “Always”.',
  'Konum izni yalnızca uygulamayı kullanırken açık, yolculukların kaydedilmeyebilir. Konum’u “Her Zaman” yap.':
    'Location access is only on while you use the app, so trips may be missed. Set Location to “Always”.',
  '“Kesin Konum” kapalı, yolculukların kaydedilmiyor. Konum’a girip aç.':
    '“Precise Location” is off, so your trips are not recorded. Turn it on under Location.',
  '“Hareket ve Fitness” kapalı, yolculukların geç kaydedilebilir ya da hiç kaydedilmeyebilir. Bu izni aç.':
    '“Motion & Fitness” is off, so trips may be recorded late or missed. Turn it on.',
  'İzin ver': 'Allow',

  // Settings
  'Paylaşılacak veri yok': 'Nothing to share',
  'Veriler paylaşılamadı': 'Data not shared',
  'Dosyada konumların var': 'The file contains your locations',
  'Bu dosya, evin ve iş yerin dahil nerelere gittiğini gösterir.':
    'This file shows where you have been, including your home and workplace.',
  Paylaş: 'Share',
  'Verileri paylaş': 'Share data',
  'Gittiğin yerler de dosyaya eklensin mi?': 'Include the places you went to?',
  'Konumsuz paylaş': 'Share without locations',
  'Konumlarla paylaş': 'Share with locations',
  'Tüm veriler silinsin mi?': 'Delete all data?',
  'Araçların, yolculukların, konum kayıtların, yakıt ve km girişlerin, istasyon soruları ve bildirimleri silinir. Takip durur. Bu işlem geri alınamaz.':
    'This deletes your cars, trips, location records, fuel and odometer entries, and the station questions and notifications. Tracking stops. This can’t be undone.',
  'Silme tamamlanmadı': 'Deletion not finished',
  'Bazı veriler telefonda kalmış olabilir. Tekrar dene.':
    'Some data may still be on the phone. Try again.',
  'Hiçbir şey silinmedi': 'Nothing was deleted',
  'Takip durdurulamadı. Tekrar dene.': 'Tracking could not be stopped. Try again.',
  'Lastik basıncı ve hava': 'Tyre pressure and weather',
  'OBD-II adaptörü': 'OBD-II adapter',
  'Araç hesapları (API)': 'Car accounts (API)',
  'Geliştirici: tüm markalar': 'Developer: all makes',
  'Güncelleniyor…': 'Updating…',
  'Kapalı, sürüşlerin kaydedilmiyor': 'Off, your trips are not recorded',
  'Konum izni sınırlı': 'Location access is limited',
  Açık: 'On',
  'Durum kontrol ediliyor…': 'Checking…',
  'Araç bilgileri ve fotoğrafı': 'Car details and photo',
  Görünüm: 'Appearance',
  'Telefonla aynı': 'Same as phone',
  'Açık|tema': 'Light',
  Koyu: 'Dark',
  Dil: 'Language',
  'Yolculuk takibi': 'Trip tracking',
  'Sürüşlerini kaydetmek için arka planda konum kullanılır. Kesintisiz takip için konum iznini “Her Zaman” yap.':
    'Location is used in the background to record your trips. For tracking without gaps, set location access to “Always”.',
  'Otomatik takip': 'Automatic tracking',
  'iPhone izinleri': 'iPhone permissions',
  'Ayarlar açılamadı': 'Settings could not be opened',
  'Yakıtı araçtan oku': 'Read fuel from the car',
  'İsteğe bağlı. Her araç bu bilgiyi vermez.': 'Optional. Not every car reports it.',
  Verilerim: 'My data',
  'Kayıtların telefonunda durur.': 'Your records stay on your phone.',
  'Tüm verileri sil': 'Delete all data',
  Yardım: 'Help',
  'Geliştirici araçları': 'Developer tools',
  'Tüm hakları saklıdır.': 'All rights reserved.',

  // Station questions
  'Saat {time}': 'At {time}',
  '{day}, saat {time}': '{day}, {time}',
  Almadım: 'I didn’t',
  '{when}: istasyonda durdun. Yakıt aldın mı?':
    '{when}: you stopped at a station. Did you buy fuel?',
  'Yakıt aldın mı?': 'Did you buy fuel?',
  'Saat {time}: istasyonda durdun.': '{time}: you stopped at a station.',
  'İstasyonda durduğunda sana soralım mı?': 'Shall we ask you when you stop at a station?',

  // Trips
  'Başka araç': 'Another car',
  'yakıt hesabı dışında': 'not in the fuel estimate',
  'Yolculuk ayrıntılarını açar': 'Opens the trip’s details',
  '7 gün': '7 days',
  '30 gün': '30 days',
  'Son 7 gün': 'Last 7 days',
  'Son 30 gün': 'Last 30 days',
  'Tüm yolculuklar': 'All trips',
  'Hepsini göster': 'Show all',
  yolculuk: 'trips',
  'yolculuk|tek': 'trip',
  süre: 'time',
  yakıt: 'fuel',
  'Yola çık': 'Drive off',
  'Kayıt sürüşle birlikte kendiliğinden başlar, uygulamayı açman gerekmez.':
    'Recording starts by itself when you drive. You don’t need to open the app.',
  'Park et': 'Park',
  'Yolculuk, durduktan birkaç dakika sonra bu sayfaya eklenir.':
    'The trip appears on this page a few minutes after you stop.',
  'Özetini gör': 'See the summary',
  'Mesafe, süre, tahmini yakıt ve gittiğin yolun çizimi hazır olur.':
    'Distance, duration, estimated fuel and a drawing of your route are ready.',
  'İlk yolculuğun burada görünecek': 'Your first trip will appear here',
  'Takip açık, ilk sürüşünü bekliyor.': 'Tracking is on, waiting for your first trip.',
  'Takip kapalı, sürüşlerin kaydedilmiyor.': 'Tracking is off, your trips are not recorded.',
  'Konum izni sınırlı, sürüşlerin kaydedilmeyebilir.':
    'Location access is limited, so trips may be missed.',
  'Takibi ayarlardan aç': 'Turn on tracking in the settings',
  'Konum iznini düzelt': 'Fix the location access',
  'Kilometreyi elle gir': 'Enter the odometer by hand',
  'Kaydedilmeyen yol da yakıt tahminine katılır.':
    'Distance that wasn’t recorded then counts in the fuel estimate too.',
  'Gittiğin yollar telefonunda kalır.': 'Your routes stay on your phone.',
  'Bu dönemde yolculuk yok.': 'No trips in this period.',
  'Gidilen yolun çizimi': 'Drawing of the route',
  Başlangıç: 'Start',
  Varış: 'Arrival',
  Mesafe: 'Distance',
  Süre: 'Duration',
  'Ortalama hız': 'Average speed',
  'Tahmini yakıt': 'Estimated fuel',
  'Bu yolculuk yakıt hesabına dahil edilmiyor.': 'This trip is not in the fuel estimate.',
  'Bitiş konumunu Apple Haritalar’da gösterir': 'Shows where the trip ended in Apple Maps',
  'Yolculuğun bitişi': 'End of the trip',
  'Harita açılamadı': 'The map could not be opened',
  'Vardığın yeri haritada aç': 'Open where you arrived on the map',
  'Başka aracıma taşı ›': 'Move to another of my cars ›',
  'Yolculuk sürüyor. Başka araçtaysan bittiğinde buradan işaretleyebilirsin.':
    'The trip is in progress. If you are in another car, you can mark that here once it has ended.',
  'Bu benim aracım': 'This is my car',
  'Bu benim aracım değil': 'This is not my car',
  'Şehir dışı': 'Highway',
  'Şehir içi': 'City',
  ' (+{n} gün)': [' (+{n} day)', ' (+{n} days)'],
  '1 dk’dan az': 'Under 1 min',
  '{minutes} dk': '{minutes} min',
  '{hours} sa': '{hours} h',
  'km/sa': 'km/h',

  // Welcome and tutorial
  'Sürüş testini açmak için basılı tut': 'Hold to open the drive test',
  'Arabaya binmeden ne kadar yolun kaldığını gör.':
    'See how far you can go before you get in the car.',
  Başla: 'Start',
  Geç: 'Skip',
  Sonraki: 'Next',
  'Sen sadece sür.': 'You just drive.',
  'Yol aldıkça menzilin azalır.': 'Your range drops as you go.',
  'Benzin alınca gir.': 'Enter it when you fill up.',
  'Depoyu doldurunca tahmin kesinleşir.': 'A full tank makes the estimate exact.',
  'Çıkmadan önce bak.': 'Look before you leave.',
  "Menzilin ana ekranındaki widget'ta.": 'Your range is in the widget on your Home Screen.',
  'tahmini menzil yaklaşık {km} km': 'estimated range about {km} km',
  'İstasyona vardın': 'You have reached the station',
  'Adım {step} / {total}': 'Step {step} of {total}',
  Örnek: 'Example',
  'Sürmek için basılı tut': 'Hold to drive',
  'Doldurmak için basılı tut': 'Hold to fill up',
  'Arabayı sür': 'Drive the car',
  'Depoyu doldur': 'Fill the tank',
  'Yolun dörtte birini sürer': 'Drives a quarter of the way',
  'Deponun dörtte birini ekler': 'Adds a quarter of a tank',
  'Örnek widget: {label}': 'Example widget: {label}',
  'Eklemek için ana ekranında boş bir yere basılı tut,':
    'To add it, hold an empty spot on your Home Screen, then tap',
  "'ye ve ": ' and ',
  'Araç Takımı Ekle': 'Add Widget',
  "'ye dokun.": '.',
  'Seviye kesin': 'Level is exact',
  'Seviye tahmini': 'Level is estimated',

  // Setup
  Benzin: 'Petrol',
  Dizel: 'Diesel',
  dizel: 'diesel',
  hibrit: 'hybrid',
  Manuel: 'Manual',
  Otomatik: 'Auto',
  Motor: 'Engine',
  'Motorumu bilmiyorum': 'I don’t know my engine',
  'Bu yılın tipik değerleriyle devam et': 'Go on with typical values for this year',
  '{litres} L depo': '{litres} L tank',
  'Depo (L)': 'Tank (L)',
  'Tüketim (L/100 km)': 'Use (L/100 km)',
  'Depo göstergen nerede duruyorsa orayı seç. Menzilin hemen görünür.':
    'Choose where your fuel gauge stands. You will see your range at once.',
  'Bu yakıtla yaklaşık': 'With this fuel you can go about',
  ' gidersin.': '.',
  'Fotoğraf şu an yüklenemedi. Yüklenince aracın bu renkte görünecek.':
    'The photo could not be loaded just now. Once it is, your car will appear in this colour.',
  'Fotoğraf {year} modeline ait.': 'The photo shows the {year} model.',
  '{year} modelinin fotoğrafı yok.': 'There is no photo of the {year} model.',
  'Çizime dön': 'Back to the drawing',
  '{year} modelinin fotoğrafını kullan': 'Use the photo of the {year} model',
  'Kasa tipi': 'Body type',
  'Aracını ara': 'Search for your car',
  'Marka veya model': 'Make or model',
  'Kıbrıs’ta yaygın': 'Common in Cyprus',
  '{model} ile aynı': 'Same as {model}',
  'Devamı için yazmayı sürdür.': 'Keep typing to see more.',
  'Aracımı bulamadım': 'I can’t find my car',
  'Ruhsatta veya araç kitapçığında yazar.':
    'They are in the registration papers or the owner’s manual.',
  'Bu modelin yakıt bilgisi listede yok. İkisini elle gir.':
    'This model’s fuel details are not in the list. Enter both by hand.',
  'Modelin tipik değerleri, tahmini. Uygulama gerçek tüketimini sürdükçe öğrenir.':
    'Typical values for the model, an estimate. The app learns what you really use as you drive.',
  '{model} verisinden dolduruldu.': 'Filled in from the {model}.',
  'Listeden dolduruldu, değiştirebilirsin.': 'Filled in from the list. You can change it.',
  'Aracın hangisi?': 'Which car is yours?',
  'Depo ve tüketimi biz dolduracağız.': 'We will fill in the tank and the consumption.',
  'Kaç model?': 'Which year?',
  'Motoru hangisi?': 'Which engine?',
  'Aracın böyle görünecek': 'How your car will look',
  'Hangi renk?': 'Which colour?',
  'Aracını anlat': 'Describe your car',
  'Dört bilgi yeter.': 'Four details are enough.',
  'Son bir bakış': 'One last look',
  'Yakıt bilgisini gir, gerisi hazır.': 'Enter the fuel details, the rest is ready.',
  'Hepsi hazır, istersen değiştir.': 'It is all ready. Change it if you like.',
  '{car} aracını geri getir': 'Bring back {car}',
  'Bu seçimle motor kalmadı.': 'No engine is left with this choice.',
  'Aracımı kaydet': 'Save my car',
  '{model} çizimi': 'Drawing of a {model}',

  // Tyres and weather
  'Bütün değerleri aynı birimle gir: 2,3 (bar), 33 (psi) veya 230 (kPa).':
    'Enter all values in the same unit: 2.3 (bar), 33 (psi) or 230 (kPa).',
  'Bugünün havası alınıyor…': 'Loading today’s weather…',
  'Hava için konum izni gerekiyor.': 'The weather needs location access.',
  'Hava durumu alınamadı. İnternetini kontrol et.':
    'The weather could not be loaded. Check your internet connection.',
  'Öneri {pressure}': 'Rec. {pressure}',
  '{wheel} lastik basıncı': '{wheel} tyre pressure',
  'Ölçtüğün basınçları girersin': 'Enter the pressures you measured',
  ölçülmedi: 'not measured',
  ', eksik': ', low',
  ', fazla': ', high',
  ', öneri {pressure}': ', recommended {pressure}',
  Eksik: 'Low',
  Fazla: 'High',
  'Son ölçüm: {day}': 'Last measured: {day}',
  'Araçtan alındı: {day}': 'From the car: {day}',
  'Aracın bildirdiği hedef basınca göre.': 'Based on the target pressure that the car reports.',
  'Lastikler soğukken ölç. bar, psi veya kPa yazabilirsin.':
    'Measure while the tyres are cold. You can type bar, psi or kPa.',
  'Kaydediliyor…': 'Saving…',
  'Yeni ölçüm gir': 'Enter a new measurement',
  'Basınçları gir': 'Enter the pressures',
  'Önerilen basınç · tahmini': 'Recommended pressure · estimate',
  'Önerilen basınç': 'Recommended pressure',
  'Bu araç için güvenli bir tahmin yok. Doğrusu sürücü kapısının içindeki veya depo kapağındaki etikette yazar.':
    'There is no safe estimate for this car. The right value is on the label inside the driver’s door or on the fuel flap.',
  'Bu tür araçlarda yaygın olan değerdir, senin aracınınki farklı olabilir. Kapının içindeki veya depo kapağındaki etiket farklıysa etikete uy ve buraya gir.':
    'This is common for cars of this kind, and yours may differ. If the label inside the door or on the fuel flap says otherwise, follow the label and enter it here.',
  'Etiketten girdiğin değere göre. Yük ve kalabalıkta etiketteki yüklü değere uy.':
    'Based on the value you entered from the label. With passengers or luggage, follow the label’s value for a full load.',
  Ön: 'Front',
  Arka: 'Rear',
  'Önerilen ön basınç': 'Recommended front pressure',
  'Önerilen arka basınç': 'Recommended rear pressure',
  'Etiketteki değerleri girersin': 'Enter the values on the label',
  'Etiket değerini değiştir': 'Change the label’s value',
  'Etiketteki değeri gir': 'Enter the label’s value',
  Hava: 'Weather',
  'Hava için bulunduğun yerin yaklaşık konumu (10 km kadar) Open-Meteo’ya gönderilir. Hava verisi: Open-Meteo.com (CC BY 4.0)':
    'For the weather, your approximate location (to about 10 km) is sent to Open-Meteo. Weather data: Open-Meteo.com (CC BY 4.0)',
  'Bugün {degrees}°. Önümüzdeki 3 gün:': 'Today {degrees}°. The next 3 days:',
  'Araç için özel bir uyarı yok.': 'Nothing special to watch for with the car.',
  'sol ön': 'front left',
  'sağ ön': 'front right',
  'sol arka': 'rear left',
  'sağ arka': 'rear right',
  'Dört lastiğin': 'All four tyres',
  '{list} ve {last}': '{list} and {last}',
  '{wheels} lastiğin': '{wheels} tyre',
  '{wheels} lastiğin|çoğul': '{wheels} tyres',
  'Henüz ölçüm yok': 'No measurement yet',
  'Lastikler soğukken ölç, dört tekerin değerini gir.':
    'Measure while the tyres are cold, and enter all four.',
  'Ölçümün kayıtlı': 'Your measurement is saved',
  'Uygun olup olmadığını görmek için etiketteki basıncı gir.':
    'To see whether it is right, enter the pressure on the label.',
  '{tyres} havası eksik': '{tyres}: pressure too low',
  '{tyres} havası eksik görünüyor': '{tyres}: pressure looks too low',
  '{tyres} havası fazla': '{tyres}: pressure too high',
  '{tyres} havası fazla görünüyor': '{tyres}: pressure looks too high',
  '{tyres} havası fazla.': '{tyres}: pressure too high.',
  'Lastik basınçların uygun': 'Your tyre pressures are right',
  'Lastik basınçların uygun görünüyor': 'Your tyre pressures look right',
  'Hava basmadan veya indirmeden önce etikete bak.':
    'Check the label before you add or let out air.',
  'Önerilen basınca kadar hava bas.': 'Add air up to the recommended pressure.',
  'Fazla havayı lastik soğukken indir.': 'Let out the extra air while the tyre is cold.',
  'Ölçümden beri hava {degrees}° soğudu, basınç yaklaşık {pressure} düşmüş olabilir. Yeniden ölç.':
    'It is {degrees}° colder than when you measured, so the pressure may have dropped by about {pressure}. Measure again.',
  'Ölçümden beri hava {degrees}° ısındı, basınç yaklaşık {pressure} artmış olabilir. Yeniden ölç.':
    'It is {degrees}° warmer than when you measured, so the pressure may have risen by about {pressure}. Measure again.',
  'Son ölçümün üzerinden {n} gün geçti. Yeniden ölç.': [
    'You last measured {n} day ago. Measure again.',
    'You last measured {n} days ago. Measure again.',
  ],
  'Kar bekleniyor. Kış lastiği veya zincir hazır olsun.':
    'Snow is expected. Have winter tyres or chains ready.',
  'Don olabilir. Cam suyu ve soğutma sıvısının donmaya dayanıklı olduğuna bak.':
    'It may freeze. Check that the washer fluid and coolant can take frost.',
  'Yağış bekleniyor. Lastik diş derinliğine, sileceklere ve farlara bak.':
    'Rain is expected. Check the tyre tread, wipers and lights.',
  'Sıcak hava geliyor. Soğutma sıvısına bak, sıcak lastiğin havasını indirme.':
    'Hot weather is coming. Check the coolant, and don’t let air out of a warm tyre.',
  'Kuvvetli rüzgâr bekleniyor. Hızını düşür.': 'Strong wind is expected. Slow down.',
  'Önümüzdeki günlerde hava {degrees}°’ye düşecek, bu yüzden {pressure} eklendi.':
    'It will get as cold as {degrees}° in the coming days, so {pressure} was added.',
  'Kış ayında soğuk hava basıncı düşürür, bu yüzden {pressure} eklendi.':
    'Cold winter air lowers the pressure, so {pressure} was added.',

  // Widgets and the drive card
  'Aracını eklemek için aç': 'Open to add your car',
  'Aracını ekle': 'Add your car',
  'Konum kapalı': 'Location off',
  'Konum sınırlı': 'Location limited',
  'Az yakıt · {stamp}': 'Low fuel · {stamp}',
  'yakıt seviyesi bilinmiyor': 'fuel level unknown',
  'az yakıt': 'low fuel',
  'depo yüzde {percent} dolu': 'tank {percent} percent full',
  'güncelleme {stamp}': 'updated {stamp}',
  'Seviye gir': 'Enter level',
  'Sürüş {km} km': 'Trip {km} km',
  'Son sürüş {km} km': 'Last trip {km} km',
} as const satisfies Record<string, string | readonly [one: string, other: string]>;
