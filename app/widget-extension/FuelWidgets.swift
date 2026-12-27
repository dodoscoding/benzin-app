import SwiftUI
import ActivityKit
import WidgetKit
import UIKit
import AppIntents

/// A picture cut to the car itself, without its transparent margin and faint ground shadow.
struct CarPicture {
  let image: UIImage
  /// The car faces right, unlike in most garage photos.
  let mirrored: Bool

  init(_ source: UIImage) {
    guard let cg = source.cgImage, let car = CarPicture.measure(cg) else {
      image = source
      mirrored = false
      return
    }
    mirrored = car.mirrored
    guard let crop = cg.cropping(to:car.box) else {
      image = source
      return
    }
    // iOS refuses a widget with too large a picture.
    let scale = min(1,600/CGFloat(crop.width))
    let size = CGSize(width:(CGFloat(crop.width)*scale).rounded(),height:(CGFloat(crop.height)*scale).rounded())
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    image = UIGraphicsImageRenderer(size:size,format:format).image { _ in
      UIImage(cgImage:crop).draw(in:CGRect(origin:.zero,size:size))
    }
  }

  private static func measure(_ cg: CGImage) -> (box: CGRect, mirrored: Bool)? {
    let w = cg.width, h = cg.height
    guard let mask = CGContext(data:nil, width:w, height:h, bitsPerComponent:8,
                               bytesPerRow:w*4, space:CGColorSpaceCreateDeviceRGB(),
                               bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue),
          let pixels = mask.data?.assumingMemoryBound(to: UInt8.self) else { return nil }
    let bounds = CGRect(x:0, y:0, width:w, height:h)
    mask.draw(cg, in:bounds)
    var left = w, top = h, right = -1, bottom = -1
    // The lowest solid pixel of every column, -1 for an empty one.
    var lowest = [Int](repeating:-1,count:w)
    for y in 0..<h {
      for x in 0..<w {
        let alpha = pixels[y * mask.bytesPerRow + 4*x + 3]
        if alpha > 96 {
          left = min(left,x)
          right = max(right,x)
          top = min(top,y)
          bottom = max(bottom,y)
        }
        if alpha > 200 { lowest[x] = y }
      }
    }
    guard right >= left, bottom >= top else { return nil }
    let pad = CGFloat(max(w,h)) * 0.012
    let box = CGRect(x:left,y:top,width:right-left+1,height:bottom-top+1)
      .insetBy(dx:-pad,dy:-pad).integral.intersection(bounds)
    return (box,facesRight(lowest))
  }

  /// The same as stanceFrom and isMirrored in src/screens/stance.ts: change both.
  static func facesRight(_ lowest: [Int]) -> Bool {
    guard let first = lowest.firstIndex(where: { $0 >= 0 }),
          let last = lowest.lastIndex(where: { $0 >= 0 }) else { return false }
    let length = Double(last-first)
    func wheel(_ from: Double, _ to: Double) -> (x: Double, y: Double)? {
      let start = first + Int((from*length).rounded()), end = first + Int((to*length).rounded())
      guard start < end, let y = lowest[start..<end].max() else { return nil }
      let touching = (start..<end).filter { lowest[$0] >= y-1 }
      return (Double(touching[touching.count/2]),Double(y))
    }
    guard let a = wheel(0,0.25), let near = wheel(0.25,0.65), let b = wheel(0.7,1),
          a.x < near.x, near.x < b.x, a.y < near.y, b.y < near.y else { return false }
    return (near.y-a.y)/(near.x-a.x) > 1.25 * (near.y-b.y)/(b.x-near.x)
  }
}

/// The road of the app's main screen behind the car. The pictures are from scripts/widget-scenes.mjs.
struct Road {
  let scene: String
  let view: String
  /// What the scene's light leaves of the car's colours, as in src/screens/StandingCar.tsx.
  let tone: Color

