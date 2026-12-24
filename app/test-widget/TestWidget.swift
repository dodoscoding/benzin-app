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
  var gauge: GaugeArtwork?
  var stamp = ""
  var updated = ""
}

struct PickVehicle: WidgetConfigurationIntent {
  static var title: LocalizedStringResource = "Araç seç"
  @Parameter(title:"Araç") var vehicle: Vehicle?
}
struct Provider: AppIntentTimelineProvider {
  var fallbackIndex = 0
  func placeholder(in context: Context) -> Entry {
    Entry(name:"Benzin",range:"~420 km",remaining:"29,5 L kaldı",last:"Son sürüş 12 km",
          fraction:0.59,percent:"%59",gauge:GaugeArtwork(style:"sedan",fraction:0.59,low:false))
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
    let selected = (configuration.vehicle?.id).flatMap { value in cars.first(where: { $0.id == value })?.id }
    guard let id = selected ?? fallback else {
      return Entry(name:"Benzin",range:cars.isEmpty ? "Uygulamayı aç" : "Araç ekle")
    }
    return readVehicle(id, name:configuration.vehicle?.name)
  }
  func readVehicle(_ id:String, name:String?, photo:Bool = false) -> Entry {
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
    if photo, car == nil, let body = d["body"], !body.isEmpty {
      car = UIImage(named:body)
    }
    let cropped = car.map(centeredCar)
    return Entry(name:d["name"] ?? "Benzin", range:d["range"] ?? "", remaining:d["remaining"] ?? "",
                 last:d["last"] ?? "", fraction:Double(d["fraction"] ?? ""),percent:d["percent"] ?? "",
                 low:d["low"] == "yes",car:photo ? cropped : nil,gauge:photo ? nil : GaugeArtwork(photo:cropped,style:d["body"] ?? "sedan",fraction:Double(d["fraction"] ?? ""),low:d["low"] == "yes"),stamp:d["stamp"] ?? "",updated:d["updated"] ?? "")
  }
}

// Compose the two gauge layers once, before WidgetKit archives the view.
// Keep the full garage photo out of the home and lock screen timelines.
struct GaugeArtwork {
  let light: UIImage?
  let dark: UIImage?

  init(photo: UIImage? = nil, style: String, fraction: Double?, low: Bool) {
    let body = ["sedan", "hatchback", "suv"].contains(style) ? style : "sedan"
    let level = min(1, max(0, fraction ?? 0))
    // The original paint shows below the fuel line. Fade the empty part
    // without painting over the transparent area outside the vehicle.
    if let photo, photo.size.width > 0, photo.size.height > 0 {
      let scale = min(156 / photo.size.width, 86 / photo.size.height)
      let size = CGSize(width:photo.size.width * scale,height:photo.size.height * scale)
      let format = UIGraphicsImageRendererFormat()
      format.scale = 2
      let image = UIGraphicsImageRenderer(size:size,format:format).image { renderer in
        let bounds = CGRect(origin:.zero,size:size)
        guard fraction != nil else { photo.draw(in:bounds); return }
        let y = size.height * (1 - level)
        let context = renderer.cgContext
        context.saveGState()
        context.clip(to:CGRect(x:0,y:0,width:size.width,height:y))
        photo.draw(in:bounds,blendMode:.normal,alpha:0.46)
        context.setBlendMode(.sourceAtop)
        context.setFillColor(UIColor(white:0.56,alpha:0.62).cgColor)
        context.fill(bounds)
        context.restoreGState()
        guard level > 0 else { return }
        context.clip(to:CGRect(x:0,y:y,width:size.width,height:size.height-y))
        photo.draw(in:bounds)
        if level < 1 {
          context.setBlendMode(.sourceAtop)
          context.setFillColor((low ? UIColor.systemOrange : UIColor.white.withAlphaComponent(0.74)).cgColor)
          context.fill(CGRect(x:0,y:y,width:size.width,height:1))
        }
      }
      light = image
      dark = image
      return
    }
    func render(_ theme: String) -> UIImage? {
      guard let empty = UIImage(named: body + "-empty-" + theme) else { return nil }
      let full = UIImage(named: body + (low ? "-low" : "-full-" + theme))
      let size = CGSize(width: 150, height: 150 * empty.size.height / empty.size.width)
      let format = UIGraphicsImageRendererFormat()
      format.scale = 2
      return UIGraphicsImageRenderer(size:size, format:format).image { renderer in
        let bounds = CGRect(origin:.zero, size:size)
        empty.draw(in:bounds)
        guard level > 0, let full else { return }
        renderer.cgContext.clip(to:CGRect(x:0,y:size.height*(1-level),width:size.width,height:size.height*level))
        full.draw(in:bounds)
      }
    }
    light = render("light")
    dark = render("dark")
  }
}

