import Foundation
import AVFAudio
import UserNotifications
import AppIntents
import ActivityKit

struct DriveAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    let vehicle: String
    let fields: [String:String]
    let revision: Date

    init(vehicle: String, fields: [String:String], revision: Date) {
      self.vehicle = vehicle
      // The card doesn't show these, and iOS allows it 4 KB in all.
      self.fields = fields.filter { !["label","later","line","scene","roads","sky"].contains($0.key) }
      self.revision = revision
    }
    /// Without news for this long the card stops counting the time of a trip, which may be over.
    var staleDate: Date? {
      (fields["tripSince"] ?? "").isEmpty ? nil : revision.addingTimeInterval(600)
    }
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
  static func write(_ data: Data, to account: String) -> Bool {
    let q = query(account)
    let fields: [String: Any] = [kSecValueData as String: data,
      kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
    var status = SecItemUpdate(q as CFDictionary, fields as CFDictionary)
    if status == errSecItemNotFound {
      status = SecItemAdd(q.merging(fields) { _, new in new } as CFDictionary, nil)
    }
    if status != errSecSuccess { NSLog("Fuel widget store: %d", status) }
    return status == errSecSuccess
  }
}
/// The texts made here follow the app's language, like those the app sends. What iOS itself shows, such
/// as the names of the widgets, follows the phone and is in languages/*.json.
enum Words {
  /// Before the app has run for the first time, the phone's language decides.
  static var turkish: Bool {
    if let language = FuelSnapshot.read("language") { return language == Data("tr".utf8) }
    return Locale.preferredLanguages.first?.hasPrefix("tr") ?? true
  }
  static var openApp: String { pick("Uygulamayı aç","Open the app") }
  static var addCar: String { pick("Araç ekle","Add a car") }
  static func pick(_ tr: String, _ en: String) -> String { turkish ? tr : en }
}
@available(iOS 17.0, *)
struct Vehicle: AppEntity, Codable {
  static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Araç")
  static var defaultQuery = Vehicles()
  let id: String
  let name: String
  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(name)", subtitle: "Araç #\(id)")
  }
  static func all() -> [Vehicle] {
    guard let data = FuelSnapshot.read("cars") else { return [] }
    return (try? JSONDecoder().decode([Vehicle].self, from:data)) ?? []
  }
  /// Not when the list can't be read, such as before the first unlock after a restart.
  static var garageIsEmpty: Bool { FuelSnapshot.read("cars") == Data("[]".utf8) }
}
@available(iOS 17.0, *)
struct Vehicles: EntityQuery {
  func entities(for identifiers: [String]) async throws -> [Vehicle] {
    Vehicle.all().filter { identifiers.contains($0.id) }
  }
  func suggestedEntities() async throws -> [Vehicle] { Vehicle.all() }

}
#if !WIDGET_EXTENSION

@available(iOS 17.0, *)
struct StartDriveCard: LiveActivityIntent {
  static var title: LocalizedStringResource = "Benzin araç kartını göster"
  static var openAppWhenRun = false
  @Parameter(title:"Araç") var car: Vehicle
  @Parameter(title:"Yalnızca USB ses veya CarPlay bağlıysa", default:false) var wiredOnly: Bool

  @MainActor func perform() async throws -> some IntentResult {
    if wiredOnly {
      for _ in 0..<6 {
        if Self.hasAudio { break }
        try await Task.sleep(for:.milliseconds(400))
      }
      guard Self.hasAudio else { return .result() }
    }
    guard let bytes = FuelSnapshot.read("current."+car.id),
          let fields = try? JSONDecoder().decode([String:String].self,from:bytes),
          Vehicle.all().contains(where:{$0.id == car.id}) else {
      throw $car.needsValueError("Garajdan kayıtlı bir araç seç.")
    }
    let state = DriveAttributes.ContentState(vehicle:car.id,fields:fields,revision:Date())
    let content = ActivityContent(state:state,staleDate:state.staleDate)
    let running = Activity<DriveAttributes>.activities
    if let active = running.first {
      await active.update(content)
      for other in running.dropFirst() { await other.end(nil,dismissalPolicy:.immediate) }
    } else {
      _ = try Activity.request(attributes:DriveAttributes(),content:content,pushType:nil)
    }
    UserDefaults.standard.set(car.id,forKey:"shortcutVehicle")
    FuelSnapshotWriter.activate(car.id)
    FuelSnapshotWriter.connected(car.id)
    return .result()
  }
  private static var hasAudio: Bool {
    AVAudioSession.sharedInstance().currentRoute.outputs.contains {
      $0.portType == .carAudio || $0.portType == .usbAudio
    }
  }
}

