import CryptoKit
import ExpoModulesCore
import Foundation
import Security

public final class CarDataModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CarDataAccess")
    #if DEBUG
    AsyncFunction("checkAccess") { (brand: String, id: String, secret: String) async throws -> Int in
      try await checkAccess(brand, id, secret)
    }
    Function("create") { () throws -> [String: String] in
      var bytes = [UInt8](repeating: 0, count: 32)
      guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else {
        throw NSError(domain: "CarDataPKCE", code: 1)
      }
      func encode(_ data: Data) -> String {
        data.base64EncodedString().replacingOccurrences(of: "+", with: "-")
          .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
      }
      let verifier = encode(Data(bytes))
      let challenge = encode(Data(SHA256.hash(data: Data(verifier.utf8))))
      return ["verifier": verifier, "challenge": challenge]
    }
    #endif
  }
}
