# Benzin Test – yerel yakıt denemesi

Telefon için kullanılan FueLLog çalışma ağacı `codex/benzin-pr81-live` dalında. Bu klasördeki preview.patch yalnızca yerel deneme değişikliklerini taşır. Mevcut çalışma ağacına zaten uygulandı. Eski feat/dodo-screens sürümü farklıdır.

1. Ana çalışma alanında `node server/fuel.mjs` ile yerel sunucuyu açın. Veriler bellekte tutulur.
2. FueLLog çalışma ağacının garage-assets dizininde bmw-3-series-sedan-2023.png, mercedes-benz-c-class-2024.png ve mazda-3-2025.png bulunmalı. Bu ağaçta app dizininde `EXPO_PUBLIC_GARAGE_LOCAL=1 ../node_modules/.bin/expo start --localhost --port 8081` çalıştırın.
3. Metro kullanan Debug derlemesi yüklü iPhone simülatöründe aşağıdaki komutu çalıştırın.

```sh
xcrun simctl launch --terminate-running-process booted com.dodoscoding.benzin.garage55 -FueLLogTest local
```

Sunucudaki üç aracı başlangıç durumuna getirmek için bu klasörde `python3 check.py reset` çalıştırın. Her birine 50 km sürüş uygulamak için `python3 check.py reset 50` kullanın. Uygulama verileri açılışta bir kez okur. Değişiklikten sonra aynı başlatma komutunu tekrarlayın.

Araç değiştirmek için sağ üstteki oka veya araç adına dokunun. Araç adına uzun basmak önizlemeyi kapatır. Parametresiz başlatma normal akışı açar. Test verileri uygulamanın kayıtlı araçlarına yazılmaz. Yakıt simülasyonu yolculuk kaydı oluşturmaz. Görseller garaj kataloğundan örneklerdir. Üretici servislerine bağlanılmaz.

## Keychain erişimiyle yeniden derleme

Metro ve yerel sunucu çalışırken bu dizinde `./build-simulator.sh /private/tmp/benzin-pr81-live SIMULATOR_UDID` çalıştırın. Açık cihazın UDID değerini `xcrun simctl list devices booted` ile bulabilirsiniz. Xcode’un simülatör için imzalama adımını açık bırakın. `CODE_SIGNING_ALLOWED=NO` kullanıldığında simülatör Keychain erişim gruplarını alamıyor.
