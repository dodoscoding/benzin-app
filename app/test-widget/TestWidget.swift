import SwiftUI
import ActivityKit
import WidgetKit
import UIKit
import AppIntents

// Fit the car itself, ignoring transparent padding and faint ground shadows.
private func centeredCar(_ image: UIImage) -> UIImage {
  guard let cg = image.cgImage else { return image }
  let w = cg.width, h = cg.height
  guard let mask = CGContext(data:nil, width:w, height:h, bitsPerComponent:8,
                             bytesPerRow:w*4, space:CGColorSpaceCreateDeviceRGB(),
                             bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue),
        let pixels = mask.data?.assumingMemoryBound(to: UInt8.self) else { return image }
  let bounds = CGRect(x:0, y:0, width:w, height:h)
  mask.draw(cg, in:bounds)
  var left = w, top = h, right = -1, bottom = -1
  for y in 0..<h {
    for x in 0..<w where pixels[y * mask.bytesPerRow + 4*x + 3] > 96 {
      left = min(left,x)
      right = max(right,x)
      top = min(top,y)
      bottom = max(bottom,y)
    }
  }
  guard right >= left, bottom >= top else { return image }
  let pad = CGFloat(max(w,h)) * 0.012
  let box = CGRect(x:left,y:top,width:right-left+1,height:bottom-top+1)
    .insetBy(dx:-pad,dy:-pad).integral.intersection(bounds)
  guard let crop = cg.cropping(to:box) else { return image }
  return UIImage(cgImage:crop)
}

struct Entry: TimelineEntry {
  let date = Date()
  var name = "Benzin"
  var range = "Aracını ekle"
  var remaining = ""
  var last = ""
  var fraction: Double?
  var percent = ""
  var low = false
  var car: UIImage?
}

struct Vehicle: AppEntity, Codable {
  static var typeDisplayRepresentation: TypeDisplayRepresentation = "Araç"
  static var defaultQuery = Vehicles()
  let id: String
  let name: String
  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(name)", subtitle: "Araç #\(id)")
  }
  static func all() -> [Vehicle] {
    guard let data = FuelSnapshot.read("cars") else { return [] }
    return (try? JSONDecoder().decode([Vehicle].self, from:data)) ?? []
  }
}
struct Vehicles: EntityQuery {
  func entities(for identifiers: [String]) async throws -> [Vehicle] {
    Vehicle.all().filter { identifiers.contains($0.id) }
  }
  func suggestedEntities() async throws -> [Vehicle] { Vehicle.all() }

}
struct PickVehicle: WidgetConfigurationIntent {
  static var title: LocalizedStringResource = "Araç seç"
  @Parameter(title:"Araç") var vehicle: Vehicle?
}
struct Provider: AppIntentTimelineProvider {
  var fallbackIndex = 0
  func placeholder(in context: Context) -> Entry {
    Entry(name:"Benzin",range:"~420 km",remaining:"29,5 L kaldı",last:"Son sürüş 12 km",
          fraction:0.59,percent:"%59",car:UIImage(named:"sedan").map(centeredCar))
  }
  func snapshot(for configuration: PickVehicle, in context: Context) async -> Entry {
    let entry = read(configuration)
    return context.isPreview && Vehicle.all().isEmpty ? placeholder(in:context) : entry
  }
  func timeline(for configuration: PickVehicle, in context: Context) async -> Timeline<Entry> {
    Timeline(entries:[read(configuration)], policy:.after(Date().addingTimeInterval(1800)))
  }
  func read(_ configuration: PickVehicle) -> Entry {
    let cars = Vehicle.all()
    let fallback = cars.indices.contains(fallbackIndex) ? cars[fallbackIndex].id : nil
    guard let id = configuration.vehicle?.id ?? fallback else {
      return Entry(name:"Benzin",range:cars.isEmpty ? "Uygulamayı aç" : "Araç ekle")
    }
    return readVehicle(id, name:configuration.vehicle?.name)
  }
  func readVehicle(_ id:String, name:String?) -> Entry {
    guard let data = FuelSnapshot.read("current."+id),
          let d = try? JSONDecoder().decode([String:String].self, from:data)
      else { return Entry(name:name ?? "Benzin",range:"Uygulamayı aç") }
    var car: UIImage?
    if let key = d["artKey"], !key.isEmpty {
      let prefix = Data((key+"\n").utf8)
      if let art = FuelSnapshot.read("art."+id), art.starts(with:prefix) {
        car = UIImage(data:Data(art.dropFirst(prefix.count)))
      }
    }
    if car == nil, let body = d["body"], !body.isEmpty {
      car = UIImage(named:body)
    }
    return Entry(name:d["name"] ?? "Benzin", range:d["range"] ?? "", remaining:d["remaining"] ?? "",
                 last:d["last"] ?? "", fraction:Double(d["fraction"] ?? ""),percent:d["percent"] ?? "",
                 low:d["low"] == "yes",car:car.map(centeredCar))
  }
}

