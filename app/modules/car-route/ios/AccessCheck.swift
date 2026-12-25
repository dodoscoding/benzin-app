#if DEBUG
import Foundation

// Keep the secret out of JS network inspection and never follow credential redirects.
private final class NoRedirect: NSObject, URLSessionTaskDelegate {
  func urlSession(_ session: URLSession, task: URLSessionTask,
                  willPerformHTTPRedirection response: HTTPURLResponse,
                  newRequest request: URLRequest,
                  completionHandler: @escaping (URLRequest?) -> Void) {
    completionHandler(nil)
  }
}

enum AccessFailure: Error { case invalid, denied }

private func send(_ request: URLRequest) async throws -> Data {
  let config = URLSessionConfiguration.ephemeral
  config.urlCache = nil
  config.httpCookieStorage = nil
  config.timeoutIntervalForResource = 20
  let session = URLSession(configuration: config, delegate: NoRedirect(), delegateQueue: nil)
  defer { session.invalidateAndCancel() }
  let (body, response) = try await session.data(for: request)
  guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw AccessFailure.denied }
  return body
}

func checkAccess(_ brand: String, _ id: String, _ secret: String,
                 using fetch: (URLRequest) async throws -> Data = send) async throws -> Int {
  guard !id.isEmpty, !secret.isEmpty,
        !id.contains(where: { $0.isNewline }), !secret.contains(where: { $0.isNewline })
  else { throw AccessFailure.invalid }
  // Count entries without copying vehicle identifiers into React state.
  struct Vehicle: Decodable { }
  let decoder = JSONDecoder()
  if brand == "volvo" {
    struct List: Decodable { let data: [Vehicle] }
    var list = URLRequest(url: URL(string: "https://api.volvocars.com/connected-vehicle/v2/vehicles")!)
    list.setValue("application/json", forHTTPHeaderField: "Accept")
    list.setValue(id, forHTTPHeaderField: "vcc-api-key")
    list.setValue("Bearer " + secret, forHTTPHeaderField: "Authorization")
    return try decoder.decode(List.self, from: await fetch(list)).data.count
  }
  guard ["hyundai", "kia", "genesis"].contains(brand) else { throw AccessFailure.invalid }
  var request = URLRequest(url: URL(string: "https://api.pleos.ai/v1/auth/personal-token")!)
  request.httpMethod = "POST"
  request.setValue("application/json", forHTTPHeaderField: "Content-Type")
  request.setValue(brand, forHTTPHeaderField: "Brand")
  request.httpBody = try JSONEncoder().encode(["clientId": id, "clientSecret": secret])
  struct Grant: Decodable {
    struct Payload: Decodable { let accessToken: String }
    let data: Payload
  }
  let token = try decoder.decode(Grant.self, from: await fetch(request)).data.accessToken
  guard !token.isEmpty, !token.contains(where: { $0.isNewline }) else { throw AccessFailure.denied }
  struct List: Decodable {
    struct Payload: Decodable { let vehicles: [Vehicle] }
    let data: Payload
  }
  var list = URLRequest(url: URL(string: "https://api.pleos.ai/v1/vehicles/consent")!)
  list.setValue(brand, forHTTPHeaderField: "Brand")
  list.setValue("Bearer " + token, forHTTPHeaderField: "Authorization")
  return try decoder.decode(List.self, from: await fetch(list)).data.vehicles.count
}
#endif
