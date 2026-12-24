import Foundation
import ActivityKit

struct DriveAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    let vehicle: String
    let fields: [String:String]
    let revision: Date
  }
}

import Security
import WidgetKit
import UIKit

enum FuelSnapshot {
  static func query(_ account: String) -> [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "BenzinFuelWidget",
      kSecAttrAccount as String: account,
      kSecAttrAccessGroup as String: Bundle.main.object(forInfoDictionaryKey: "FuelKeyGroup") as? String ?? ""
    ]
  }
  static func read(_ account: String) -> Data? {
    var result: CFTypeRef?
    var q = query(account)
    q[kSecReturnData as String] = true
    guard SecItemCopyMatching(q as CFDictionary, &result) == errSecSuccess else { return nil }
    return result as? Data
  }
}
#if !WIDGET_EXTENSION
@objc(FuelSnapshotWriter)
class FuelSnapshotWriter: NSObject {
  private static let queue = DispatchQueue(label: "Benzin.widget")
  private static func write(_ data: Data, to account: String) -> Bool {
    let q = FuelSnapshot.query(account)
    let fields: [String: Any] = [kSecValueData as String: data,
      kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
    var status = SecItemUpdate(q as CFDictionary, fields as CFDictionary)
    if status == errSecItemNotFound {
      status = SecItemAdd(q.merging(fields) { _, new in new } as CFDictionary, nil)
    }
    if status != errSecSuccess { NSLog("Fuel widget store: %d", status) }
    return status == errSecSuccess
  }
  private static var vehicle = ""
  @MainActor private static var updates: Task<Void,Never>?
  @objc static func connected(_ id: String) {
    queue.async {
      vehicle = id
      refresh()
    }
  }
  private static func refresh() {
    let id = vehicle
    let fields = FuelSnapshot.read("current."+id).flatMap {
      try? JSONDecoder().decode([String:String].self,from:$0)
    }
    DispatchQueue.main.async {
      let previous = updates
      updates = Task { @MainActor in
        await previous?.value
        let activities = Activity<DriveAttributes>.activities
        guard !id.isEmpty, let fields else {
          for activity in activities { await activity.end(nil,dismissalPolicy:.immediate) }
          return
        }
        let state = DriveAttributes.ContentState(vehicle:id,fields:fields,revision:Date())
        let content = ActivityContent(state:state,staleDate:nil)
        if let active = activities.first {
          await active.update(content)
          for other in activities.dropFirst() { await other.end(nil,dismissalPolicy:.immediate) }
        } else if UIApplication.shared.applicationState == .active && ActivityAuthorizationInfo().areActivitiesEnabled {
          do { _ = try Activity.request(attributes:DriveAttributes(),content:content,pushType:nil) }
          catch { NSLog("Benzin Activity: %@",error.localizedDescription) }
        }
      }
    }
  }
  @objc static func activate(_ id:String) {
    queue.async {
      if write(Data(id.utf8),to:"active") {
        WidgetCenter.shared.reloadTimelines(ofKind:"ActiveFuelWidget")
      }
    }
  }
  @objc static func save(_ text: String) {
    queue.async {
      guard var fields = try? JSONDecoder().decode([String:String].self, from: Data(text.utf8)) else { return }
      let id = fields.removeValue(forKey:"vehicle") ?? "1"
      let art = "art." + id
      if let catalog = fields.removeValue(forKey:"catalog") {
        let data = Data(catalog.utf8)
        if FuelSnapshot.read("cars") != data { _ = write(data,to:"cars") }
      }
      let key = fields["artKey"] ?? ""
      let uri = fields.removeValue(forKey:"photo") ?? ""
      if key.isEmpty {
        SecItemDelete(FuelSnapshot.query(art) as CFDictionary)
      } else if let comma = uri.firstIndex(of: ","),
                let png = Data(base64Encoded: String(uri[uri.index(after:comma)...])),
                let image = UIImage(data: png) {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let rect = CGRect(x:0,y:0,width:450,height:300)
        let thumbnail = UIGraphicsImageRenderer(size:rect.size,format:format).pngData { _ in image.draw(in:rect) }
        _ = write(Data((key+"\n").utf8) + thumbnail, to:art)
      }
      if let data = try? JSONEncoder().encode(fields), write(data,to:"current."+id) {
        WidgetCenter.shared.reloadAllTimelines()
        if vehicle == id { refresh() }
      }
    }
  }
}
#endif
