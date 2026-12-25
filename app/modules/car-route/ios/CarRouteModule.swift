import ExpoModulesCore
import AVFoundation
import UIKit

public final class CarRouteModule: Module {
  private var observer: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("CarRoute")
    Events("changed")
    Function("current") { () -> [String: String]? in
      let supported: [AVAudioSession.Port] = [.carAudio, .usbAudio, .bluetoothA2DP, .bluetoothHFP, .bluetoothLE]
      guard let port = AVAudioSession.sharedInstance().currentRoute.outputs.first(where: {
        supported.contains($0.portType) && !$0.uid.isEmpty
      }) else { return nil }
      return ["uid": port.uid, "name": port.portName, "kind": port.portType.rawValue]
    }
    OnStartObserving {
      self.observer = NotificationCenter.default.addObserver(
        forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main
      ) { [weak self] _ in self?.sendEvent("changed", [:]) }
    }
    OnStopObserving {
      if let observer = self.observer { NotificationCenter.default.removeObserver(observer) }
      self.observer = nil
    }
    AsyncFunction("photo") { (key: String, png: String) -> String? in
      guard let root = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.com.altanesmer.benzin"),
            let data = Data(base64Encoded: png), let image = UIImage(data: data) else { return nil }
      let format = UIGraphicsImageRendererFormat()
      format.scale = 1
      let size = CGSize(width: 300, height: 200)
      let bytes = UIGraphicsImageRenderer(size: size, format: format).pngData { _ in
        image.draw(in: CGRect(origin: .zero, size: size))
      }
      let file = root.appendingPathComponent("car-" + key.filter { $0.isLetter || $0.isNumber } + ".png")
      try bytes.write(to: file, options: .atomic)
      return file.absoluteString
    }
  }
}
