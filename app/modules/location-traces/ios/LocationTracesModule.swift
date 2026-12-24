import ExpoModulesCore
import SQLite3
import TSLocationManager

/// The location library empties its tables, but the text of old positions stays in the freed pages
/// of its databases, and it keeps the distance driven and a few positions in the app's settings.
/// The folder and the keys are the library's own names, which it may change without notice. So its
/// version is fixed in package.json: check these names with every update.
public class LocationTracesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LocationTraces")

    AsyncFunction("remove") {
      // Zeroes the distance in the library's memory too, so it isn't written back. Unlike
      // setOdometer(0), this asks for no new position.
      TSOdometer.sharedInstance().resetOdometerState()
      // Tracking is stopped, so the library doesn't write these again until it has a new position.
      for key in ["TSOdometer:lastLocation", "TSOdometer:filter", "TSTrackingService:stationaryLocation"] {
        UserDefaults.standard.removeObject(forKey: key)
      }
      try compactLibraryDatabases()
    }
  }
}

/// Compacts every database in the library's folder. A missing folder means there is nothing to do.
private func compactLibraryDatabases() throws {
  let support = try FileManager.default.url(
    for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: false)
  let folder = support.appendingPathComponent("TSLocationManager", isDirectory: true)
  guard FileManager.default.fileExists(atPath: folder.path) else { return }

  let header = Data("SQLite format 3\0".utf8)
  for file in try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil) {
    let handle = try FileHandle(forReadingFrom: file)
    let start = try handle.read(upToCount: header.count)
    try handle.close()
    if start == header { try compact(file) }
  }
}

/// Rewrites a database, then empties its write-ahead log if it has one. The library's own
/// connection stays open, so the file is never replaced, and we wait while the library writes.
private func compact(_ file: URL) throws {
  var database: OpaquePointer?
  defer { sqlite3_close(database) }
  func check(_ code: Int32) throws {
    guard code == SQLITE_OK else {
      throw Exception(
        name: "LocationTracesException",
        description: "\(file.lastPathComponent): \(String(cString: sqlite3_errmsg(database)))")
    }
  }
  try check(sqlite3_open_v2(file.path, &database, SQLITE_OPEN_READWRITE, nil))
  try check(sqlite3_busy_timeout(database, 5000))
  try check(sqlite3_exec(database, "VACUUM", nil, nil, nil))
  // Fails with "busy" while the log is still in use. Does nothing without a write-ahead log.
  try check(sqlite3_wal_checkpoint_v2(database, nil, SQLITE_CHECKPOINT_TRUNCATE, nil, nil))
}
