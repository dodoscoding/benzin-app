import ExpoModulesCore

/// Paints on a queue of its own, so neither the screen nor other modules wait for it.
public class CarPaintModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CarPaint")

    // Without a colour the photo is only read.
    AsyncFunction("paint") { (png: String, colour: String?) -> [String: Any] in
      guard let data = Data(base64Encoded: png) else { throw CarPhotoError.unreadable }
      var photo = try CarPhoto(png: data)
      let lowest = photo.lowestSolid()
      var painted: String?
      if let colour {
        try photo.paint(colour)
        painted = try photo.png().base64EncodedString()
      }
      return [
        "png": painted as Any, "lowest": lowest, "width": photo.width, "height": photo.height,
      ]
    }
    .runOnQueue(DispatchQueue(label: "CarPaint", qos: .userInitiated))
  }
}
