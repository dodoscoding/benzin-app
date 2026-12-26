import CoreGraphics
import Foundation
import ImageIO

enum CarPhotoError: Error {
  case unreadable, unexpectedFormat, invalidColour, notWritten
}

/// The pixels of a garage photo: 600 by 400, red, green, blue and alpha.
struct CarPhoto {
  let width = 600
  let height = 400
  private var pixels: [UInt8]
  private let space: CGColorSpace

  init(png: Data) throws {
    guard let source = CGImageSourceCreateWithData(png as CFData, nil),
      let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
    else { throw CarPhotoError.unreadable }
    guard image.width == width, image.height == height, image.colorSpace?.model == .rgb else {
      throw CarPhotoError.unexpectedFormat
    }
    // The picture's own colour space, so that drawing it converts nothing.
    space = image.colorSpace!
    pixels = [UInt8](repeating: 0, count: width * height * 4)
    let area = CGRect(x: 0, y: 0, width: width, height: height)
    let drawn = pixels.withUnsafeMutableBytes { bytes in
      let context = CGContext(
        data: bytes.baseAddress, width: width, height: height, bitsPerComponent: 8,
        bytesPerRow: width * 4, space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
      context?.draw(image, in: area)
      return context != nil
    }
    guard drawn else { throw CarPhotoError.unreadable }
    // Drawing multiplies the colours by the alpha, which is taken back here. That rounds, so a few
    // pixels on the car's see-through edge come out a little different from garage.ts.
    pixels.withUnsafeMutableBufferPointer { a in
      for i in stride(from: 0, to: a.count, by: 4) where a[i + 3] != 0 && a[i + 3] != 255 {
        let alpha = Int(a[i + 3])
        for k in i..<i + 3 { a[k] = UInt8(min(255, (Int(a[k]) * 255 + alpha / 2) / alpha)) }
      }
    }
  }

  /// The lowest solid pixel of every column, -1 for an empty one, as `stanceOf` in garage.ts.
  func lowestSolid() -> [Int] {
    (0..<width).map { x in
      var y = height - 1
      while y >= 0 && pixels[(y * width + x) * 4 + 3] <= 200 { y -= 1 }
      return y
    }
  }

  /// The same as `paint` in garage.ts, which explains it. Change both together.
  mutating func paint(_ colour: String) throws {
    let hex = colour.dropFirst()
    guard colour.hasPrefix("#"), hex.count == 6, hex.allSatisfy(\.isHexDigit), let whole = Int(hex, radix: 16)
    else { throw CarPhotoError.invalidColour }
    let value = whole == 0xf6f5ef ? 0xfafbfc : whole
    let rgb = [16, 8, 0].map { Double((value >> $0) & 0xff) / 255 }
    let white = max(0, min(1, (rgb.min()! - 0.72) / 0.21))
    pixels.withUnsafeMutableBufferPointer { a in
      for i in stride(from: 0, to: a.count, by: 4) where a[i + 3] >= 200 {
        let r = Double(a[i]), g = Double(a[i + 1]), b = Double(a[i + 2])
        let lo = min(g, b)
        let chroma = r - lo
        let strength = min(
          1,
          max(0, (r - max(g, b) - 5) / 20),
          max(0, 1.4 - (abs(g - b) / max(chroma, 1)) * 2))
        if strength == 0 { continue }
        let mask = strength + white * (strength.squareRoot() - strength)
        let lift = white * (255 - r) * (1 - exp(-r / 105)) * min(1, r / 80)
        for k in 0..<3 {
          let old = Double(a[i + k])
          let target = lo + chroma * rgb[k] + lift * rgb[k]
          a[i + k] = UInt8(max(0, min(255, (old + mask * (target - old) + 0.5).rounded(.down))))
        }
      }
    }
  }

  func png() throws -> Data {
    let written = NSMutableData()
    guard let provider = CGDataProvider(data: Data(pixels) as CFData),
      let image = CGImage(
        width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: width * 4,
        space: space, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.last.rawValue),
        provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent),
      let file = CGImageDestinationCreateWithData(written, "public.png" as CFString, 1, nil)
    else { throw CarPhotoError.notWritten }
    CGImageDestinationAddImage(file, image, nil)
    guard CGImageDestinationFinalize(file) else { throw CarPhotoError.notWritten }
    return written as Data
  }
}