struct FuelView: View {
  let entry: Entry
  let small: Bool
  let dark: Bool
  var body: some View {
    let ink = dark ? Color(red:0.945,green:0.96,blue:0.98) : Color(red:0.07,green:0.10,blue:0.14)
    let blue = dark ? Color(red:0.25,green:0.64,blue:1) : Color(red:0.04,green:0.39,blue:0.84)
    let amber = dark ? Color.orange : Color(red:0.66,green:0.35,blue:0)
    let digits = entry.range.replacingOccurrences(of:" km",with:"")
    let width: CGFloat = small ? 120 : digits.count > 5 ? 116 : 150
    ZStack(alignment:.topTrailing) {
      Group {
        if let car = dark ? entry.gauge?.dark : entry.gauge?.light {
          Image(uiImage:car).resizable().scaledToFit()
        } else {
          Image(systemName:"car.side.fill").resizable().scaledToFit().foregroundStyle(blue)
        }
      }.frame(width:width,height:small ? 62 : 72).padding(.top,small ? 0 : 26)
      VStack(alignment:.leading,spacing:2) {
        if !small { Text(entry.name).font(.system(size:15,weight:.semibold)) }
        Spacer(minLength:0)
        if entry.fraction == nil {
          Text(entry.range == "Seviye gir" ? "Yakıt seviyesi bilinmiyor" : entry.range)
            .font(.system(size:14,weight:.medium)).lineLimit(2)
        } else {
          HStack(alignment:.lastTextBaseline,spacing:3) {
            Text(digits).font(.system(size:small ? (digits.count > 5 ? 24 : 33) : 38,weight:.semibold)).monospacedDigit()
            Text("km").font(.system(size:small ? 13 : 15,weight:.medium))
          }.foregroundStyle(entry.low ? amber : ink)
          HStack(spacing:small ? 7 : 12) {
            Text(entry.percent).font(.system(size:15,weight:.bold)).foregroundStyle(entry.low ? amber : blue)
            Text(small ? entry.stamp : entry.updated).font(.system(size:12)).foregroundStyle(ink.opacity(0.72))
          }
        }
      }.frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.leading)
    }.lineLimit(1).minimumScaleFactor(0.72).foregroundStyle(ink).padding(small ? 14 : 16)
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
    }.privacySensitive()
  }
}
struct WidgetContent: View {
  @Environment(\.widgetFamily) var family
  @Environment(\.colorScheme) var scheme
  let entry: Entry
  var body: some View {
    let accessory = family == .accessoryCircular || family == .accessoryRectangular
    let dark = scheme == .dark
    Group {
      if accessory { LockFuelView(entry:entry) }
      else { FuelView(entry:entry,small:family == .systemSmall,dark:dark) }
    }.containerBackground(for:.widget) {
      if accessory { Color.clear }
      else if dark { Color(red:0.07,green:0.09,blue:0.12) }
      else { Color(red:0.91,green:0.93,blue:0.95) }
    }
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
    guard Vehicle.all().contains(where: { $0.id == id }) else { return Entry(range:"Araç ekle") }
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
      let entry = Provider().readVehicle(context.state.vehicle,name:d["name"],photo:true)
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
