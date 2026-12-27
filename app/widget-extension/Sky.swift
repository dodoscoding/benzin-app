import Foundation

/// The forecast for the road, read as in src/weather/sky.ts: change both. Times are in seconds.
struct Sky: Codable {
  /// The address it came from, which the app gives the widgets.
  let url: String
  /// When it was fetched.
  let at: Double
  /// The time of the first of the hourly weather codes (WMO), on which the models agreed.
  let from: Double
  let codes: [Int]
  /// Sunrise and sunset of each day.
  let sun: [[Double]]

  private typealias Column = [Double?]
  private struct Answer: Decodable { let hourly: [String:Column], daily: [String:Column] }
  /// The columns of a variable, one for each weather model, with the best one first.
  private static func columns(_ table: [String:Column], _ name: String) -> [Column] {
    let keys = table.keys.filter { $0 == name || $0.hasPrefix(name + "_") }.sorted()
    return (keys.filter { $0.hasSuffix("best_match") } + keys.filter { !$0.hasSuffix("best_match") })
      .compactMap { table[$0] }
  }
  private static func isSnow(_ code: Int) -> Bool { (71...77).contains(code) || code == 85 || code == 86 }
  private static func isWet(_ code: Int) -> Bool { code >= 51 }
  /// One code from those of several models. A single model often misses light rain, so it also counts
  /// when two of the others see it.
  private static func agreed(_ codes: [Int]) -> Int? {
    let wet = codes.filter(isWet)
    guard let best = codes.first, !isWet(best), wet.count >= 2 else { return codes.first }
    let snow = wet.filter(isSnow).count * 2 > wet.count
    return wet.first { isSnow($0) == snow }
  }
  /// Nothing if Open-Meteo's answer isn't as expected.
  init?(answer: Data, url: String, now: Double) {
    guard let read = try? JSONDecoder().decode(Answer.self,from:answer),
          let times = Self.columns(read.hourly,"time").first, let first = times.first ?? nil,
          let rise = Self.columns(read.daily,"sunrise").first,
          let set = Self.columns(read.daily,"sunset").first else { return nil }
    let models = Self.columns(read.hourly,"weather_code")
    guard !models.isEmpty else { return nil }
    var codes: [Int] = []
    for i in times.indices {
      let said = models.compactMap { $0.indices.contains(i) ? $0[i].map { Int($0) } : nil }
      guard let code = Self.agreed(said) else { break }
      codes.append(code)
    }
    self.url = url
    at = now
    from = first
    self.codes = codes
    sun = zip(rise,set).map { [$0 ?? 0,$1 ?? 0] }
  }

  /// Nothing where the forecast doesn't reach.
  private func weather(_ time: Double) -> String? {
    // Rain and snow stand at the end of the hour in which they fall.
    let hour = Int(((time - from) / 3600).rounded(.down)) + 1
    guard time >= from, codes.indices.contains(hour) else { return nil }
    let code = codes[hour]
    if code == 3 { return "cloudy" }
    if code == 45 || code == 48 { return "fog" }
    if Self.isSnow(code) { return "snow" }
    return Self.isWet(code) ? "rain" : "clear"
  }
  /// The times of day, each by when it starts.
  private var parts: [(at: Double, light: String)] {
    sun.filter { $0[0] < $0[1] }.flatMap { day in
      [(day[0] - 1800,"sunrise"),(day[0] + 3600,"sunny"),(day[1] - 3600,"sunset"),(day[1] + 1800,"night")]
    }
  }
  /// The road that fits the weather and the time of day.
  func scene(_ time: Double) -> String? {
    guard let weather = weather(time) else { return nil }
    let light = parts.last { $0.at <= time }?.light ?? "night"
    if weather == "rain" || weather == "snow" { return weather }
    if weather == "clear" { return light }
    return light == "night" ? "overcast" : weather
  }
  /// The road now, and its next changes over two days, a few at most. Empty past the forecast's end.
  func scenes(_ now: Double) -> [(at: Double, scene: String)] {
    guard let first = scene(now) else { return [] }
    var scenes = [(at:now,scene:first)]
    let start = (now / 3600).rounded(.up) * 3600
    let times = (0..<48).map { start + Double($0) * 3600 } + parts.map { $0.at }
    for time in times.sorted() where time > now && time <= now + 48 * 3600 && scenes.count <= 8 {
      if let next = scene(time), next != scenes.last?.scene { scenes.append((time,next)) }
    }
    return scenes
  }
}

#if WIDGET_EXTENSION
/// Keeps the widgets' own forecast, so that the road follows the weather while the app is closed.
actor SkyLoader {
  static let shared = SkyLoader()
  /// Open-Meteo is asked this often at most, by all the widgets together.
  static let fresh = 1800.0
  /// Without a connection an older forecast still says more than the app's last one.
  private static let usable = 6 * 3600.0
  private var running: [String:Task<Sky?,Never>] = [:]

  /// The app leaves this address only while the road follows the weather and the driver allows it.
  func sky(car: String) async -> Sky? {
    guard let url = Self.address(car) else { return nil }
    let kept = FuelSnapshot.read("sky").flatMap { try? JSONDecoder().decode(Sky.self,from:$0) }
    let age = kept?.url == url ? Date().timeIntervalSince1970 - (kept?.at ?? 0) : .infinity
    if age >= 0 && age < Self.fresh { return kept }
    let task = running[url] ?? Task { await Self.fetch(url) }
    running[url] = task
    let sky = await task.value
    running[url] = nil
    // Switched off, or another place, while it was loading: it isn't kept.
    guard Self.address(car) == url else { return nil }
    if let sky {
      if let data = try? JSONEncoder().encode(sky) { _ = FuelSnapshot.write(data,to:"sky") }
      return sky
    }
    return age >= 0 && age < Self.usable ? kept : nil
  }
  private static func address(_ car: String) -> String? {
    guard let data = FuelSnapshot.read("current."+car),
          let url = (try? JSONDecoder().decode([String:String].self,from:data))?["sky"],
          !url.isEmpty else { return nil }
    return url
  }
  private static func fetch(_ address: String) async -> Sky? {
    guard let url = URL(string:address) else { return nil }
    let request = URLRequest(url:url,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:10)
    guard let (data,response) = try? await URLSession.shared.data(for:request),
          (response as? HTTPURLResponse)?.statusCode == 200 else { return nil }
    return Sky(answer:data,url:address,now:Date().timeIntervalSince1970)
  }
}
#endif