/// For an automation in Shortcuts, run when the car's Bluetooth or CarPlay connects: iOS wakes the
/// app for it at once, while it reports leaving the parking place only some hundred metres later.
@available(iOS 17.0, *)
struct StartRecording: AppIntent {
  static var title: LocalizedStringResource = "Sürüş kaydını başlat"
  static var openAppWhenRun = false
  @Parameter(title:"Araç") var car: Vehicle?

  @MainActor func perform() async throws -> some IntentResult {
    let key = "driveAsked"
    UserDefaults.standard.set(car?.id ?? "",forKey:key)
    NotificationCenter.default.post(name:Notification.Name("BenzinDriveAsked"),object:nil)
    // The app removes it once it records. Until then iOS must not suspend it again.
    for _ in 0..<40 {
      if UserDefaults.standard.string(forKey:key) == nil { break }
      try? await Task.sleep(for:.milliseconds(500))
    }
    UserDefaults.standard.removeObject(forKey:key)
    return .result()
  }
}

@available(iOS 17.0, *)
struct EndDriveCard: LiveActivityIntent {
  static var title: LocalizedStringResource = "Benzin araç kartını kapat"
  static var openAppWhenRun = false
  @MainActor func perform() async throws -> some IntentResult {
    UserDefaults.standard.removeObject(forKey:"shortcutVehicle")
    FuelSnapshotWriter.connected("")
    for activity in Activity<DriveAttributes>.activities {
      await activity.end(nil,dismissalPolicy:.immediate)
    }
    return .result()
  }
}

