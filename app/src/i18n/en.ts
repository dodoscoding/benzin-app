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
  'Yakıta dön': 'Back to fuel',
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
  'Ana ekran': 'Main screen',
  Yolculuklar: 'Trips',
  Araçlarım: 'My cars',
  Ayarlar: 'Settings',
  Araç: 'Car',
  Yaklaşık: 'About',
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
  'Görsel seçimi kaydedilemedi. Garajdan tekrar seçebilirsin.':
    'The picture was not saved. You can choose it again in the garage.',
  'Örn. Kara Şimşek': 'E.g. Black Lightning',
  'Araca verdiğin isim': 'Your name for the car',

  // The app around the pages
  'Takip kapalı': 'Tracking is off',
  'Takip açık': 'Tracking is on',
  'Takip kapalı, yeni yolculuklar menzile yansımıyor.':
    'Tracking is off, so new trips don’t change the range.',
  'Takibi aç': 'Turn tracking on',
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
  'Bu hesapta ana kullanıcısı olduğun araç yok.':
    'There is no car in this account that you are the main user of.',
  'Hangi araç?': 'Which car?',
  'Değerler aktif araca ({car}) kaydedilir.': 'Readings are saved for the active car ({car}).',
  'Bu marka için uygulamada henüz API yok. OBD-II adaptörünü deneyebilirsin.':
    'The app does not yet support an API for this make. You can try an OBD-II adapter.',
  'Mercedes verisini yalnızca şirketlere satıyor. OBD-II adaptörünü deneyebilirsin.':
    'Mercedes only sells vehicle data to businesses. You can try an OBD-II adapter.',
  'Son otomatik okuma ({when}): {result}': 'Last automatic reading ({when}): {result}',
  'Şimdi al': 'Read now',
  'Lastik basınçları alındı.': 'Tyre pressures received.',
  'Lastik basınçlarında yeni veri yok.': 'No new tyre pressure readings.',
  'Okunuyor…': 'Reading…',
  'Bağlantı kurulamadı.': 'Could not connect.',
  'Bağlantıyı kaldır': 'Disconnect',
  Onayladım: 'I have confirmed it',
  'VCC API anahtarı': 'VCC API key',
  'Araç yakıt miktarını bildirmiyor.': 'The car does not report its fuel.',
  'şasi …{vin}': 'VIN …{vin}',
  '{maker} hesabına internetten gir, CarData bölümünde bir Client ID oluştur ve CarData API iznini aç. Aracın ana kullanıcısı olman gerekir.':
    'Sign in to your {maker} account on the web, create a Client ID in its CarData section and turn on the CarData API permission. You must be the car’s main user.',
  'Pleos Playground’a üye ol, Workspace › My Vehicle Data API altında Hyundai’yi seç, Bluelink hesabınla gir ve verilen anahtarları buraya yaz.':
    'Join Pleos Playground, choose Hyundai under Workspace › My Vehicle Data API, sign in with your Bluelink account and type the keys that you get here.',
  'Pleos Playground’a üye ol, Workspace › My Vehicle Data API altında Kia’yı seç, Kia Connect hesabınla gir ve verilen anahtarları buraya yaz.':
    'Join Pleos Playground, choose Kia under Workspace › My Vehicle Data API, sign in with your Kia Connect account and type the keys that you get here.',
  'MyŠkoda uygulamasında kişisel bir API anahtarı oluştur. Şasi numarası ruhsatta yazar.':
    'Create a personal API key in the MyŠkoda app. The VIN is in the car’s registration document.',
  'Volvo ID’nle gir, bir uygulama oluştur ve Publish’e bas. Bütün izinleri seç, Redirect URI olarak {address} yaz.':
    'Sign in with your Volvo ID, create an application and press Publish. Choose all permissions, and type {address} as the Redirect URI.',
  'Yakıt ve dört lastiğin basıncı, uygulamayı açtığında kendiliğinden gelir.':
    'The fuel and the pressure of all four tyres come in by themselves when you open the app.',
  'Yakıt, uygulamayı açtığında kendiliğinden gelir. Lastik basıncını bu marka vermiyor.':
    'The fuel comes in by itself when you open the app. This make does not give tyre pressures.',
  'Uygulama açıldığında veriler kendiliğinden alınır, en çok yarım saatte bir.':
    'The data is read by itself when the app opens, at most every half hour.',
  'Veriler, bu araç aktif olduğunda alınır.': 'The data is read while this car is the open one.',
  'Açılan sayfada bu kodu onayla: {code}': 'Confirm this code on the page that opens: {code}',
  'Onay sayfasını aç': 'Open the confirmation page',
  '{maker} hesabını bağla': 'Connect your {maker} account',
  '{maker} hesabın bağlı': 'Your {maker} account is connected',
  'Bu bilgiler nasıl alınır?': 'How do I get these?',
  'Sayfayı aç': 'Open the page',
  'Client ID': 'Client ID',
  Bağlı: 'Connected',
  yok: 'none',
  'Tüm markalar': 'All makes',
  'Yakıt ve lastik verisi': 'Fuel and tyre data',
  'Yakıtını ve lastik basıncını görmek için aracını seç.':
    'Choose your car to see its fuel and tyre pressures.',
  'Canlı takip': 'Live tracking',
  'Hesap, adaptör ve sensör isteğe bağlıdır. Hiçbiri olmadan da elle girebilirsin.':
    'The account, adapter and sensors are optional. You can also type the values without them.',
  'Üye olman veya ödeme yapman gerekmez. Adaptör ve sensör isteğe bağlıdır.':
    'You don’t need to sign up or pay. The adapter and the sensors are optional.',
  'Bağlantı başlatılamadı. Client ID’yi ve CarData API iznini kontrol et.':
    'Could not start the connection. Check the Client ID and its CarData API permission.',
  'Beklenmeyen bir yanıt geldi.': 'The answer was not what the app expected.',
  'Onay henüz gelmedi. Kodu onaylayıp tekrar dene.':
    'Not confirmed yet. Confirm the code and try again.',
  'Araç listesi alınamadı.': 'The list of cars could not be loaded.',
  'Veri listesi oluşturulamadı.': 'The data list could not be created.',
  'Henüz yok|hesap': 'Not yet',
  'Bağlantı geçersiz. Hesabı yeniden bağla.':
    'The connection is no longer valid. Connect the account again.',
  'Bütün alanları doldur.': 'Fill in all fields.',
  'Bu hesapta araç bulunamadı.': 'No cars were found on this account.',
  'Şasi numarası 17 karakter olmalı. Ruhsatta yazar.':
    'The VIN must be 17 characters long. You can find it on the registration certificate.',
  'Anahtarlar telefondan silindi. Üreticinin sitesinden de kaldırabilirsin.':
    'Keys removed from this phone. You can also revoke them on the manufacturer’s website.',
  '{maker} sayfasında girişi tamamla. Sonunda açılmayan bir sayfa görürsün, bu normaldir. Adres çubuğundaki adresin tamamını kopyalayıp buraya yapıştır.':
    'Complete sign-in on the {maker} page. The last page will fail to load. This is expected. Copy the full address from the address bar and paste it here.',
  'Ford bunu AB’de oturanlara veriyor. Ücretsiz bir geliştirici hesabı aç, FordConnect Query için kişisel kullanımı ve bütün veri türlerini seç, Redirect URL olarak {address} yaz. Anahtarlar yaklaşık iki saat sonra çalışır.':
    'Ford gives this to residents of the EU. Open a free developer account, choose personal use and all data categories for FordConnect Query, and enter {address} as the Redirect URL. The keys work after about two hours.',
  'Pleos Playground’a üye ol, Workspace › My Vehicle Data API altında Genesis’i seç, Genesis hesabınla gir ve verilen anahtarları buraya yaz.':
    'Join Pleos Playground, choose Genesis under Workspace › My Vehicle Data API, sign in with your Genesis account and enter the keys here.',
  '{maker} hesabınla gir ve “device-based” türünde bir erişim oluştur. Aracını ve bütün veri türlerini seç, sertifikayı yapıştır, verilen Client ID’yi buraya yaz.':
    'Sign in with your {maker} account and create a “device-based” credential. Select your car and all data categories, paste the certificate, and enter the Client ID here.',
  'Sertifikayı kopyala': 'Copy the certificate',
  'Sertifikanın süresi doldu. Hesabı yeniden bağla.':
    'The certificate has expired. Connect the account again.',
  'Bağlantı başlatılamadı. Client ID’yi ve yapıştırdığın sertifikayı kontrol et.':
    'Could not start connecting. Check the Client ID and the certificate that you pasted.',
  'Araç bilgisi alınamadı. data.jlr.com’da aracı ve bütün veri türlerini seç.':
    'Could not get the car’s data. Select the car and all data categories at data.jlr.com.',
  'Ford girişi tamamlanamadı. Anahtarlar yeniyse iki saat bekleyip yeniden dene.':
    'The Ford sign-in did not finish. If the keys are new, wait two hours and try again.',
  'Ford bağlantısı geçersiz. Ford yılda bir yeniden giriş ister. Hesabı yeniden bağla.':
    'The Ford connection is no longer valid. Ford asks for a new sign-in once a year. Connect the account again.',
  'Adres (https://localhost/…)': 'Address (https://localhost/…)',
  Bağla: 'Link',
  'API anahtarı': 'API key',
  'Şasi numarası (VIN)': 'Vehicle identification number (VIN)',
  'Bağlantı kaldırıldı.': 'Account disconnected.',
  'Bu araca bağlı hesap yok.': 'No account is linked to this car.',
  'Üreticinin sorgu sınırı doldu. Daha sonra tekrar dene.':
    'The manufacturer’s request limit has been reached. Try again later.',
  'Client ID ve Client Secret kabul edilmedi. Süresi dolduysa Pleos’ta yenile.':
    'Client ID and Client Secret were rejected. If they have expired, renew them in Pleos.',
  'Araç bilgisi alınamadı.': 'Could not get vehicle data.',
  'Araç yakıt veya lastik basıncı bildirmiyor.':
    'The car reports neither fuel level nor tyre pressures.',
  'Škoda yanıt vermedi. API anahtarını ve şasi numarasını kontrol et.':
    'Škoda did not respond. Check the API key and VIN.',
  'Adres eksik veya bu girişe ait değil. Adres çubuğunun tamamını yapıştır.':
    'The address is incomplete or belongs to a different sign-in. Paste the full address.',
  'Volvo girişi tamamlanamadı. Client ID ve Client Secret’ı kontrol edip yeniden dene.':
    'Could not complete the Volvo sign-in. Check the Client ID and Client Secret and try again.',
  'Volvo bağlantısı geçersiz. Hesabı yeniden bağla.':
    'The Volvo connection is no longer valid. Link your account again.',
  'Volvo yanıt vermedi. VCC API anahtarını kontrol et.':
    'Volvo did not respond. Check the VCC API key.',

  // A car's own page and its valve sensors
  'Sensörlerden alındı: {day}': 'From the sensors: {day}',
  'Gösterge değeri': 'Gauge reading',
  'Lastik sensörleri': 'Tyre sensors',
  'Önce göstergendeki yere kadar çek.': 'Pull it to where your gauge stands first.',
  Bilinmiyor: 'Unknown',
  'Yaklaşık {litres} L': 'About {litres} L',
  'Yolculuklarından ve son bilinen seviyeden hesaplandı.':
    'Worked out from your trips and the last known level.',
  'Bir kez gösterge değerini girersen uygulama hesaplamaya başlar.':
    'Enter the gauge reading once and the app starts working it out.',
  'Adaptörden son okuma, {when}: {result}': 'Last reading from the adapter, {when}: {result}',
  'Şimdi oku': 'Read now',
  'Gösterge değerini gir': 'Enter the gauge reading',
  'Adaptör ayarları': 'Adapter settings',
  'OBD-II adaptörü bağla': 'Connect an OBD-II adapter',
  'Yakıtı girmek için bu aracı aktif yap': 'Open this car to enter its fuel',
  'Sensörlerden, {when}.': 'From the sensors, {when}.',
  'Ön sol, ön sağ, arka sol, arka sağ. {source}, {when}.':
    'Front left, front right, rear left, rear right. {source}, {when}.',
  'Araçtan alındı': 'From the car',
  'Sensörlerden alındı': 'From the sensors',
  'Elle girildi': 'Typed in',
  'Basınçları elle girebilir veya sibop sensörü bağlayabilirsin.':
    'You can type the pressures or connect valve sensors.',
  'Lastik sayfasını aç': 'Open the tyre page',
  'Sensör ayarları': 'Sensor settings',
  'Lastik sensörü bağla': 'Connect tyre sensors',
  'Ön sol': 'Front left',
  'Ön sağ': 'Front right',
  'Arka sol': 'Rear left',
  'Arka sağ': 'Rear right',
  'Bluetooth kapalı veya izin verilmemiş.': 'Bluetooth is off or not allowed.',
  '{wheel} kaydedildi': '{wheel} saved',
  'Sensörleri sibop kapağının yerine, sırayla tak. Bulunan sensöre dokunursan o tekere eşlenir.':
    'Screw the sensors on in place of the valve caps, one after the other. Tap a sensor that is found to match it to that wheel.',
  'Bluetooth yayınında adı “BR” olan sibop sensörleri okunur. Bu bağlantı gerçek sensörle henüz denenmedi.':
    'Valve sensors that broadcast over Bluetooth as “BR” are read. This has not been tried with a real sensor yet.',
  'Şimdi tak, dinleniyor…': 'Screw it on now, listening…',
  Sırada: 'Up next',
  '{pressure} bulundu, {wheel} tekere eşle': '{pressure} found, match to the {wheel} wheel',
  'Yeniden eşle': 'Match again',
  'Sensörleri bağla': 'Connect the sensors',
  'Sensörleri kaldır': 'Remove the sensors',
  'Park halinde sensörler birkaç dakikada bir yayın yapar. Değerler uygulama açıkken okunur.':
    'While parked, the sensors broadcast every few minutes. The values are read while the app is open.',

  // Road licence and insurance
  Seyrüsefer: 'Road licence',
  Sigorta: 'Insurance',
  'Bildirimler kapalı': 'Notifications are off',
  'Tarih kaydedildi ama hatırlatma gelmez.': 'The date is saved, but you won’t get a reminder.',
  Yeniledim: 'I’ve renewed it',
  '{kind}: Yeniledim': '{kind}: I’ve renewed it',
  'Tarihi değiştirir': 'Changes the date',
  '{kind} son günü': '{kind}: last valid day',
  'Yeni son gün': 'New last day',
  'Son günü girilmedi': 'No last day entered',
  'Tarih ekle': 'Add date',
  'Tarihi sil': 'Delete date',
  'İlk hatırlatma': 'First reminder',
  '{n} gün önce': ['{n} day before', '{n} days before'],
  'Bir gün önce, son gün ve süre bittikten sonra da hatırlatırız.':
    'We also remind you the day before, on the last day and after it has ended.',
  'Tarihleri eklemek veya değiştirmek için açar': 'Opens the dates, to add or change them',
  '+ Tarih ekle': '+ Add date',
  '{n} gün önce bitti': ['ended {n} day ago', 'ended {n} days ago'],
  'bugün bitiyor': 'ends today',
  'yarın bitiyor': 'ends tomorrow',
  '{n} gün kaldı': ['{n} day left', '{n} days left'],
  '{n} gün sonra bitiyor': ['ends in {n} day', 'ends in {n} days'],
  'gün kaldı': 'days left',
  'gün önce bitti': 'days overdue',
  'gün önce bitti|bir': 'day overdue',
  Yarın: 'Tomorrow',
  bitiyor: 'last day',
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
  '“{typed}” yerine “{corrected}” gösteriliyor.': 'Showing “{corrected}” instead of “{typed}”.',
  '“{words}” eşleşmedi.': 'Nothing matched “{words}”.',
  '“{words}” eşleşmedi, geri kalanına göre gösteriliyor.':
    'No match for “{words}”, showing results for the rest.',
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
  'Aktif araç değişti. Tekrar oku.': 'The active car changed. Read again.',
  'Otomatik okuma açık: uygulama açılınca depo seviyesi adaptörden alınır.':
    'Automatic readings are on. The app reads the fuel level from the adapter when it opens.',
  'Otomatik okumayı kapat': 'Turn off automatic readings',
  'Otomatik okuma kapatıldı.': 'Automatic readings are off.',
  '{percent} kaydedildi.': 'Saved {percent}.',
  'Adaptöre veya araca ulaşılamadı.': 'Could not reach the adapter or the car.',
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
  'yakıtın yeter': 'enough fuel',
  'yakıtın ucu ucuna yeter': 'just enough fuel',
  'yakıtın yetmeyebilir': 'fuel may not last',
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
  'Havaya göre': 'By the weather',
  'Güneşli yol': 'Sunny road',
  'Gün doğumu': 'Sunrise',
  'Gün batımı': 'Sunset',
  'Bulutlu yol': 'Cloudy road',
  'Sisli yol': 'Foggy road',
  'Yağmurlu yol': 'Rainy road',
  'Karlı yol': 'Snowy road',
  'Yıldızlı gece': 'Starry night',
  Sade: 'Plain',
  Bitti: 'Done',
  'Tema bulunduğun yerin havasına göre değişsin mi?':
    'Change the scene by the weather where you are?',
  'Bunun için bulunduğun yer 10 km kadar yuvarlanarak Open-Meteo’ya gönderilir: uygulama açıkken en çok saatte bir. Ana ekranındaki widget da, uygulama kapalıyken bile, en çok yarım saatte bir son gönderilen yerin havasını sorar. Lastik sayfası da bu havayı kullanır ve oradan kapatabilirsin. Göndermezsen tema yalnızca saate göre değişir.':
    'For this, where you are, rounded to about 10 km, is sent to Open-Meteo: at most once an hour while the app is open. The widget on your Home Screen also asks for the weather at the place last sent, at most every half hour, even while the app is closed. The tyre page uses this weather too, and you can turn it off there. If you don’t send it, the scene only follows the time of day.',
  'Yalnızca saate göre': 'Only by the time',
  'Hava verisi: Open-Meteo.com (CC BY 4.0)': 'Weather data: Open-Meteo.com (CC BY 4.0)',
  'Hava henüz alınamadı. Tema şimdilik saate göre değişiyor.':
    'There is no weather yet. For now the scene follows the time of day.',
  'Widget’ın da havayı izlemesi için “Havaya göre”ye yeniden dokun.':
    'Tap “By the weather” again to let the widget follow the weather too.',
  'Tema yalnızca saate göre değişiyor.': 'The scene only follows the time of day.',

  // Entries
  'Alınan yakıt (L)': 'Fuel added (L)',
  'Kilometre sayacı': 'Odometer',
  'Önce yakıtı göstergedeki yere kadar çek.': 'First pull the fuel to where the gauge stands.',
  'Kaç litre aldın?': 'How many litres did you add?',
  'Kilometreyi yaz': 'Type the odometer reading',
  'Kaydı düzenle': 'Edit entry',
  'Kaydı düzenlemek için açar': 'Opens the entry to edit it',
  'Kaydı sil': 'Delete entry',
  'Depodaki seviye': 'Level in the tank',
  'Tahmin: {percent}': 'Estimate: {percent}',
  Seviye: 'Level',
  'Son kayıt {km} km · {when}': 'Last entry {km} km · {when}',
  'Henüz kilometre kaydı yok.': 'No odometer entries yet.',
  'Arabanın göstergesi neyi gösteriyor?': 'What does the car’s gauge show?',
  'Yakıt almadan önce gösterge neyi gösteriyordu?':
    'What did the gauge show before you bought fuel?',
  'Alınan yakıt': 'Fuel added',
  '{litres} litre eklendi, depoda {total}': '{litres} litres added, {total} in the tank',
  bilinmiyor: 'unknown',
  'Yakıtı sağa çek ya da litreyi yaz': 'Pull the fuel to the right, or type the litres',
  'Pompada yazan litreyi gir.': 'Enter the litres shown at the pump.',
  'Depo dolu, litre girilmedi': 'Tank full, litres not entered',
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
  'Menzili görmek için göstergendeki seviyeyi gir ya da depoyu doldurduğunda yakıt ekle.':
    'To see the range, enter the level on your gauge, or add fuel when you fill the tank.',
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
  'Yolculuk seçtiğin araca taşınır. İki aracın yakıt tahmini yeniden hesaplanır.':
    'The trip moves to the car you choose. The fuel estimates of both cars are recalculated.',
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
  'Eşleştirmek için aracın sayfasını aç. Tanınmayan sürüşler ana ekrandaki araca yazılır ve sana hangi araçla gittiğin sorulur.':
    'To pair it, open the car’s page. Trips that aren’t recognised go to the car on the main screen, and you are asked which car you drove.',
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
  'Araba bağlandı, Kestirmeler kaydı başlattı': 'Car connected, Shortcuts started the recording',
  'Araba durdu, bağlantı sürdüğü için yolculuk bitmedi':
    'Car stopped, trip goes on as it is still connected',
  'Yoldaki duraklar': 'Stops on the way',
  'Durak': 'Stop',
  'Yolculuk {car} aracına taşındı': 'Trip moved to {car}',
  'Yolculuk taşınamadı': 'Trip not moved',
  'Araç seç': 'Choose a car',
  'Hangi araçla gittin?': 'Which car did you drive?',
  Belirsiz: 'Unknown',
  'Aracı seç': 'Choose the car',
  'Araç tanınmadı. {km} km “Belirsiz” olarak kaydedildi.':
    'The car wasn’t recognised. {km} km were saved as “Unknown”.',
  'Araç tanınmadı, yolculuk “Belirsiz” olarak kaydedildi':
    'Car not recognised, the trip was saved as “Unknown”',
  'Araç tanınmadı. Hangi araçla gittiğini araba simgesinden seç. O zamana kadar yakıt hesabına katılmaz.':
    'The car wasn’t recognised. Choose which one it was with the car icon. Until then it stays out of the fuel estimate.',
  'Yolculuk seçtiğin araca yazılır ve yakıt tahmini yeniden hesaplanır.':
    'The trip goes to the car you choose, and the fuel estimate is worked out again.',
  'Benim aracım değildi, sil': 'Not my car, delete it',
  'Yalnız eşleşen araçlarım': 'Only my paired cars',
  'Başka araçtaki yolculuklar kaydedilmez': 'Trips in any other car aren’t saved',
  'Her araçtaki yolculuk kaydedilir': 'Trips in any car are saved',
  'Eşleştirilmedi, yolculukları kaydedilmez: {cars}': 'Not paired, trips aren’t saved: {cars}',
  'Kaydedilmedi: eşleştirdiğin bir araç bağlı değildi': 'Not saved: no car you paired was connected',
  'Araç ekle': 'Add car',
  'Kaldırılan araçlar': 'Removed cars',
  'Geri getir': 'Bring back',
  'Bildirim izni açık': 'Notifications are allowed',
  'Bildirim izni kapalı': 'Notifications are not allowed',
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

  // A car that two people drive
  'Başkasıyla kullan': 'Drive it with someone',
  'Arabayı paylaş': 'Share this car',
  'Paylaşılan arabayı ekle': 'Add a shared car',
  'Bu arabayı kullanan kişi dosyayı kendi telefonunda ekler ve aynı kayıtlardan devam eder. Kayıtlar kendiliğinden eşitlenmez, güncellemek için yeniden paylaşın.':
    'The other driver adds the file on their own phone and goes on from the same records. Records don’t sync by themselves, so share again to update them.',
  'Arabanın onun telefonunda da tanınması için önce Bluetooth’unu eşleştir.':
    'Pair the car’s Bluetooth first, so that their phone can recognise it too.',
  '{car} paylaşılsın mı?': 'Share {car}?',
  'Dosyayı alan kişi bu arabanın yakıtını, km’sini ve yolculuklarının saatini ve mesafesini görür. Rotalar ve kayıtlı yerler eklenmez. Dosyayı yalnızca arabayı kullanan kişiye gönder.':
    'Whoever gets the file sees this car’s fuel, its km, and the time and distance of its trips. Routes and saved places are not included. Only send it to someone who drives the car.',
  'Dosyada {trips} yolculuk ve {fillUps} yakıt kaydı var.':
    'Trips in the file: {trips}. Fill-ups: {fillUps}.',
  '{car} güncellensin mi?': 'Update {car}?',
  Güncelle: 'Update',
  Ekle: 'Add',
  'Bu, garajındaki {car} mı?': 'Is this the {car} in your garage?',
  'Aynı Bluetooth’a bağlanıyor. Aynı arabaysa kayıtlar birleşir.':
    'It connects to the same Bluetooth. If it is the same car, the records are combined.',
  'Aynı araba, birleştir': 'Same car, combine',
  'Ayrı araç olarak ekle': 'Add as another car',
  '{car} eklensin mi?': 'Add {car}?',
  '{n} yeni kayıt eklendi': ['{n} new record added', '{n} new records added'],
  '{car} kiminle paylaşılsın?': 'Who do you share {car} with?',
  'Adını yaz, yalnızca sende görünür. O kişi bu arabanın yakıtını, km’sini ve yolculuklarının saatini ve mesafesini görür, rotaları ve kayıtlı yerleri görmez. Davet bir kişilik ve 7 gün geçerlidir.':
    'Type their name, only you see it. They will see this car’s fuel, its km, and the time and distance of its trips, but no routes or saved places. The invitation is for one person and lasts 7 days.',
  'Davet et': 'Invite',
  İsimsiz: 'No name',
  'Yakıt, km ve yolculuklar bu arabayı kullananlarla kendiliğinden eşitlenir. Rotaların sende kalır.':
    'Fuel, km and trips sync by themselves with everyone who drives this car. Your routes stay with you.',
  'Paylaşım bitti. Kayıtlar sende duruyor ama artık eşitlenmiyor.':
    'Sharing has ended. You keep the records, but they no longer sync.',
  'Aynı arabayı kullanan kişi arabanın Bluetooth’unu kendi telefonunda eşleştirince burada senden izin ister. İki telefonda araba kodu farklıysa arabayı dosyayla paylaş.':
    'When someone else pairs this car’s Bluetooth on their own phone, they ask you here to let them in. If the car code differs between the two phones, share the car as a file.',
  'Araba kodu': 'Car code',
  'İzin bekleniyor': 'Waiting for a yes',
  'İzin isteği geri alınsın mı?': 'Take your request back?',
  'Arabayı kullanan kişi isteğini artık görmez.': 'The other driver will no longer see it.',
  'Geri al': 'Take back',
  'Arabayı kullanan kişiden izin iste': 'Ask the other driver to let you in',
  'Bu arabayı kullanan biri daha var': 'Someone else drives this car too',
  'Kayıtlarınız birleşsin diye ondan izin iste. Adını yaz, o kişi görecek. İzin verirse yakıt, km ve yolculuklar iki telefonda eşitlenir.':
    'Ask them to bring your records together. Type your name, which they will see. If they say yes, fuel, km and trips sync on both phones.',
  'İzin iste': 'Ask',
  '{car} için izin verildi': 'You can use {car}',
  'Bu telefondaki {car} ile kayıtları birleşsin mi? O kişi de senin yakıtını, km’ni ve yolculuklarının saatini ve mesafesini görür, rotalarını ve kayıtlı yerlerini görmez.':
    'Bring its records together with {car} on this phone? The other driver will also see your fuel, km and the times and distances of your trips, but not your routes or saved places.',
  Birleştir: 'Bring together',
  '{name} de {car} kullanıyor. İzin ver?': '{name} drives {car} too. Let them in?',
  'Bu arabanın yakıtını, km’sini ve yolculuklarının saatini ve mesafesini görür, rotaları ve kayıtlı yerleri görmez. Onun telefonunda {code} yazmalı. Tanımıyorsan izin verme.':
    'They will see this car’s fuel, km and the times and distances of its trips, but not routes or saved places. Their phone should show {code}. Say no if you don’t know them.',
  'İzin verme': 'Say no',
  'Bu istek artık geçerli değil. Yeniden isterse sorarız.':
    'This request no longer stands. If they ask again, you will be asked.',
  'Kayıtlar artık eşitleniyor': 'Records now sync',
  'Arabayı kullanan kişi izin vermedi': 'The other driver said no',
  Çıkar: 'Remove',
  'Davet bekliyor': 'Invited',
  '{name} çıkarılsın mı?': 'Remove {name}?',
  '{name} için davet iptal edilsin mi?': 'Cancel the invitation for {name}?',
  'Bundan sonraki kayıtları göremez. Şimdiye kadar aldıkları telefonunda kalır.':
    'They won’t see later records. What they already have stays on their phone.',
  'Gönderdiğin dosyayla artık eşitleme açılamaz. Dosyadaki kayıtlar okunabilir.':
    'The file you sent can no longer start syncing. The records in it can still be read.',
  'Daveti iptal et': 'Cancel invitation',
  'Paylaşımı bitir': 'Stop sharing',
  'Eşitlemeden ayrıl': 'Leave syncing',
  'Paylaşım bitsin mi?': 'Stop sharing?',
  'Eşitlemeden ayrılsın mı?': 'Leave syncing?',
  'Araba ve şimdiye kadarki kayıtlar bu telefonda kalır, yenileri eşitlenmez.':
    'The car and its records so far stay on this phone. New ones no longer sync.',
  Bitir: 'Stop',
  Ayrıl: 'Leave',
  'Paylaşım değiştirilemedi': 'Sharing not changed',
  'İnternetini kontrol edip tekrar dene.': 'Check your connection and try again.',
  'Davet artık geçerli değil': 'The invitation is no longer valid',
  'Araba eklendi ama eşitlenmiyor. Sahibinden yeni bir davet iste.':
    'The car was added but doesn’t sync. Ask its owner for a new invitation.',
  'Araç güncel': 'The car is up to date',
  'Dosya okunamadı': 'File not read',
  'Dosya daha yeni bir sürümden. Uygulamayı güncelle.':
    'The file is from a newer version. Update the app.',
  'FueLLog’da “Arabayı paylaş” ile gönderilen dosyayı seç.':
    'Choose a file that was sent with “Share this car” in FueLLog.',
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
  'Geliştirici: tüm markalar': 'Developer tools for all makes',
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
  'Gizlilik politikası': 'Privacy policy',
  'Sayfa açılamadı': 'The page could not be opened',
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
  '{place} yakını': 'Near {place}',
  Ayrıntılar: 'Details',
  'Yolculuğu haritada açar': 'Opens the trip on the map',
  süre: 'time',
  litre: 'litres',
  'Yolculukların telefonunda kayıtlıdır. Haritayı Apple gönderir.':
    'Your trips are stored on your phone. The map comes from Apple.',
  'Yolculukların telefonunda kayıtlıdır. Küçük haritaları Apple, büyüğünü Google gönderir.':
    'Your trips are stored on your phone. The small maps come from Apple, the large one from Google.',
  'Yolculukların telefonunda kayıtlıdır. Haritayı Google gönderir.':
    'Your trips are stored on your phone. The map comes from Google.',
  'Gidilen yolun haritası': 'Map of the route',
  'Haritayı büyütür': 'Makes the map larger',
  'Haritayı kapat': 'Close the map',
  'Uydu görünümü': 'Satellite view',
  'Yolculuk kartları': 'Trip cards',
  Renkli: 'Colourful',
  Uydu: 'Satellite',
  '1 yolculuk': '1 trip',
  '{n} yolculuk': '{n} trips',
  'Yolu ortala': 'Centre the route',
  'Bütün gün': 'Whole day',
  'Google Maps’te aç': 'Open in Google Maps',
  'Bu yolu Google Maps’e gönderir': 'Sends this route to Google Maps',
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
  Başlangıç: 'Start',
  Varış: 'Arrival',
  Mesafe: 'Distance',
  Süre: 'Duration',
  'Ortalama hız': 'Average speed',
  'Tahmini yakıt': 'Estimated fuel',
  'Bu yolculuk yakıt hesabına dahil edilmiyor.': 'This trip is not in the fuel estimate.',
  'Harita açılamadı': 'The map could not be opened',
  'Başka aracıma taşı': 'Move to another of my cars',
  'Yolculuk sürüyor. Başka araçtaysan bittiğinde buradan işaretleyebilirsin.':
    'The trip is in progress. If you are in another car, you can mark that here once it has ended.',
  'Bu benim aracım': 'This is my car',
  'Bu benim aracım değil': 'This is not my car',
  'Şehir dışı': 'Highway',
  'Şehir içi': 'City',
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
  'Konumun alınamadı. Hava, son yolculuğunun bittiği yere göre ({when}).':
    'Your location could not be read. The weather is for where your last trip ended ({when}).',
  'Konumun şu an alınamadı, bu yüzden hava gösterilmiyor.':
    'Your location can’t be read right now, so no weather is shown.',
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
  'Araçtan alındı: {day}': 'Read from the car on {day}',
  'Aracın bildirdiği hedef basınca göre.': 'Based on the target pressure reported by the car.',
  'Lastikler soğukken ölç. bar, psi veya kPa yazabilirsin.':
    'Measure while the tyres are cold. You can type bar, psi or kPa.',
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
  'Hava durumu için yaklaşık konumun gönderilsin mi?':
    'Send your approximate location for the weather?',
  'Bu sayfayı her açtığında ve ölçüm kaydettiğinde, bulunduğun yer 10 km kadar yuvarlanarak Open-Meteo’ya gönderilir. Lastik önerisi havaya göre düzeltilir. Bunu bu sayfadan değiştirebilirsin.':
    'Each time you open this page or save a measurement, where you are, rounded to about 10 km, is sent to Open-Meteo. Tyre advice is then adjusted to the weather. You can change this on this page.',
  Gönder: 'Send',
  'Hava durumu kapalı.': 'Weather is off.',
  'Hava durumunu aç': 'Turn weather on',
  'Hava durumunu kapat': 'Turn weather off',
  'Açarsan bulunduğun yerin yaklaşık konumu (10 km kadar) Open-Meteo’ya gönderilir.':
    'If you turn it on, your approximate location (to about 10 km) is sent to Open-Meteo.',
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
  'çıkış {time}': 'left {time}',
  'Son sürüş {km} km': 'Last trip {km} km',
  // The driver's own places
  'Ev': 'Home',
  'İş': 'Work',
  'Okul': 'School',
  'Başka': 'Other',
  'Benzinlik': 'Petrol station',
  'Burada durduğunda yakıt alıp almadığın sorulur.':
    'When you stop here, the app asks whether you bought fuel.',
  'Ev mi?': 'Home?',
  'İş mi?': 'Work?',
  'Okul mu?': 'School?',
  'Neresi?': 'What is it?',
  'Burası evin mi?': 'Is this your home?',
  'Burası iş yerin mi?': 'Is this your work?',
  'Burası okulun mu?': 'Is this your school?',
  'Burası neresi?': 'What is this place?',
  'Yer ekle': 'Add a place',
  '{n} kez': ['{n} visit', '{n} visits'],
  'Buraya {n} kez park ettin.': ['You parked here {n} time.', 'You parked here {n} times.'],
  'Yerin adı': 'Name of the place',
  'Örneğin spor salonu': 'Such as the gym',
  'Bir ad yaz.': 'Type a name.',
  'Yerlerin yalnızca telefonunda durur.': 'Your places stay on your phone.',
  'Uygulama kendi buldu. Yanlışsa değiştir veya sil.':
    'The app found it by itself. Change or delete it if it is wrong.',
  'Bir daha sorma': 'Don’t ask again',
  'Yeri sil': 'Delete place',
  'Yerlerim': 'My places',
  'Kayıtlı yerin yok. Evini veya işini ekleyebilirsin.':
    'You have no saved places. You can add your home or work.',
  'Adres veya yer ara': 'Search for an address or place',
  'Aramayı temizle': 'Clear the search',
  'Aradığın metin Apple’a gönderilir.': 'What you search for is sent to Apple.',
  'Arama yapılamadı. İnternetini kontrol edip tekrar dene.':
    'The search failed. Check your connection and try again.',
  'Bulunamadı. Yakın bir yeri ara, sonra iğneyi haritada yerine getir.':
    'Nothing found. Search for something nearby, then bring the pin to the place on the map.',
  'Haritayı kaydır, iğne yerin üstüne gelsin.': 'Move the map until the pin is on the place.',
  'Yeri seçmek için yakınlaştır.': 'Zoom in to choose the place.',
  'Buradayım': 'I’m here',
  'Son durduğun yerler': 'Where you stopped last',
  'Kayıtlı evinin yerine burası geçer.': 'This replaces the home you saved.',
  'Konumun alınamadı': 'Your location wasn’t found',
  'Konum izni kapalı. Yeri haritada da seçebilirsin.':
    'Location access is off. You can also choose the place on the map.',
  'Yeri haritada seçebilir veya tekrar deneyebilirsin.':
    'You can choose the place on the map or try again.',
  'Konumun kesin değil': 'Your location is only approximate',
  'Haritayı kaydırıp iğneyi yerine getir.': 'Move the map to bring the pin to the place.',
  'Kalp': 'Heart',
  'Market': 'Groceries',
  'Spor': 'Sports',
  'Yemek': 'Food',
  'Sağlık': 'Health',
  'Deniz': 'Sea',
  'Yıldız': 'Star',
  'İğne': 'Pin',
  'Yer kaydedildi': 'Place saved',
  'Yer silindi': 'Place deleted',
  'Yer silinemedi': 'Place not deleted',
  // Popups
  'Yakıt kaydedildi': 'Fuel saved',
  'Kilometre kaydedildi': 'Odometer saved',
  'Yakıt seviyesi kaydedildi': 'Fuel level saved',
  'Form kapandı. Yeniden açıp kaydet.': 'The form was closed. Open it again and save.',
  'Yazdıkların formda duruyor.': 'What you typed is still in the form.',
  'Araç bilgileri kaydedildi': 'Car details saved',
  'Araç eklendi': 'Car added',
  'Yakıt seviyesi kaydedilemedi': 'Fuel level not saved',
  'Araç bilgileri kaydedildi.': 'The car details were saved.',
  'Araç adı kaydedildi': 'Car name saved',
  'Lastik basıncı kaydedildi': 'Tyre pressure saved',
  'Lastik sensörleri kaydedildi': 'Tyre sensors saved',
  'Hesap bağlandı': 'Account linked',
  'Araçtan okunan değer kaydedilmedi.': 'The value read from the car was not saved.',
  'Seçtiğin sensörler duruyor.': 'The sensors you chose are kept.',
  'Kayıt silindi': 'Entry deleted',
  'Araç kaldırıldı': 'Car removed',
  'Araç kaldırılamadı': 'Car not removed',
  'Takip durdurulamadı': 'Couldn’t stop tracking',
  'Ayarlardan kontrol et.': 'Check in Settings.',
  'Tüm veriler silindi': 'All data deleted',
  'Tarih kaydedildi': 'Date saved',
  'Tarih silindi': 'Date deleted',
  'Tarih silinemedi': 'Date not deleted',
  'Takip değiştirilemedi': 'Couldn’t switch tracking',
  'Konum izinlerini kontrol edip tekrar dene.': 'Check the location permissions and try again.',
  'Cevabın kaydedilmedi.': 'Your answer was not saved.',

  // The driver map
  'Harita': 'Map',
  'Haritada göster': 'Show on the map',
  'Bulunduğum yere git': 'Go to where I am',
  'Üç boyutlu': '3D',
  'Yön oku': 'Arrow',
  'Kendi fotoğrafı': 'Its photo',
  'Tamirci ve lastikçi': 'Garages and tyre shops',
  'Otopark': 'Car parks',
  'Kayıtlı yer': 'Saved place',
  'Arabam': 'My car',
  'Son park ettiğin yer': 'Where you parked last',
  'kuş uçuşu {distance}': '{distance} in a straight line',
  'Yakıtın buraya yeter.': 'You have enough fuel to get here.',
  'Yakıtın buraya ucu ucuna yeter.': 'You have only just enough fuel to get here.',
  'Yakıtın buraya yetmeyebilir.': 'You may not have enough fuel to get here.',
  'Yol tarifi': 'Directions',
  'Google Maps’i açar': 'Opens Google Maps',
  'Tamirciler ve otoparklar haritayı yakınlaştırınca görünür.':
    'Garages and car parks appear when you zoom in.',
  'Bu liste şimdilik yalnız Kıbrıs’ı kapsıyor.': 'This list only covers Cyprus for now.',
  'Konumun bilinmiyor. Haritanın ortasına yakın benzinlikler:':
    'Your location isn’t known. Petrol stations near the middle of the map:',
  'Konum izninin açık olduğuna bak.': 'Check that location access is on.',
  'Benzinlik, tamirci veya yer ara': 'Search stations, garages or places',
  'Adreslerde ve diğer yerlerde ara': 'Search addresses and other places',
  'Bulunamadı.': 'Nothing found.',

  // Police checks that drivers mark
  'Çevirme': 'Police checkpoint',
  'Hız kontrolü': 'Speed check',
  '{distance} ileride çevirme': 'Police checkpoint in {distance}',
  '{distance} ileride hız kontrolü': 'Speed check in {distance}',
  '{n} sürücü gördü': ['{n} driver has seen it', '{n} drivers have seen it'],
  'İşaret gönderilemedi': 'The mark was not sent',
  'İşaretler şimdilik yalnız Kıbrıs’ta': 'Marks only work in Cyprus for now',
  'az önce': 'just now',
  '{n} dk önce': ['{n} min ago', '{n} min ago'],
  'Çevirme ve hız kontrolü': 'Police and speed checks',
  'Çevirme ve hız kontrolleri': 'Police and speed checks',
  'Sürücüler gördüklerini işaretler, yaklaşınca haber alırsın. İşaretlediğin yer ve saat herkese görünür, senin işaretlediğin görünmez. Liste Google Firebase’den alınır, konumun bunun için gönderilmez.':
    'Drivers mark what they see, and you are told when you come near. Everyone sees the place and time you mark, but not that it was you. The list comes from Google Firebase, and your location isn’t sent for it.',
  'Aç': 'Turn on',
  'Ne gördün?': 'What did you see?',
  'Seçmezsen birazdan çevirme olarak gönderilir.':
    'If you don’t choose, it is sent as a checkpoint in a moment.',
  'Hâlâ orada mı?': 'Is it still there?',
  'Hâlâ orada': 'Still there',
  'Artık yok': 'Gone',
  'Yok': 'Gone',
  'Polis gördüm': 'I saw police',
  'Bulunduğun yeri işaretler': 'Marks the place where you are',
  'Sürüş görünümünü kapat': 'Close the driving view',
  'en yakın benzinlik': 'nearest station',
  'Dakikada bir işaret koyabilirsin': 'You can mark one place a minute',

  // The tracking log
  'İlk {km} km tahmini. iPhone uygulamayı yola çıktıktan sonra uyandırdı.':
    'The first {km} km is an estimate. iPhone woke the app after you had set off.',
  'Uygulama açıldı': 'The app was opened',
  'iPhone uygulamayı arka planda uyandırdı': 'iPhone woke the app in the background',
  'Takip hazırlanamadı': 'Tracking could not be set up',
  'Takip başladı': 'Tracking started',
  'Takip durdu': 'Tracking stopped',
  'Hareket algılandı, kayıt başladı': 'Motion detected, recording started',
  'Hareket konumdan anlaşıldı, kayıt başladı': 'Motion seen from the position, recording started',
  'Durma algılandı, kaydedilmiş konum yok': 'Stop detected, no positions recorded',
  'iPhone konum veremedi': 'iPhone could not give a position',
  'Kaydedilmedi: konumlar yeterince kesin değildi': 'Not saved: the positions were too inaccurate',
  'Kaydedilmedi: araç hızına ulaşılmadı': 'Not saved: never at driving speed',
  'Kaydedilmedi: yol 500 metreden kısaydı': 'Not saved: shorter than 500 metres',
  'İzinler tamam': 'Permissions are fine',
  'Konum izni henüz verilmedi': 'Location access not given yet',
  'Konum Servisleri kapalı': 'Location Services are off',
  'Konum izni kapalı': 'Location access is off',
  'Konum izni “Her Zaman” değil': 'Location access is not “Always”',
  '“Kesin Konum” kapalı': '“Precise Location” is off',
  '“Hareket ve Fitness” kapalı': '“Motion & Fitness” is off',
  'Yolculuk kaydedildi: {km} km': 'Trip saved: {km} km',
  'Takip günlüğü': 'Tracking log',
  'Bir yolculuk eksikse bu sayfanın ekran görüntüsü nedenini gösterir. Konum içermez.':
    'If a trip is missing, a screenshot of this page shows why. It contains no locations.',
  'Henüz kayıt yok': 'Nothing recorded yet',
  '{n} konum': ['{n} position', '{n} positions'],
} as const satisfies Record<string, string | readonly [one: string, other: string]>;