  /// Nothing for the plain theme, or for a scene that this version doesn't know.
  init?(scene: String?, drawn: Bool, mirrored: Bool) {
    switch scene {
    case "sunny": tone = Color(red:244/255,green:240/255,blue:230/255)
    case "sunrise": tone = Color(red:230/255,green:200/255,blue:203/255)
    case "cloudy": tone = Color(red:204/255,green:211/255,blue:218/255)
    case "fog": tone = Color(red:198/255,green:204/255,blue:207/255)
    case "sunset": tone = Color(red:236/255,green:211/255,blue:193/255)
    case "rain": tone = Color(red:180/255,green:188/255,blue:195/255)
    case "snow": tone = Color(red:217/255,green:224/255,blue:233/255)
    case "overcast": tone = Color(red:180/255,green:188/255,blue:195/255)
    case "night": tone = Color(red:154/255,green:162/255,blue:181/255)
    default: return nil
    }
    self.scene = scene ?? ""
    view = drawn ? "side" : mirrored ? "mirrored" : "front"
  }
  func picture(small: Bool) -> UIImage? {
    UIImage(named:"widget-"+scene+"-"+view+"-"+(small ? "small" : "medium")+".jpg")
  }
  /// The near drops or flakes, for in front of the car. The far ones are in the road's own picture.
  func falling(small: Bool) -> UIImage? {
    guard scene == "rain" || scene == "snow" else { return nil }
    return UIImage(named:"widget-"+scene+"-near-"+(small ? "small" : "medium"))
  }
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

/// The road from a later time on, where it follows the weather and the time of day.
struct LaterRoad: Decodable {
  let at: Double
  let scene: String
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
  /// What the car stands on. Without one the widget is plain.
  var road: Road?
  var stamp = ""
  var updated = ""
  /// The bottom line of the rectangular lock screen widget.
  var line = ""
  /// With more than one car in the garage that widget names the car instead of drawing a bar.
  var showsName = false
  /// The whole widget for VoiceOver, as one sentence.
  var label = ""
  var later: [LaterTexts] = []
  var laterRoads: [(at: Double, road: Road?)] = []
  /// The road of a scene, for the car as it is drawn here.
  var roadOf: (String) -> Road? = { _ in nil }
  /// The id of the car shown, which a tap opens. Without one the app keeps the car it has.
  var vehicle: String?
  /// The garage is empty. The lock screen widgets then ask for a car.
  var noCar = false

  /// Unlike a missing car or unreadable content, which have no fraction either.
  var levelUnknown = false
  /// What the lock screen widgets say in place of the numbers.
  var request: String { noCar ? Words.pick("Aracını ekle","Add your car") : range }

