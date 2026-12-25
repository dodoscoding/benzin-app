import Foundation

@main
struct AccessCheckTests {
  static func main() async throws {
    for brand in ["hyundai", "kia", "genesis"] {
      var calls = 0
      let count = try await checkAccess(brand, "id", "secret") { request in
        calls += 1
        precondition(request.value(forHTTPHeaderField: "Brand") == brand)
        if calls == 1 {
          precondition(request.url?.absoluteString == "https://api.pleos.ai/v1/auth/personal-token")
          precondition(request.httpMethod == "POST")
          let fields = try JSONDecoder().decode([String:String].self, from: request.httpBody!)
          precondition(fields == ["clientId":"id", "clientSecret":"secret"])
          return Data(#"{"data":{"accessToken":"test-token"}}"#.utf8)
        }
        precondition(request.url?.absoluteString == "https://api.pleos.ai/v1/vehicles/consent")
        precondition(request.value(forHTTPHeaderField: "Authorization") == "Bearer test-token")
        precondition(request.httpBody == nil)
        return Data(#"{"data":{"vehicles":[{"vin":"sample"}, {"vin":"other"}]}}"#.utf8)
      }
      precondition(count == 2 && calls == 2)
    }
    let count = try await checkAccess("volvo", "key", "token") { request in
      precondition(request.url?.absoluteString == "https://api.volvocars.com/connected-vehicle/v2/vehicles")
      precondition(request.value(forHTTPHeaderField: "vcc-api-key") == "key")
      precondition(request.value(forHTTPHeaderField: "Authorization") == "Bearer token")
      return Data(#"{"data":[]}"#.utf8)
    }
    precondition(count == 0)
    do {
      _ = try await checkAccess("unsupported", "id", "secret") { _ in fatalError() }
      fatalError()
    } catch AccessFailure.invalid {}
    do {
      _ = try await checkAccess("kia", "id", "secret") { _ in Data(#"{"data":{"accessToken":""}}"#.utf8) }
      fatalError()
    } catch AccessFailure.denied {}
    print("Access checks passed (6 cases)")
  }
}