struct Liquid: Shape {
  let fraction: Double
  let back: Bool
  func path(in r: CGRect) -> Path {
    let w = r.width, h = r.height
    if fraction <= 0 { return Path() }
    if fraction >= 1 { return Path(r) }
    let x = w * fraction + (back ? 4 : 0)
    let amplitude = min(7, w * fraction, w * (1-fraction)) * (back ? -1 : 1)
    var p = Path()
    p.move(to:.zero)
    p.addLine(to:CGPoint(x:x,y:0))
    p.addCurve(to:CGPoint(x:x,y:h),control1:CGPoint(x:x+amplitude*2,y:h*0.32),
               control2:CGPoint(x:x-amplitude*2,y:h*0.65))
    p.addLine(to:CGPoint(x:0,y:h))
    p.closeSubpath()
    return p
  }
}

struct Tank: View {
  let entry: Entry
  var body: some View {
    let level = entry.fraction ?? 0
    let tint = entry.low ? Color(red:0.96,green:0.67,blue:0.24) : Color(red:0.25,green:0.64,blue:1)
    ZStack {
      Color(red:0.13,green:0.17,blue:0.23)
      Liquid(fraction:level,back:true).fill(tint.opacity(0.38))
      Liquid(fraction:level,back:false).fill(LinearGradient(colors:[tint.opacity(0.86),tint],startPoint:.bottomLeading,endPoint:.topTrailing))
      GeometryReader { g in
        ForEach(1...3,id:\.self) { n in
          Capsule().fill(Color.white.opacity(0.55)).frame(width:1.5,height:n == 2 ? 8 : 5)
            .position(x:g.size.width*CGFloat(n)/4,y:g.size.height-(n == 2 ? 4 : 2.5))
        }
      }
      HStack {
        if level < 0.5 { Spacer() }
        Text(entry.percent.isEmpty ? "—" : entry.percent)
          .font(.system(size:17,weight:.bold,design:.rounded))
          .foregroundStyle(level >= 0.5 ? Color.black.opacity(0.82) : .white)
        if level >= 0.5 { Spacer() }
      }.padding(.horizontal,11).padding(.bottom,3)
    }.clipShape(RoundedRectangle(cornerRadius:12,style:.continuous))
     .accessibilityLabel(entry.percent.isEmpty ? "Yakıt seviyesi bilinmiyor" : "Yakıt "+entry.percent)
  }
}

struct FuelView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry
  var body: some View {
    let small = family == .systemSmall
    VStack(spacing:small ? 3 : 4) {
      HStack(spacing:5) {
        Image(systemName:"fuelpump.fill").foregroundStyle(entry.low ? Color.orange : .cyan)
        Text(entry.name).font(.system(size:small ? 13 : 15,weight:.semibold))
        Spacer(minLength:0)
        if !small && !entry.last.isEmpty {
          Text(entry.last).font(.system(size:12)).foregroundStyle(.secondary)
        }
      }.font(.system(size:13))
      ZStack {
        if let image = entry.car {
          Image(uiImage:image).resizable().scaledToFit()
            .shadow(color:.black.opacity(0.35),radius:2,y:2)
        } else {
          Image(systemName:"car.side.fill").resizable().scaledToFit().padding(10).foregroundStyle(.secondary)
        }
      }.frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.center)
      Tank(entry:entry).frame(height:small ? 30 : 33)
      HStack(spacing:3) {
        Text(entry.range).font(.system(size:small ? 14 : 17,weight:.bold,design:.rounded))
        Spacer(minLength:1)
        Text(small ? entry.remaining.replacingOccurrences(of:" kaldı",with:"") : entry.remaining)
          .font(.system(size:small ? 12 : 14)).foregroundStyle(.secondary)
      }
    }.lineLimit(1).minimumScaleFactor(0.65).foregroundStyle(.white)
     .padding(.horizontal,small ? 11 : 16).padding(.vertical,small ? 10 : 9)
     .containerBackground(for:.widget) {
       LinearGradient(colors:[Color(red:0.12,green:0.16,blue:0.22),Color(red:0.06,green:0.08,blue:0.11)],startPoint:.topLeading,endPoint:.bottomTrailing)
     }
  }
}

