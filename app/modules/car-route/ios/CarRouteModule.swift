import AVFoundation
import ExpoModulesCore

/// Tells which car sound system the phone plays through. It only looks at the active output: it
/// never activates audio and never asks for the microphone.
public final class CarRouteModule: Module {
  private var observer: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("CarRoute")
    Events("changed")

    Function("current") { () -> [String: String]? in
      let supported: [AVAudioSession.Port] = [
        .carAudio, .usbAudio, .bluetoothA2DP, .bluetoothHFP, .bluetoothLE,
      ]
      guard let port = AVAudioSession.sharedInstance().currentRoute.outputs.first(where: {
        supported.contains($0.portType) && !$0.uid.isEmpty
      }) else { return nil }
      return ["uid": port.uid, "name": port.portName]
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
  }
}
