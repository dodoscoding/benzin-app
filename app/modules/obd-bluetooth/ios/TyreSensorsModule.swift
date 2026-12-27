import CoreBluetooth
import ExpoModulesCore

/// Hears the pressure sensors that are screwed onto a tyre's valve. They only broadcast, so nothing
/// is ever connected to.
public class TyreSensorsModule: Module {
  // Created on first use, because creating it asks for the Bluetooth permission.
  private lazy var ears: SensorEars = SensorEars { [weak self] name, body in
    self?.sendEvent(name, body)
  }

  public func definition() -> ModuleDefinition {
    Name("TyreSensors")

    Events("onSensor", "onUnavailable")

    AsyncFunction("start") {
      self.ears.start()
    }.runOnQueue(.main)

    AsyncFunction("stop") {
      self.ears.stop()
    }.runOnQueue(.main)
  }
}

/// Everything runs on the main queue.
private class SensorEars: NSObject, CBCentralManagerDelegate {
  /// What the "BR" sensors broadcast as their service.
  private static let service = CBUUID(string: "27A5")

  private var central: CBCentralManager!
  private var wanted = false
  private let send: (String, [String: Any]) -> Void

  init(send: @escaping (String, [String: Any]) -> Void) {
    self.send = send
    super.init()
    central = CBCentralManager(delegate: self, queue: .main)
  }

  func start() {
    wanted = true
    listen()
  }

  func stop() {
    wanted = false
    if central.state == .poweredOn { central.stopScan() }
  }

  private func listen() {
    guard wanted else { return }
    switch central.state {
    case .poweredOn:
      // Duplicates, because every broadcast of a sensor carries its pressure of that moment.
      central.scanForPeripherals(
        withServices: [SensorEars.service],
        options: [CBCentralManagerScanOptionAllowDuplicatesKey: true])
    case .unknown, .resetting:
      break
    default:
      send("onUnavailable", [:])
    }
  }

  func centralManagerDidUpdateState(_ central: CBCentralManager) {
    listen()
  }

  func centralManager(
    _ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
    advertisementData: [String: Any], rssi RSSI: NSNumber
  ) {
    guard let data = advertisementData[CBAdvertisementDataManufacturerDataKey] as? Data else {
      return
    }
    send(
      "onSensor",
      [
        "id": peripheral.identifier.uuidString,
        "data": data.map { String(format: "%02x", $0) }.joined(),
      ])
  }
}