struct LockFuelView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry
  var body: some View {
    Group {
      if family == .accessoryCircular {
        Gauge(value: entry.fraction ?? 0) {
          Image(systemName:"fuelpump.fill")
        } currentValueLabel: {
          Text(entry.percent.isEmpty ? "–" : entry.percent).font(.caption.bold())
        }.gaugeStyle(.accessoryCircular)
      } else {
        VStack(alignment:.leading,spacing:3) {
          HStack(spacing:4) {
            Image(systemName:"car.fill")
            Text(entry.name).font(.caption.bold())
          }
          HStack {
            Text(entry.range).font(.headline)
            Spacer()
            Text(entry.remaining.replacingOccurrences(of:" kaldı",with:"")).font(.caption.monospacedDigit())
          }
          ProgressView(value:entry.fraction ?? 0).progressViewStyle(.linear)
        }.lineLimit(1).minimumScaleFactor(0.7)
      }
    }.privacySensitive().containerBackground(for:.widget) {Color.clear}
  }
}
struct WidgetContent: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry
  var body: some View {
    if family == .accessoryCircular || family == .accessoryRectangular {
      LockFuelView(entry:entry)
    } else { FuelView(entry:entry) }
  }
}
struct TestWidget: Widget {
  var body: some WidgetConfiguration {
    AppIntentConfiguration(kind:"FuelWidget", intent:PickVehicle.self, provider:Provider()) { entry in
      WidgetContent(entry:entry)
    }.configurationDisplayName("Aracım").description("Bir araç seç. Seçim yapmazsan ilk araç görünür.")
      .supportedFamilies([.systemSmall,.systemMedium,.accessoryCircular,.accessoryRectangular]).contentMarginsDisabled()
  }
}

struct SecondWidget: Widget {
  var body: some WidgetConfiguration {
    AppIntentConfiguration(kind:"SecondFuelWidget",intent:PickVehicle.self,provider:Provider(fallbackIndex:1)) { entry in
      WidgetContent(entry:entry)
    }.configurationDisplayName("İkinci aracım").description("İkinci aracı gösterir. Düzenle ile istediğin aracı seçebilirsin.")
      .supportedFamilies([.systemSmall,.systemMedium,.accessoryCircular,.accessoryRectangular]).contentMarginsDisabled()
  }
}
struct ActiveProvider: TimelineProvider {
  func placeholder(in context:Context) -> Entry { Provider().placeholder(in:context) }
  func getSnapshot(in context:Context,completion:@escaping (Entry)->Void) { completion(entry()) }
  func getTimeline(in context:Context,completion:@escaping (Timeline<Entry>)->Void) {
    completion(Timeline(entries:[entry()],policy:.after(Date().addingTimeInterval(1800))))
  }
  func entry()->Entry {
    guard let data=FuelSnapshot.read("active"),let id=String(data:data,encoding:.utf8) else {return Entry(range:"Uygulamayı aç")}
    return Provider().readVehicle(id,name:nil)
  }
}
struct ActiveWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind:"ActiveFuelWidget",provider:ActiveProvider()) { entry in
      WidgetContent(entry:entry)
    }.configurationDisplayName("Aktif araç").description("Uygulamada açık olan aracı takip eder.")
      .supportedFamilies([.systemSmall,.systemMedium,.accessoryCircular,.accessoryRectangular]).contentMarginsDisabled()
  }
}
struct DriveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for:DriveAttributes.self) { context in
      let d = context.state.fields
      let entry = Provider().readVehicle(context.state.vehicle,name:d["name"])
      let color = d["low"] == "yes" ? Color.orange : Color.mint
      HStack(spacing:12) {
        VStack(alignment:.leading,spacing:5) {
          Label(d["name"] ?? "Benzin",systemImage:"car.fill").font(.subheadline.bold()).foregroundStyle(color)
          Text(d["range"] ?? "").font(.title.bold().monospacedDigit())
          Text([d["remaining"],d["percent"]].compactMap{$0}.filter{!$0.isEmpty}.joined(separator:" · ")).font(.caption.bold())
          ProgressView(value:Double(d["fraction"] ?? "") ?? 0).tint(color)
          if let last = d["last"], !last.isEmpty { Text(last).font(.caption).foregroundStyle(.secondary) }
        }.lineLimit(1).minimumScaleFactor(0.7)
        if let image = entry.car {
          Image(uiImage:image).resizable().scaledToFit().frame(width:136,height:90)
        } else { Image(systemName:"car.side.fill").font(.largeTitle) }
      }.foregroundStyle(.white).padding(16).activityBackgroundTint(Color(red:0.06,green:0.09,blue:0.13))
    } dynamicIsland: { context in
      let d = context.state.fields
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) { Text(d["name"] ?? "Benzin").lineLimit(1) }
        DynamicIslandExpandedRegion(.trailing) { Text(d["range"] ?? "").bold() }
        DynamicIslandExpandedRegion(.bottom) {
          HStack { Text(d["remaining"] ?? ""); Spacer(); Text(d["last"] ?? "") }.font(.caption)
        }
      } compactLeading: { Image(systemName:"fuelpump.fill").foregroundStyle(.mint) }
        compactTrailing: { Text(d["range"] ?? "").font(.caption2) }
        minimal: { Image(systemName:"car.fill") }
    }
  }
}

@main
struct BenzinWidgets: WidgetBundle {
  var body: some Widget { TestWidget(); SecondWidget(); ActiveWidget(); DriveActivity() }
}