@objc(FuelSnapshotWriter)
class FuelSnapshotWriter: NSObject {
  private static let queue = DispatchQueue(label: "Benzin.widget")
  private static func write(_ data: Data, to account: String) -> Bool {
    FuelSnapshot.write(data,to:account)
  }
  @objc static func shortcutVehicle() -> String? {
    guard #available(iOS 17.0, *), let id = UserDefaults.standard.string(forKey:"shortcutVehicle"),
      Activity<DriveAttributes>.activities.contains(where: { $0.content.state.vehicle == id }),
      Vehicle.all().contains(where: { $0.id == id }) else { return nil }
    return id
  }
  private static let alertKey = "benzin.connected.car"
  @MainActor private static var alerted: String?
  @MainActor private static func clearAlert() {
    alerted = nil
    let center = UNUserNotificationCenter.current()
    center.removePendingNotificationRequests(withIdentifiers:[alertKey])
    center.removeDeliveredNotifications(withIdentifiers:[alertKey])
  }
  @MainActor private static func notify(_ id:String, _ fields:[String:String]) async {
    guard alerted != id else { return }
    let center = UNUserNotificationCenter.current()
    let settings = await center.notificationSettings()
    guard settings.authorizationStatus == .authorized, UIApplication.shared.applicationState == .background else { return }
    let note = UNMutableNotificationContent()
    note.title = (fields["name"] ?? "Benzin") + " · " + Words.pick("Bağlandı","Connected")
    note.body = [fields["range"],fields["remaining"],fields["percent"]].compactMap{$0}.filter{!$0.isEmpty}.joined(separator:" · ")
    note.threadIdentifier = alertKey
    if let key = fields["artKey"], !key.isEmpty, let data = FuelSnapshot.read("art."+id) {
      let prefix = Data((key+"\n").utf8)
      if data.starts(with:prefix) {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("benzin-"+UUID().uuidString+".png")
        do {
          try Data(data.dropFirst(prefix.count)).write(to:url)
          defer { try? FileManager.default.removeItem(at:url) }
          note.attachments = [try UNNotificationAttachment(identifier:"vehicle",url:url)]
          try await center.add(UNNotificationRequest(identifier:alertKey,content:note,trigger:nil))
          alerted = id
          return
        } catch { note.attachments = [] }
      }
    }
    do {
      try await center.add(UNNotificationRequest(identifier:alertKey,content:note,trigger:nil))
      alerted = id
    } catch { NSLog("Benzin notification: %@",error.localizedDescription) }
  }
  @objc static func routes(_ json:String) {
    queue.async { _ = write(Data(json.utf8),to:"audio.routes") }
  }
  // The address of a Bluetooth sound system without the kind of connection, as in soundSystem.ts.
  private static func soundSystem(_ uid:String) -> String {
    let address = #"^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}(?=-)"#
    guard let range = uid.range(of:address,options:.regularExpression) else { return uid }
    return uid[range].uppercased()
  }
  // A location wake can occur before iOS creates a React scene.
  @objc static func backgroundWake() {
    let outputs = AVAudioSession.sharedInstance().currentRoute.outputs.map(\.uid)
    queue.async {
      guard let data = FuelSnapshot.read("audio.routes"),
        let routes = try? JSONDecoder().decode([String:String].self,from:data),
        let id = outputs.compactMap({routes[soundSystem($0)]}).first else { return }
      activate(id)
      connected(id)
    }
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
          clearAlert()
          for activity in activities { await activity.end(nil,dismissalPolicy:.immediate) }
          return
        }
        let state = DriveAttributes.ContentState(vehicle:id,fields:fields,revision:Date())
        let content = ActivityContent(state:state,staleDate:state.staleDate)
        if let active = activities.first {
          clearAlert()
          await active.update(content)
          for other in activities.dropFirst() { await other.end(nil,dismissalPolicy:.immediate) }
        } else if UIApplication.shared.applicationState == .active && ActivityAuthorizationInfo().areActivitiesEnabled {
          clearAlert()
          do { _ = try Activity.request(attributes:DriveAttributes(),content:content,pushType:nil) }
          catch { NSLog("Benzin Activity: %@",error.localizedDescription) }
        } else {
          await notify(id,fields)
        }
      }
    }
  }
  @objc static func language(_ code:String) {
    queue.async {
      let data = Data(code.utf8)
      guard FuelSnapshot.read("language") != data, write(data,to:"language") else { return }
      WidgetCenter.shared.reloadAllTimelines()
    }
  }
  @objc static func emptyGarage() {
    queue.async {
      vehicle = ""
      let language = FuelSnapshot.read("language")
      // Everything the widgets kept, also names and pictures of cars that are gone.
      var everything = FuelSnapshot.query("")
      everything.removeValue(forKey:kSecAttrAccount as String)
      SecItemDelete(everything as CFDictionary)
      _ = write(Data("[]".utf8),to:"cars")
      if let language { _ = write(language,to:"language") }
      refresh()
      WidgetCenter.shared.reloadAllTimelines()
    }
  }
  @objc static func activate(_ id:String) {
    queue.async {
      if write(Data(id.utf8),to:"active") {
        // An "Aracım" widget without a chosen car shows the open one too.
        WidgetCenter.shared.reloadTimelines(ofKind:"ActiveFuelWidget")
        WidgetCenter.shared.reloadTimelines(ofKind:"FuelWidget")
      }
    }
  }
  @objc static func save(_ text: String) {
    queue.async {
      guard var fields = try? JSONDecoder().decode([String:String].self, from: Data(text.utf8)) else { return }
      let id = fields.removeValue(forKey:"vehicle") ?? "1"
      let art = "art." + id
      // Only the drive card shows this now: iOS redraws widgets so many times a day, see driveTest.ts.
      let quiet = fields.removeValue(forKey:"quiet") != nil
      if let catalog = fields.removeValue(forKey:"catalog") {
        let data = Data(catalog.utf8)
        if FuelSnapshot.read("cars") != data { _ = write(data,to:"cars") }
      }
      // The widgets may no longer ask for the weather, so what they got goes too.
      if (fields["sky"] ?? "").isEmpty { SecItemDelete(FuelSnapshot.query("sky") as CFDictionary) }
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
        if !quiet { WidgetCenter.shared.reloadAllTimelines() }
        if vehicle == id { refresh() }
      }
    }
  }
}
#endif
