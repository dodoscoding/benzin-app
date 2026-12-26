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

/// The texts of an entry from a later time on, such as "dün" from midnight.
struct LaterTexts: Decodable {
  let at: Double
  let stamp: String
  let updated: String
  /// Content saved by an older version of the app lacks it.
  let line: String?
  let label: String
}

struct Entry: TimelineEntry {
  var date = Date()
  var name = "Benzin"
  var range = ""
  var last = ""
  var fraction: Double?
  var percent = ""
  var low = false
  var car: UIImage?
  var gauge: GaugeArtwork?
  var stamp = ""
  var updated = ""
  /// The bottom line of the rectangular lock screen widget.
  var line = ""
  /// With more than one car in the garage that widget names the car instead of drawing a bar.
  var showsName = false
  /// The whole widget for VoiceOver, as one sentence.
  var label = ""
  var later: [LaterTexts] = []
  /// The id of the car shown, which a tap opens. Without one the app keeps the car it has.
  var vehicle: String?
  /// The garage is empty. The lock screen widgets then ask for a car.
  var noCar = false

  /// Unlike a missing car or unreadable content, which have no fraction either.
  var levelUnknown = false
  /// What the lock screen widgets say in place of the numbers.
  var request: String { noCar ? Words.pick("Aracını ekle","Add your car") : range }

  /// This entry, and one for every later time at which its texts change.
  var timeline: Timeline<Entry> {
    let changes = later.sorted { $0.at < $1.at }.map { texts in
      var entry = self
      entry.date = Date(timeIntervalSince1970:texts.at)
      entry.stamp = texts.stamp
      entry.updated = texts.updated
      entry.line = texts.line ?? texts.updated
      entry.label = texts.label
      return entry
    }
    // The app may not have run since the last of these times.
    let now = Date()
    var current = changes.last { $0.date <= now } ?? self
    current.date = now
    return Timeline(entries:[current] + changes.filter { $0.date > now },
                    policy:.after(now.addingTimeInterval(1800)))
  }
}

struct PickVehicle: WidgetConfigurationIntent {
  static var title: LocalizedStringResource = "Araç seç"
  @Parameter(title:"Araç") var vehicle: Vehicle?
}
struct Provider: AppIntentTimelineProvider {
  /// The place in the garage of the car shown while none is chosen. Without one it is the open car.
  var fallbackIndex: Int?
  func placeholder(in context: Context) -> Entry {
    Entry(name:"Benzin",range:"~420 km",last:Words.pick("Son sürüş 12 km","Last trip 12 km"),
          fraction:0.59,percent:Words.pick("%59","59%"),gauge:GaugeArtwork(style:"sedan",low:false),line:Words.pick("Güncelleme 08:40","Updated 08:40"))
  }
  func snapshot(for configuration: PickVehicle, in context: Context) async -> Entry {
    let entry = read(configuration)
    return context.isPreview && Vehicle.all().isEmpty ? placeholder(in:context) : entry
  }
  func timeline(for configuration: PickVehicle, in context: Context) async -> Timeline<Entry> {
    read(configuration).timeline
  }
  /// The id of the car open in the app.
  static func openCar() -> String? {
    FuelSnapshot.read("active").flatMap { String(data:$0,encoding:.utf8) }
  }
  func read(_ configuration: PickVehicle) -> Entry {
    let cars = Vehicle.all()
    let fallback: String?
    if let index = fallbackIndex {
      fallback = cars.indices.contains(index) ? cars[index].id : nil
    } else {
      let active = Provider.openCar()
      fallback = cars.first(where: { $0.id == active })?.id ?? cars.first?.id
    }
    let selected = (configuration.vehicle?.id).flatMap { value in cars.first(where: { $0.id == value })?.id }
    guard let id = selected ?? fallback else {
      return Entry(name:"Benzin",range:cars.isEmpty ? Words.openApp : Words.addCar,noCar:Vehicle.garageIsEmpty)
    }
    return readVehicle(id, name:configuration.vehicle?.name)
  }
  func readVehicle(_ id:String, name:String?, photo:Bool = false) -> Entry {
    guard let data = FuelSnapshot.read("current."+id),
          let d = try? JSONDecoder().decode([String:String].self, from:data)
      else { return Entry(name:name ?? "Benzin",range:Words.openApp,showsName:Vehicle.all().count > 1,vehicle:id) }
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
    var entry = Entry(name:d["name"] ?? "Benzin", range:d["range"] ?? "",
                 last:d["last"] ?? "", fraction:Double(d["fraction"] ?? ""),percent:d["percent"] ?? "",
                 low:d["low"] == "yes",car:photo ? cropped : nil,gauge:photo ? nil : GaugeArtwork(photo:cropped,style:d["body"] ?? "sedan",low:d["low"] == "yes"),stamp:d["stamp"] ?? "",updated:d["updated"] ?? "",
                 line:d["line"] ?? d["updated"] ?? "",showsName:Vehicle.all().count > 1,
                 label:d["label"] ?? "",later:(d["later"]?.data(using:.utf8)).flatMap { try? JSONDecoder().decode([LaterTexts].self,from:$0) } ?? [],vehicle:id)
    // A car whose level is known has a fraction.
    entry.levelUnknown = !(d["body"] ?? "").isEmpty && (d["fraction"] ?? "").isEmpty
    return entry
  }
}

