import SwiftUI
import AVFoundation

/// The colour behind the web page (matches theme-color in index.html), so launch never flashes white.
let pulseBackground = UIColor(red: 9 / 255, green: 13 / 255, blue: 18 / 255, alpha: 1)

@main
struct PulseApp: App {
    init() {
        // Game sounds play alongside your own music (Spotify etc.) instead of stopping it,
        // and follow the silent switch like any other game.
        try? AVAudioSession.sharedInstance().setCategory(.ambient, options: [.mixWithOthers])
    }

    var body: some Scene {
        WindowGroup {
            PulseWebView()
                .ignoresSafeArea()
                .background(Color(pulseBackground).ignoresSafeArea())
                .preferredColorScheme(.dark)
                .statusBarHidden(false)
        }
    }
}
