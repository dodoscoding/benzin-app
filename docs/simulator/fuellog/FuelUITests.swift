import XCTest
final class FuelUITests: XCTestCase {
 @MainActor func testCars() throws {
  continueAfterFailure = false
  let app = XCUIApplication(bundleIdentifier:"com.dodoscoding.benzin.garage55")
  app.activate()
  let next = app.buttons["Sonraki araç"].firstMatch
  XCTAssertTrue(next.waitForExistence(timeout: 30))
  XCTAssertFalse(app.otherElements.matching(NSPredicate(format:"label CONTAINS %@", "expo-notifications")).firstMatch.exists)
  for text in ["Open debugger"] {
   let notice = app.otherElements.matching(NSPredicate(format:"label CONTAINS %@",text)).firstMatch
   if notice.exists { notice.coordinate(withNormalizedOffset:CGVector(dx:0.97,dy:0.5)).tap() }
  }
  for (model,litres) in [("BMW 320i","34,8"),("Mercedes C200","27,6"),("Mazda 3","33,5")] {
   let title = app.descendants(matching:.any).matching(NSPredicate(format:"label BEGINSWITH %@",model)).firstMatch
   XCTAssertTrue(title.waitForExistence(timeout: 8))
   XCTAssertTrue(app.staticTexts[litres+" L kaldı"].firstMatch.waitForExistence(timeout: 6))
   let image = ["BMW 320i":"BMW 3 Series Sedan","Mercedes C200":"Mercedes-Benz C-Class","Mazda 3":"Mazda 3"][model]!
   XCTAssertTrue(app.images[image].firstMatch.waitForExistence(timeout: 15))
   sleep(2)
   let f = XCTAttachment(screenshot:app.screenshot())
   f.name = String(model.split(separator:" ")[0])
   f.lifetime = .keepAlways
   add(f)
   next.tap()
  }
 }
}
