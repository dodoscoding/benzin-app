import XCTest
final class FuelUITests: XCTestCase {
  @MainActor func testThreeCars() throws {
    continueAfterFailure = false
    let app = XCUIApplication(bundleIdentifier:"com.altanesmer.benzin")
    app.launch()
    func tap(_ title:String) {
      let el=app.buttons[title].firstMatch
      XCTAssertTrue(el.exists || el.waitForExistence(timeout: 30),title)
      el.tap()
    }
    func check(_ label:String) {
      let value = app.staticTexts[label].firstMatch
      XCTAssertTrue(value.exists || value.waitForExistence(timeout: 4),label)
    }
    func capture(_ name:String) {
      let file = XCTAttachment(screenshot: app.screenshot())
      file.name=name
      file.lifetime = .keepAlways
      add(file)
    }
    if !app.buttons["BMW"].firstMatch.exists { tap("Yakıt simülasyonu") }
    tap("Yerel API’ye bağlan")
    check("Yerel API · Bağlı")
    for (brand,start,after,range,plus,full) in [
      ("BMW","38,35 L / 59 L","34,75 L / 59 L","482 km","44,75 L / 59 L","59,00 L / 59 L"),
      ("Mercedes","31,68 L / 66 L","27,63 L / 66 L","341 km","37,63 L / 66 L","66,00 L / 66 L"),
      ("Mazda","36,72 L / 51 L","33,52 L / 51 L","523 km","43,52 L / 51 L","51,00 L / 51 L")] {
      tap(brand)
      if !app.staticTexts[start].firstMatch.exists {
        app.swipeUp()
        tap("Bu aracı sıfırla")
        app.swipeDown()
      }
      check(start)
      tap("Motor kapalı")
      tap("Motor açık")
      tap("50 km sür")
      check(after)
      XCTAssertTrue(app.buttons["Motor açık"].exists)
      check("Yerel API · Bağlı")
      check(range)
      let costs = ["BMW":"3,60 L · 7,20 €", "Mercedes":"4,05 L · 8,10 €", "Mazda":"3,20 L · 6,40 €"]
      check("Son sürüş · 50,0 km · " + costs[brand]!)
      capture(brand)
      tap("+10 L ekle")
      check(plus)
      XCTAssertTrue(app.buttons["Motor kapalı"].exists)
      tap("Depoyu doldur")
      check(full)
      tap("10 km sür")
      let short = ["BMW":"58,28 L / 59 L", "Mercedes":"65,19 L / 66 L", "Mazda":"50,36 L / 51 L"]
      check(short[brand]!)
      app.swipeUp()
      if brand == "BMW" {
        check("Yakıt maliyeti · 8,64 €")
        tap("+")
        check("Yakıt maliyeti · 8,86 €")
        tap("−")
        check("Yakıt maliyeti · 8,64 €")
      }
      tap("Bu aracı sıfırla")
      app.swipeDown()
      check(start)
    }
    func fault(_ button:String, _ message:String) {
      app.swipeUp()
      app.swipeUp()
      tap(button)
      app.swipeDown()
      app.swipeDown()
      check(message)
    }
    fault("Oturumu eskit","Oturum yenilendi")
    fault("Hatalı veri gönder","Geçersiz veri reddedildi")
    check("36,72 L / 51 L")
    tap("Yenile")
    check("Yerel API · Bağlı")
    fault("Bağlantıyı kes","Çevrimdışı · Yerel tahmin")
    tap("10 km sür")
    check("36,08 L / 51 L")
    capture("Offline")
    tap("Yenile")
    check("36,72 L / 51 L")
    fault("Kotayı doldur","Kota doldu · 5 sn sonra yenile")
    Thread.sleep(forTimeInterval:5.1)
    tap("Yenile")
    check("Yerel API · Bağlı")
    app.swipeUp()
    app.swipeUp()
    tap("API’den ayrıl")
    app.swipeDown()
    tap("Yerel API’ye bağlan")
    check("Yerel API · Bağlı")
    tap("Mazda")
    tap("10 km sür")
    check("36,08 L / 51 L")
    app.terminate()
    app.launch()
    tap("Yakıt simülasyonu")
    tap("Yerel API’ye bağlan")
    check("Yerel API · Bağlı")
    tap("Mazda")
    check("36,08 L / 51 L")
    app.swipeUp()
    tap("Bu aracı sıfırla")
    app.swipeDown()
    check("36,72 L / 51 L")
  }
}
