import ExpoModulesCore
import Security

/// RSA with iOS's own Security framework. Keeps nothing: the app stores the key in the Keychain.
public class CarKeysModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CarKeys")

    AsyncFunction("create") { () throws -> [String: String] in
      let attributes: [CFString: Any] = [
        kSecAttrKeyType: kSecAttrKeyTypeRSA,
        kSecAttrKeySizeInBits: 2048,
      ]
      guard let key = SecKeyCreateRandomKey(attributes as CFDictionary, nil),
        let publicKey = SecKeyCopyPublicKey(key),
        let privateData = SecKeyCopyExternalRepresentation(key, nil) as Data?,
        let publicData = SecKeyCopyExternalRepresentation(publicKey, nil) as Data?
      else { throw CarKeyException() }
      return [
        "privateKey": privateData.base64EncodedString(),
        "publicKey": publicData.base64EncodedString(),
      ]
    }

    AsyncFunction("sign") { (privateKey: String, data: String, pss: Bool) throws -> String in
      let attributes: [CFString: Any] = [
        kSecAttrKeyType: kSecAttrKeyTypeRSA,
        kSecAttrKeyClass: kSecAttrKeyClassPrivate,
      ]
      let algorithm: SecKeyAlgorithm =
        pss ? .rsaSignatureMessagePSSSHA256 : .rsaSignatureMessagePKCS1v15SHA256
      guard let keyData = Data(base64Encoded: privateKey),
        let message = Data(base64Encoded: data),
        let key = SecKeyCreateWithData(keyData as CFData, attributes as CFDictionary, nil),
        let signature = SecKeyCreateSignature(key, algorithm, message as CFData, nil) as Data?
      else { throw CarKeyException() }
      return signature.base64EncodedString()
    }
  }
}

/// Says nothing of the key.
private class CarKeyException: Exception {
  override var reason: String { "The key could not be made or used" }
}