  /// With the road of the widgets' own forecast in place of the app's, which may be hours old.
  func followingSky() async -> Entry {
    guard let vehicle, let sky = await SkyLoader.shared.sky(car:vehicle) else { return self }
    let scenes = sky.scenes(Date().timeIntervalSince1970)
    guard let now = scenes.first else { return self }
    var entry = self
    entry.road = roadOf(now.scene)
    entry.laterRoads = scenes.dropFirst().map { ($0.at,roadOf($0.scene)) }
    return entry
  }
  /// This entry, and one for every later time at which its texts or its road change.
  var timeline: Timeline<Entry> {
    let texts = later.sorted { $0.at < $1.at }
    let roads = laterRoads.sorted { $0.at < $1.at }
    let times = Set(texts.map { $0.at } + roads.map { $0.at }).sorted()
    let changes = times.map { (at: Double) -> Entry in
      var entry = self
      entry.date = Date(timeIntervalSince1970:at)
      if let texts = texts.last(where:{ $0.at <= at }) {
        entry.stamp = texts.stamp
        entry.updated = texts.updated
        entry.line = texts.line ?? texts.updated
        entry.label = texts.label
      }
      if let next = roads.last(where:{ $0.at <= at }) { entry.road = next.road }
      return entry
    }
    // The app may not have run since the last of these times.
    let now = Date()
    var current = changes.last { $0.date <= now } ?? self
    current.date = now
    return Timeline(entries:[current] + changes.filter { $0.date > now },
                    policy:.after(now.addingTimeInterval(SkyLoader.fresh)))
  }
}

extension WidgetFamily {
  /// The lock screen widgets show no road.
  var hasRoad: Bool { self == .systemSmall || self == .systemMedium }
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
          fraction:0.59,percent:Words.pick("%59","59%"),car:UIImage(named:"sedan"),road:Road(scene:"sunset",drawn:true,mirrored:false),line:Words.pick("Güncelleme 08:40","Updated 08:40"))
  }
  func snapshot(for configuration: PickVehicle, in context: Context) async -> Entry {
    let entry = read(configuration)
    return context.isPreview && Vehicle.all().isEmpty ? placeholder(in:context) : entry
  }
  func timeline(for configuration: PickVehicle, in context: Context) async -> Timeline<Entry> {
    let entry = read(configuration)
    return await (context.family.hasRoad ? entry.followingSky() : entry).timeline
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
  func readVehicle(_ id:String, name:String?) -> Entry {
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
    let drawn = car == nil
    if drawn, let body = d["body"], !body.isEmpty {
      car = UIImage(named:body)
    }
    let picture = car.map(CarPicture.init)
    var entry = Entry(name:d["name"] ?? "Benzin", range:d["range"] ?? "",
                 last:d["last"] ?? "", fraction:Double(d["fraction"] ?? ""),percent:d["percent"] ?? "",
                 low:d["low"] == "yes",car:picture?.image,road:Road(scene:d["scene"],drawn:drawn,mirrored:picture?.mirrored ?? false),stamp:d["stamp"] ?? "",updated:d["updated"] ?? "",
                 line:d["line"] ?? d["updated"] ?? "",showsName:Vehicle.all().count > 1,
                 label:d["label"] ?? "",later:(d["later"]?.data(using:.utf8)).flatMap { try? JSONDecoder().decode([LaterTexts].self,from:$0) } ?? [],vehicle:id)
    let roads = (d["roads"]?.data(using:.utf8)).flatMap { try? JSONDecoder().decode([LaterRoad].self,from:$0) } ?? []
    let mirrored = picture?.mirrored ?? false
    entry.roadOf = { Road(scene:$0,drawn:drawn,mirrored:mirrored) }
    entry.laterRoads = roads.map { ($0.at, entry.roadOf($0.scene)) }
    // A car whose level is known has a fraction.
    entry.levelUnknown = !(d["body"] ?? "").isEmpty && (d["fraction"] ?? "").isEmpty
    return entry
  }
}

/// How full the tank is, as a thin line.
private struct LevelLine: View {
  let level: Double
  let colors: [Color]
  let track: Color
  var body: some View {
    GeometryReader { box in
      ZStack(alignment:.leading) {
        Capsule().fill(track)
        // Never shorter than it is high, or it would lose its round ends.
        if level > 0 {
          Capsule().fill(LinearGradient(colors:colors,startPoint:.leading,endPoint:.trailing))
            .frame(width:max(box.size.height,box.size.width * min(1,level))).widgetAccentable()
        }
      }
    }
  }
}

/// The car on the road of the app's main screen, with the range. It fills the widget to its edges.
struct FuelView: View {
  @Environment(\.widgetRenderingMode) var mode
  @Environment(\.showsWidgetContainerBackground) var showsBackground
  let entry: Entry
  let small: Bool
  let dark: Bool

  private func rgb(_ red: Double, _ green: Double, _ blue: Double) -> Color {
    Color(red:red/255,green:green/255,blue:blue/255)
  }
  /// On a road the texts are white in both themes, and also where iOS takes the background away.
  private var bright: Bool { dark || entry.road != nil || !showsBackground }
  private var ink: Color { entry.road != nil ? .white : bright ? rgb(241,245,250) : rgb(18,26,36) }
  private var muted: Color { entry.road != nil ? .white.opacity(0.85) : bright ? rgb(163,176,193) : rgb(78,92,109) }
  private var amber: Color { entry.road != nil ? rgb(255,192,97) : bright ? rgb(245,171,61) : rgb(168,90,0) }

