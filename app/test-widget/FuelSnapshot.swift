import Foundation
import Security
import WidgetKit

enum FuelSnapshot {
  static let query: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrService as String: "BenzinFuelWidget",
    kSecAttrAccount as String: "current",
    kSecAttrAccessGroup as String: Bundle.main.object(forInfoDictionaryKey: "FuelKeyGroup") as? String ?? ""
  ]
}

#if !WIDGET_EXTENSION
@objc(FuelSnapshotWriter)
class FuelSnapshotWriter: NSObject {
  @objc static func save(_ text: String) {
    let data = Data(text.utf8)
    let fields: [String: Any] = [kSecValueData as String: data,
      kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
    var result = SecItemUpdate(FuelSnapshot.query as CFDictionary, fields as CFDictionary)
    if result == errSecItemNotFound {
      result = SecItemAdd(FuelSnapshot.query.merging(fields) { _, new in new } as CFDictionary, nil)
    }
    if result == errSecSuccess {
      WidgetCenter.shared.reloadTimelines(ofKind: "FuelWidget")
    } else {
      NSLog("Fuel snapshot write failed: %d", result)
    }
  }
}
#endif
