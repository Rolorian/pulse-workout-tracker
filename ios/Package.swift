// swift-tools-version: 6.0
// Pulse for iOS: a native app shell around the Pulse web app in the folder above.
// Built with xtool (https://github.com/xtool-org/xtool). See ios/README.md.
import PackageDescription

let package = Package(
    name: "Pulse",
    platforms: [
        .iOS(.v17),
        .macOS(.v14),
    ],
    products: [
        // xtool builds the single library product as the app.
        .library(name: "Pulse", targets: ["Pulse"]),
    ],
    targets: [
        .target(
            name: "Pulse",
            swiftSettings: [.swiftLanguageMode(.v5)]
        ),
    ]
)