// Apply the same sRGB filters as scripts/widget-cars.mjs to each garage photo.
// Clip after each operation, before premultiplying the resulting channels.
enum GaugeFilter {
  static func render(_ image: CGImage, dark: Bool, filled: Bool, low: Bool) -> CGImage? {
    let w = image.width, h = image.height
    guard let space = CGColorSpace(name: CGColorSpace.sRGB),
          let ctx = CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:4*w,
            space:space,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue),
          let bytes = ctx.data?.assumingMemoryBound(to:UInt8.self) else { return nil }
    ctx.draw(image,in:CGRect(x:0,y:0,width:w,height:h))
    let angle = (low ? -8.0 : 176.0) * Double.pi / 180
    let c = cos(angle), s = sin(angle)
    let saturation = low ? 3.4 : (dark ? 3.6 : 3)
    let brightness = low ? 1.15 : (dark ? 1.02 : 0.95)
    func clip(_ x: Double) -> Double { min(1,max(0,x)) }
    for i in stride(from:0,to:w*h*4,by:4) {
      let a = Double(bytes[i+3])
      if a == 0 { continue }
      let r = Double(bytes[i])/a, g = Double(bytes[i+1])/a, b = Double(bytes[i+2])/a
      if !filled {
        let l = 0.2126*r + 0.7152*g + 0.0722*b
        let v = (clip(l * (dark ? 0.42 : 1.25)) - 0.5) * (dark ? 0.9 : 0.45) + 0.5
        let alpha = dark ? a : (a*0.5).rounded()
        bytes[i+3] = UInt8(alpha)
        let gray = UInt8((v*alpha).rounded())
        bytes[i] = gray
        bytes[i+1] = gray
        bytes[i+2] = gray
        continue
      }
      let x = clip(0.393*r + 0.769*g + 0.189*b)
      let y = clip(0.349*r + 0.686*g + 0.168*b)
      let z = clip(0.272*r + 0.534*g + 0.131*b)
      let l = 0.213*x + 0.715*y + 0.072*z
      let red = clip(l + c*(x-l) + s*(z-l))
      let green = clip(l + c*(y-l) + s*(0.143*x + 0.14*y - 0.283*z))
      let blue = clip(l + c*(z-l) + s*(l-x))
      let base = 0.213*red + 0.715*green + 0.072*blue
      func channel(_ value:Double) -> UInt8 {
        UInt8((a * clip(clip(base + saturation*(value-base))*brightness)).rounded())
      }
      bytes[i] = channel(red)
      bytes[i+1] = channel(green)
      bytes[i+2] = channel(blue)
    }
    return ctx.makeImage()
  }
}

struct GaugeArtwork {
  struct Layers {
    let empty: UIImage
    let full: UIImage
  }
  let light: Layers?
  let dark: Layers?

  init(photo: UIImage? = nil, style: String, low: Bool) {
    let body = ["sedan","hatchback","suv"].contains(style) ? style : "sedan"
    func layers(_ dark: Bool) -> Layers? {
      if let source = photo?.cgImage,
         let empty = GaugeFilter.render(source,dark:dark,filled:false,low:low),
         let full = GaugeFilter.render(source,dark:dark,filled:true,low:low) {
        return Layers(empty:UIImage(cgImage:empty),full:UIImage(cgImage:full))
      }
      let theme = dark ? "dark" : "light"
      guard let empty = UIImage(named:body+"-empty-"+theme),
            let full = UIImage(named:body+(low ? "-low" : "-full-"+theme)) else { return nil }
      return Layers(empty:empty,full:full)
    }
    light = layers(false)
    dark = layers(true)
  }
}

private struct GaugeLayers: View {
  @Environment(\.widgetRenderingMode) var mode
  let layers: GaugeArtwork.Layers
  let width: CGFloat
  let level: Double

  @ViewBuilder private func picture(_ image: UIImage) -> some View {
    if #available(iOS 18.0, *) {
      Image(uiImage:image).resizable().widgetAccentedRenderingMode(.accentedDesaturated)
    } else {
      Image(uiImage:image).resizable()
    }
  }
  var body: some View {
    let height = width * layers.empty.size.height / layers.empty.size.width
    ZStack(alignment:.bottom) {
      picture(layers.empty).frame(width:width,height:height).opacity(mode == .accented ? 0.35 : 1)
      if level > 0 {
        picture(layers.full).frame(width:width,height:height)
          .frame(height:height * min(1,level),alignment:.bottom).clipped()
      }
    }
  }
}

