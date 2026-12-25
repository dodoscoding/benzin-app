import CoreBluetooth
import ExpoModulesCore

public class ObdBluetoothModule: Module {
  // Created on first use, because creating it asks for the Bluetooth permission.
  private lazy var link = AdapterLink()

  public func definition() -> ModuleDefinition {
    Name("ObdBluetooth")

    AsyncFunction("scan") { (promise: Promise) in
      self.link.scan(promise)
    }.runOnQueue(.main)

    AsyncFunction("connect") { (id: String, promise: Promise) in
      self.link.connect(id, promise)
    }.runOnQueue(.main)

    AsyncFunction("send") { (command: String, promise: Promise) in
      self.link.send(command, promise)
    }.runOnQueue(.main)

    AsyncFunction("disconnect") {
      self.link.disconnect()
    }.runOnQueue(.main)
  }
}

/// The serial services that common adapters use, most likely first.
private let serialServices = ["FFF0", "FFE0", "18F0", "49535343-FE7D-4AE5-8FA9-9FAFD205E455"]
  .map { CBUUID(string: $0) }

/// One connection to one adapter. Everything runs on the main queue.
private class AdapterLink: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
  private var central: CBCentralManager!
  private var found: [UUID: CBPeripheral] = [:]
  private var peripheral: CBPeripheral?
  private var writer: CBCharacteristic?
  private var reader: CBCharacteristic?
  private var servicesLeft = 0
  private var answer = ""

  /// At most one call waits at a time.
  private var waiting: Promise?
  private var timeout: DispatchWorkItem?
  private var whenReady: (() -> Void)?

  override init() {
    super.init()
    central = CBCentralManager(delegate: self, queue: .main)
  }

  private func begin(_ promise: Promise, seconds: Double) -> Bool {
    if waiting != nil {
      promise.reject("OBD_BUSY", "Adaptör meşgul")
      return false
    }
    waiting = promise
    after(seconds) { self.fail("OBD_TIMEOUT", "Adaptör yanıt vermedi") }
    return true
  }

  private func after(_ seconds: Double, _ work: @escaping () -> Void) {
    timeout?.cancel()
    let item = DispatchWorkItem(block: work)
    timeout = item
    DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: item)
  }

  private func finish(_ value: Any? = nil) {
    timeout?.cancel()
    let promise = waiting
    waiting = nil
    whenReady = nil
    promise?.resolve(value)
  }

  private func fail(_ code: String, _ message: String) {
    timeout?.cancel()
    let promise = waiting
    waiting = nil
    whenReady = nil
    central.stopScan()
    promise?.reject(code, message)
  }

  private func ready(_ work: @escaping () -> Void) {
    switch central.state {
    case .poweredOn: work()
    case .unknown, .resetting: whenReady = work
    default: fail("OBD_BLUETOOTH", "Bluetooth kapalı veya izin verilmemiş")
    }
  }

  func scan(_ promise: Promise) {
    disconnect()
    // Long enough to answer the permission question the first time.
    guard begin(promise, seconds: 30) else { return }
    found = [:]
    ready {
      self.central.scanForPeripherals(withServices: nil)
      self.after(5) {
        self.central.stopScan()
        self.finish(
          self.found.values
            .map { ["id": $0.identifier.uuidString, "name": $0.name ?? ""] }
            .sorted { $0["name"]! < $1["name"]! })
      }
    }
  }

  func connect(_ id: String, _ promise: Promise) {
    disconnect()
    guard begin(promise, seconds: 15) else { return }
    ready {
      guard let uuid = UUID(uuidString: id),
        let target = self.found[uuid]
          ?? self.central.retrievePeripherals(withIdentifiers: [uuid]).first
      else { return self.fail("OBD_NOT_FOUND", "Adaptör bulunamadı") }
      self.peripheral = target
      target.delegate = self
      self.central.connect(target)
    }
  }

  func send(_ command: String, _ promise: Promise) {
    guard let peripheral, peripheral.state == .connected, let writer else {
      return promise.reject("OBD_NOT_CONNECTED", "Adaptör bağlı değil")
    }
    guard begin(promise, seconds: 10) else { return }
    answer = ""
    peripheral.writeValue(
      Data((command + "\r").utf8), for: writer,
      type: writer.properties.contains(.write) ? .withResponse : .withoutResponse)
  }

  func disconnect() {
    fail("OBD_CLOSED", "Bağlantı kapatıldı")
    if let peripheral { central.cancelPeripheralConnection(peripheral) }
    peripheral = nil
    writer = nil
    reader = nil
  }

  func centralManagerDidUpdateState(_ central: CBCentralManager) {
    if central.state == .poweredOn {
      let work = whenReady
      whenReady = nil
      work?()
    } else if central.state != .unknown && central.state != .resetting {
      fail("OBD_BLUETOOTH", "Bluetooth kapalı veya izin verilmemiş")
    }
  }

  func centralManager(
    _ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
    advertisementData: [String: Any], rssi RSSI: NSNumber
  ) {
    if peripheral.name?.isEmpty == false { found[peripheral.identifier] = peripheral }
  }

  func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
    peripheral.discoverServices(nil)
  }

  func centralManager(
    _ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?
  ) {
    if peripheral === self.peripheral { fail("OBD_CONNECT", "Adaptöre bağlanılamadı") }
  }

  func centralManager(
    _ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?
  ) {
    if peripheral === self.peripheral { fail("OBD_CLOSED", "Adaptör bağlantısı koptu") }
  }

  func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
    let services = peripheral.services ?? []
    if services.isEmpty { return fail("OBD_UNSUPPORTED", "Bu cihaz bir OBD adaptörü değil") }
    servicesLeft = services.count
    services.forEach { peripheral.discoverCharacteristics(nil, for: $0) }
  }

  func peripheral(
    _ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?
  ) {
    servicesLeft -= 1
    guard servicesLeft == 0 else { return }
    let rank = { (s: CBService) in serialServices.firstIndex(of: s.uuid) ?? serialServices.count }
    for service in (peripheral.services ?? []).sorted(by: { rank($0) < rank($1) }) {
      let all = service.characteristics ?? []
      if let out = all.first(where: {
        !$0.properties.isDisjoint(with: [.write, .writeWithoutResponse])
      }),
        let in_ = all.first(where: { !$0.properties.isDisjoint(with: [.notify, .indicate]) })
      {
        writer = out
        reader = in_
        return peripheral.setNotifyValue(true, for: in_)
      }
    }
    fail("OBD_UNSUPPORTED", "Bu cihaz bir OBD adaptörü değil")
  }

  func peripheral(
    _ peripheral: CBPeripheral, didUpdateNotificationStateFor characteristic: CBCharacteristic,
    error: Error?
  ) {
    if error != nil { return fail("OBD_CONNECT", "Adaptöre bağlanılamadı") }
    finish()
  }

  func peripheral(
    _ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: Error?
  ) {
    guard characteristic === reader, let data = characteristic.value else { return }
    answer += String(decoding: data, as: UTF8.self)
    if answer.contains(">") { finish(answer.replacingOccurrences(of: ">", with: "")) }
  }
}