  /// `unit` is a point of a 170 points high widget: the smaller iPhones' widgets shrink as a whole.
  @ViewBuilder private func car(_ unit: CGFloat) -> some View {
    if let image = entry.car {
      let width = (small ? 146 : 196) * unit
      let picture = Image(uiImage:image).resizable()
      let onRoad = entry.road != nil && showsBackground
      Group {
        if #available(iOS 18.0, *) { picture.widgetAccentedRenderingMode(.accentedDesaturated).scaledToFit() }
        else { picture.scaledToFit() }
      }
      .background {
        // The wet road mirrors the car. The small widget has its fuel line there.
        if !small, onRoad, mode == .fullColor, ["rain","overcast"].contains(entry.road?.scene) {
          GeometryReader { box in
            picture.frame(width:box.size.width,height:box.size.height).scaleEffect(x:1,y:-1)
              .mask(LinearGradient(colors:[.black,.clear],startPoint:.top,endPoint:.bottom))
              .opacity(0.3).offset(y:box.size.height * 0.93)
          }
        }
      }
      .colorMultiply(mode == .fullColor && onRoad ? entry.road?.tone ?? .white : .white)
      .frame(width:width,height:(small ? 60 : 88) * unit,alignment:.bottom)
      .background(alignment:.bottom) {
        if onRoad {
          // Dark right under the wheels, or the car seems to float.
          EllipticalGradient(stops:[.init(color:.black.opacity(0.85),location:0),
                                    .init(color:.black.opacity(0.8),location:0.7),
                                    .init(color:.black.opacity(0),location:1)])
            .frame(width:width,height:18 * unit).offset(y:3 * unit)
        }
      }
      // The wheels stand on the road of the pictures.
      .padding(.bottom,(small ? 33 : 18) * unit).padding(.trailing,(small ? 12 : 10) * unit)
    }
  }
  /// The app's "~" reads like a minus sign on the road, so a word above the number says it instead.
  private func range(_ unit: CGFloat) -> some View {
    let digits = entry.range.replacingOccurrences(of:" km",with:"").replacingOccurrences(of:"~",with:"")
    // From 1.000 km the range has a dot and five characters.
    let size: CGFloat = digits.count > 4 ? (small ? 27 : 28) : small ? 32 : 36
    return HStack(spacing:6 * unit) {
      Text(digits).monospacedDigit()
      Text("km")
    }.font(.system(size:size * unit,weight:.semibold)).fixedSize().foregroundStyle(entry.low ? amber : ink)
  }
  private func note(_ text: String, _ unit: CGFloat) -> some View {
    Text(text).font(.system(size:13 * unit)).foregroundStyle(muted).lineLimit(1).minimumScaleFactor(0.7)
  }
  private var about: String { Words.pick("Yaklaşık","About") }
  /// The small widget has one line above the range: low fuel, a location problem or a time that isn't
  /// today's come before "about".
  private var smallNote: String {
    if entry.low && !entry.line.isEmpty { return entry.line }
    return entry.stamp.contains(where:\.isLetter) ? entry.stamp : about
  }
  private func message(_ unit: CGFloat) -> some View {
    Text(entry.levelUnknown ? Words.pick("Yakıt seviyesi bilinmiyor","Fuel level unknown") : entry.range)
      .font(.system(size:(small ? 13 : 15) * unit,weight:.medium)).lineLimit(2)
      .fixedSize(horizontal:false,vertical:true)
  }
  /// Low fuel is named beside the time, as on the lock screen.
  private func updated(_ unit: CGFloat) -> some View {
    Text(entry.low && !entry.line.isEmpty ? entry.line : entry.updated)
      .font(.system(size:12 * unit)).foregroundStyle(muted).lineLimit(1).minimumScaleFactor(0.7)
  }
  private func tank(_ level: Double, _ unit: CGFloat) -> some View {
    HStack(spacing:8 * unit) {
      LevelLine(level:level,
                colors:entry.low ? [rgb(217,122,6),rgb(255,192,97)] : [rgb(47,143,245),rgb(127,216,255)],
                track:ink.opacity(0.28))
        .frame(maxWidth:small ? .infinity : 92 * unit).frame(height:7 * unit)
      Text(entry.percent).font(.system(size:14 * unit,weight:.bold)).monospacedDigit().fixedSize()
    }
  }
  private func texts(_ unit: CGFloat) -> some View {
    VStack(alignment:.leading,spacing:0) {
      if small {
        if let level = entry.fraction {
          note(smallNote,unit)
          range(unit)
          Spacer(minLength:0)
          tank(level,unit)
        } else {
          message(unit)
          Spacer(minLength:0)
        }
      } else {
        Text(entry.name).font(.system(size:15 * unit,weight:.semibold)).lineLimit(1)
        if let level = entry.fraction {
          updated(unit).padding(.top,1 * unit)
          Spacer(minLength:0)
          note(about,unit)
          range(unit)
          tank(level,unit).padding(.top,3 * unit)
        } else {
          Spacer(minLength:0)
          message(unit).frame(maxWidth:(entry.car == nil ? 330 : 140) * unit,alignment:.leading)
        }
      }
    }
    .padding(.horizontal,16 * unit).padding(.top,(small ? 11 : 15) * unit)
    .padding(.bottom,(small ? 10 : 14) * unit)
    .frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.topLeading)
  }
  var body: some View {
    GeometryReader { box in
      let unit = min(box.size.height / 170,box.size.width / (small ? 170 : 364))
      ZStack(alignment:.bottomTrailing) {
        car(unit)
        // In front of the car, but behind the texts.
        if let near = entry.road?.falling(small:small), showsBackground, mode == .fullColor {
          Image(uiImage:near).resizable().scaledToFill()
            .frame(width:box.size.width,height:box.size.height).clipped()
        }
        texts(unit)
      }.frame(width:box.size.width,height:box.size.height,alignment:.bottomTrailing)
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
  /// The widgets turn these off for the road. The lock screen ones keep them.
  @Environment(\.widgetContentMargins) var margins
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
    if accessory { LockFuelView(entry:entry).padding(margins) }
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
      else if let road = entry.road?.picture(small:family == .systemSmall) {
        Image(uiImage:road).resizable().scaledToFill()
      }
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
      .contentMarginsDisabled()
  }
}

struct SecondWidget: Widget {
  var body: some WidgetConfiguration {
    AppIntentConfiguration(kind:"SecondFuelWidget",intent:PickVehicle.self,provider:Provider(fallbackIndex:1)) { entry in
      WidgetContent(entry:entry)
    }.configurationDisplayName("İkinci aracım").description("İkinci aracı gösterir. Düzenle ile istediğin aracı seçebilirsin.")
      .supportedFamilies([.systemSmall,.systemMedium,.accessoryCircular,.accessoryRectangular,.accessoryInline])
      .contentMarginsDisabled()
  }
}
struct ActiveProvider: TimelineProvider {
  func placeholder(in context:Context) -> Entry { Provider().placeholder(in:context) }
  func getSnapshot(in context:Context,completion:@escaping (Entry)->Void) { completion(entry()) }
  func getTimeline(in context:Context,completion:@escaping (Timeline<Entry>)->Void) {
    let entry = entry()
    Task { completion(await (context.family.hasRoad ? entry.followingSky() : entry).timeline) }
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
      .contentMarginsDisabled()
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
  var body: some Widget { CarWidget(); SecondWidget(); ActiveWidget(); DriveActivity() }
}