struct FuelView: View {
  let entry: Entry
  let small: Bool
  let dark: Bool
  var body: some View {
    let ink = dark ? Color(red:241/255,green:245/255,blue:250/255) : Color(red:18/255,green:26/255,blue:36/255)
    let muted = dark ? Color(red:163/255,green:176/255,blue:193/255) : Color(red:78/255,green:92/255,blue:109/255)
    let blue = dark ? Color(red:63/255,green:164/255,blue:1) : Color(red:10/255,green:99/255,blue:214/255)
    let amber = dark ? Color(red:245/255,green:171/255,blue:61/255) : Color(red:168/255,green:90/255,blue:0)
    let digits = entry.range.replacingOccurrences(of:" km",with:"")
    let width: CGFloat = small ? 128 : digits.count > 5 ? 116 : 158
    let size: CGFloat = small ? (digits.count > 5 ? 24 : 33) : 38
    let percent = Text(entry.percent).font(.system(size:15,weight:.bold)).foregroundStyle(entry.low ? amber : blue)
    let updated = Text(small ? entry.stamp : entry.updated).font(.system(size:12)).foregroundStyle(muted).lineLimit(1).minimumScaleFactor(0.8)
    ZStack(alignment:.topTrailing) {
      if let layers = dark ? entry.gauge?.dark : entry.gauge?.light {
        GaugeLayers(layers:layers,width:width,level:entry.fraction ?? 0).padding(.top,small ? 0 : 28)
      }
      VStack(alignment:.leading,spacing:0) {
        if !small { Text(entry.name).font(.system(size:15,weight:.semibold)).lineLimit(1) }
        Spacer(minLength:0)
        if entry.fraction == nil {
          Text(entry.levelUnknown ? Words.pick("Yakıt seviyesi bilinmiyor","Fuel level unknown") : entry.range)
            .font(.system(size:small ? 13 : 15,weight:.medium)).lineLimit(1).minimumScaleFactor(0.8)
        } else {
          HStack(alignment:.lastTextBaseline,spacing:3) {
            Text(digits).font(.system(size:size,weight:.semibold)).monospacedDigit().fixedSize()
              .scaleEffect(x:1.2,y:1).padding(.horizontal,CGFloat(digits.count)*size*0.06)
            Text("km").font(.system(size:small ? 13 : 15,weight:.medium)).fixedSize()
          }.foregroundStyle(entry.low ? amber : ink)
          if small && entry.stamp.count > 11 {
            VStack(alignment:.leading,spacing:0) { percent; updated }
          } else {
            HStack(alignment:.lastTextBaseline,spacing:small ? 8 : 12) { percent; updated }
          }
        }
      }.frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.leading)
    }.foregroundStyle(ink)
  }
}

