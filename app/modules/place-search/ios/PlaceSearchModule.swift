import ExpoModulesCore
import MapKit

public class PlaceSearchModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PlaceSearch")

    AsyncFunction("search") {
      (text: String, latitude: Double, longitude: Double, degrees: Double, promise: Promise) in
      let request = MKLocalSearch.Request()
      request.naturalLanguageQuery = text
      request.region = MKCoordinateRegion(
        center: CLLocationCoordinate2D(latitude: latitude, longitude: longitude),
        span: MKCoordinateSpan(latitudeDelta: degrees, longitudeDelta: degrees))
      MKLocalSearch(request: request).start { response, error in
        if let error, (error as? MKError)?.code != .placemarkNotFound {
          promise.reject("ERR_PLACE_SEARCH", error.localizedDescription)
          return
        }
        promise.resolve(
          (response?.mapItems ?? []).map { item -> [String: Any] in
            let point = item.placemark.coordinate
            return [
              "name": item.name ?? "",
              "address": item.placemark.title ?? "",
              "latitude": point.latitude,
              "longitude": point.longitude,
            ]
          })
      }
    }
    .runOnQueue(.main)
  }
}
