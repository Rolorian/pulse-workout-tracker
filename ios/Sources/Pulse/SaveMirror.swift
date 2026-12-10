import Foundation

/// Keeps a copy of the web app's localStorage in the app's own files
/// (Application Support, included in iCloud/iTunes device backups).
enum SaveMirror {
    private static let queue = DispatchQueue(label: "pulse.save-mirror", qos: .utility)

    private static var fileURL: URL {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Pulse", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("save-mirror.json")
    }

    /// The last saved copy, only if it is a valid JSON object.
    static func load() -> String? {
        guard let data = try? Data(contentsOf: fileURL),
              (try? JSONSerialization.jsonObject(with: data)) is [String: Any],
              let text = String(data: data, encoding: .utf8) else { return nil }
        return text
    }

    static func save(_ json: String) {
        queue.async {
            guard let data = json.data(using: .utf8),
                  (try? JSONSerialization.jsonObject(with: data)) is [String: Any] else { return }
            try? data.write(to: fileURL, options: [.atomic])
        }
    }
}
