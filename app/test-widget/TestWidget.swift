import SwiftUI
import WidgetKit
import Security

struct Entry: TimelineEntry {
  let date = Date()
  var name = "Benzin"
  var range = "Aracını ekle"
  var remaining = ""
  var last = ""
}
struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> Entry {
    Entry(name: "Benzin", range: "~420 km", remaining: "29,5 L kaldı", last: "Son sürüş 12 km")
  }
  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
    completion(context.isPreview ? placeholder(in: context) : read())
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    completion(Timeline(entries: [read()], policy: .after(Date().addingTimeInterval(1800))))
  }
  func read() -> Entry {
    var result: CFTypeRef?
    var query = FuelSnapshot.query
    query[kSecReturnData as String] = true
    guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
          let data = result as? Data,
          let d = try? JSONDecoder().decode([String:String].self, from: data)
      else { return Entry() }
    return Entry(name:d["name"] ?? "Benzin", range:d["range"] ?? "", remaining:d["remaining"] ?? "", last:d["last"] ?? "")
  }
}

@main
struct TestWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind:"FuelWidget", provider:Provider()) { entry in
      VStack(alignment:.leading, spacing:6) {
        Label(entry.name,systemImage:"fuelpump.fill").font(.subheadline.bold()).foregroundStyle(.cyan)
        Text(entry.range).font(.system(size:26,weight:.bold,design:.rounded)).minimumScaleFactor(0.54)
        if !entry.remaining.isEmpty { Text(entry.remaining).font(.subheadline) }
        if !entry.last.isEmpty { Text(entry.last).font(.caption).foregroundStyle(.secondary) }
      }.lineLimit(1).minimumScaleFactor(0.75).foregroundStyle(.white)
        .frame(maxWidth:.infinity,alignment:.leading)
        .containerBackground(Color(red:0.07,green:0.09,blue:0.12),for:.widget)
    }.configurationDisplayName("Benzin").description("Tahmini menzil, kalan yakıt ve son yolculuk.")
      .supportedFamilies([.systemSmall,.systemMedium])
  }
}