struct LockFuelView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry
  private var symbol: String { entry.low ? "exclamationmark.triangle.fill" : "fuelpump.fill" }
  /// An arc of the round widget's ring, which is open at the bottom: `length` of the circle, from the lower left.
  private func arc(_ length: Double) -> some Shape {
    Circle().trim(from:0,to:length).rotation(.degrees(135))
  }
  @ViewBuilder private var circular: some View {
    if let level = entry.fraction {
      let line = StrokeStyle(lineWidth:6,lineCap:.round)
      ZStack {
        arc(0.75).stroke(Color.primary.opacity(0.3),style:line).padding(3)
        // A round cap would draw a dot for an empty tank.
        if level > 0 { arc(0.75 * min(1,level)).stroke(Color.primary,style:line).padding(3).widgetAccentable() }
        Text(entry.percent).font(.system(size:18,weight:.bold)).monospacedDigit()
          .lineLimit(1).minimumScaleFactor(0.7).padding(.horizontal,9)
        Image(systemName:symbol).font(.system(size:11))
          .frame(maxHeight:.infinity,alignment:.bottom).padding(.bottom,2)
      }
    } else {
      VStack(spacing:2) {
        Image(systemName:"fuelpump.fill").font(.title3)
        // Only an unknown level: without a car or its content there is nothing to ask about.
        if entry.levelUnknown { Text("?").font(.headline) }
      }
    }
  }
  private var rectangular: some View {
    VStack(alignment:.leading,spacing:1) {
      if entry.showsName {
        HStack(spacing:4) {
          Image(systemName:"car.fill")
          Text(entry.name).lineLimit(1).truncationMode(.tail)
        }.font(.caption.bold())
      }
      if let level = entry.fraction {
        // Shrinks only when a full tank and a four-figure range don't fit.
        HStack(alignment:.lastTextBaseline,spacing:4) {
          if entry.low { Image(systemName:symbol).font(.headline) }
          Text(entry.percent).font(.system(size:26,weight:.bold)).monospacedDigit()
          Spacer(minLength:4)
          Text(entry.range).font(.system(size:16,weight:.medium)).monospacedDigit()
        }.lineLimit(1).minimumScaleFactor(0.75)
        if !entry.showsName { ProgressView(value:level).progressViewStyle(.linear).widgetAccentable() }
      } else {
        Text(entry.request).font(.headline).lineLimit(1).minimumScaleFactor(0.7)
      }
      if !entry.line.isEmpty { Text(entry.line).font(.caption).lineLimit(1).minimumScaleFactor(0.8) }
    }.frame(maxWidth:.infinity,alignment:.leading)
  }
  var body: some View {
    Group {
      if family == .accessoryCircular { circular }
      else if family == .accessoryInline {
        // iOS sets the font and colour of this line.
        Label(entry.fraction == nil ? entry.request : entry.percent + " · " + entry.range,systemImage:symbol)
      } else { rectangular }
    }.privacySensitive()
  }
}
struct WidgetContent: View {
  @Environment(\.widgetFamily) var family
  @Environment(\.colorScheme) var scheme
  let entry: Entry
  /// Opens the app on the widget's car. The extension's identifier is the app's with ".fuel" behind it.
  private var home: URL? {
    guard let id = Bundle.main.bundleIdentifier, id.hasSuffix(".fuel") else { return nil }
    return URL(string:String(id.dropLast(5)) + "://" + (entry.vehicle.map { "car/" + $0 } ?? ""))
  }
  private var accessory: Bool {
    family == .accessoryCircular || family == .accessoryRectangular || family == .accessoryInline
  }
  @ViewBuilder private var texts: some View {
    if accessory { LockFuelView(entry:entry) }
    else { FuelView(entry:entry,small:family == .systemSmall,dark:scheme == .dark) }
  }
  /// The round widget has only a symbol without a car, so VoiceOver needs the request in words.
  private var label: String {
    entry.label.isEmpty && accessory && entry.fraction == nil ? entry.request : entry.label
  }
  var body: some View {
    let dark = scheme == .dark
    Group {
      if label.isEmpty { texts }
      else { texts.accessibilityElement(children:.ignore).accessibilityLabel(label) }
    }.widgetURL(home).containerBackground(for:.widget) {
      if accessory { Color.clear }
      else if dark { Color(red:18/255,green:23/255,blue:31/255) }
      else { Color(red:232/255,green:237/255,blue:243/255) }
    }
  }
}
struct CarWidget: Widget {
  var body: some WidgetConfiguration {
    AppIntentConfiguration(kind:"FuelWidget", intent:PickVehicle.self, provider:Provider()) { entry in
      WidgetContent(entry:entry)
    }.configurationDisplayName("Aracım").description("Bir araç seç. Seçim yapmazsan uygulamada açık olan araç görünür.")
      .supportedFamilies([.systemSmall,.systemMedium,.accessoryCircular,.accessoryRectangular,.accessoryInline])
  }
}

struct SecondWidget: Widget {
  var body: some WidgetConfiguration {
    AppIntentConfiguration(kind:"SecondFuelWidget",intent:PickVehicle.self,provider:Provider(fallbackIndex:1)) { entry in
      WidgetContent(entry:entry)
    }.configurationDisplayName("İkinci aracım").description("İkinci aracı gösterir. Düzenle ile istediğin aracı seçebilirsin.")
      .supportedFamilies([.systemSmall,.systemMedium,.accessoryCircular,.accessoryRectangular,.accessoryInline])
  }
}
struct ActiveProvider: TimelineProvider {
  func placeholder(in context:Context) -> Entry { Provider().placeholder(in:context) }
  func getSnapshot(in context:Context,completion:@escaping (Entry)->Void) { completion(entry()) }
  func getTimeline(in context:Context,completion:@escaping (Timeline<Entry>)->Void) {
    completion(entry().timeline)
  }
  func entry()->Entry {
    guard let id = Provider.openCar() else { return Entry(range:Words.openApp,noCar:Vehicle.garageIsEmpty) }
    guard Vehicle.all().contains(where: { $0.id == id }) else { return Entry(range:Words.addCar) }
    return Provider().readVehicle(id,name:nil)
  }
}
struct ActiveWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind:"ActiveFuelWidget",provider:ActiveProvider()) { entry in
      WidgetContent(entry:entry)
    }.configurationDisplayName("Aktif araç").description("Uygulamada açık olan aracı takip eder.")
      .supportedFamilies([.systemSmall,.systemMedium,.accessoryCircular,.accessoryRectangular,.accessoryInline])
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
  var body: some Widget { CarWidget(); SecondWidget(); ActiveWidget(); DriveActivity() }
}
