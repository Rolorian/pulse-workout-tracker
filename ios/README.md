# Pulse for iOS

A real iPhone app for Pulse, built on Windows with [xtool](https://github.com/xtool-org/xtool). No Mac and no paid Apple Developer account needed.

The app is a small native shell (Swift) around the same web app that's in the folder above, so every feature you add to the web app comes to the iPhone app too. The native shell adds:

- **Real haptics** from the Taptic Engine, using the vibration patterns the web app already uses
- **The iOS share sheet** for backups, CSV exports, progress cards and friend codes (Save to Files, AirDrop, Messages…)
- **A safety copy of your save** in the app's own files. If iOS ever clears the web storage, Pulse puts your save back the next time it opens.
- Native alert and confirm pop-ups, outside links opening in Safari, sounds that play over your music, and no Safari address bar or Add-to-Home-Screen step

Everything stays on your phone. The only network request is still the optional weather lookup (Open-Meteo).

## One-time setup (Windows 11 + WSL)

1. **Install WSL with Ubuntu.** In PowerShell as admin: `wsl --install -d Ubuntu`, then restart.
2. **Install xtool** (in the Ubuntu terminal). Follow the [Linux install guide](https://xtool.sh/documentation/xtooldocs/installation-linux): it installs the Swift 6.4 toolchain and `usbmuxd`, then xtool:
   ```bash
   curl -fL "https://github.com/xtool-org/xtool/releases/latest/download/xtool-$(uname -m).AppImage" -o xtool
   chmod +x xtool && sudo mv xtool /usr/local/bin/
   ```
3. **Get Xcode.xip.** Download the Xcode version the guide names (27.1 right now) from [developer.apple.com/download/all](https://developer.apple.com/download/all/?q=Xcode) with your Apple ID (it's free). xtool only takes the iOS SDK from it.
4. **Run `xtool setup`.** Sign in with your Apple ID (a free one works) and give it the path to Xcode.xip, e.g. `/mnt/c/Users/murta/Downloads/Xcode_27.1.xip`.
5. **Connect your iPhone to WSL.** Plug it in by USB and share it into WSL with [usbipd-win](https://learn.microsoft.com/windows/wsl/connect-usb) (`usbipd list`, `usbipd bind`, `usbipd attach --wsl`), then tap **Trust** on the phone. The guide in step 2 covers this.
6. **On the iPhone,** turn on Settings → Privacy & Security → **Developer Mode** (it restarts).

## Build and install

```bash
git clone https://github.com/Rolorian/pulse-workout-tracker
cd pulse-workout-tracker/ios
./run.sh
```

`run.sh` copies the web app into `ios/Web` and runs `xtool dev`, which builds, signs and installs Pulse on your phone. The first build takes a few minutes; later builds are faster.

The first time it opens, iOS may say the developer isn't trusted. Go to Settings → General → **VPN & Device Management**, tap your Apple ID, then **Trust**.

## Bring your existing data over

The home-screen PWA and the app keep separate storage, so move your save across once:

1. In the **old Pulse** (home-screen icon): Settings → **📲 Move to a new phone** → Save to Files.
2. In the **new Pulse app**: Settings → **Import Data** → choose that file.

Once your save is in the app, you can delete the old home-screen icon.

## Good to know

- **Free Apple ID: re-sign every 7 days.** Apple makes apps signed with a free account stop opening after 7 days. Plug in and run `./run.sh` again. Your data is kept because it installs over the top. A paid developer account ($99/year) makes this one year instead.
- A free account can have at most 3 of your own apps installed at once.
- After you change the web app, run `./run.sh` again to put the changes on your phone. (The GitHub Pages version still updates on its own as before.)
- `.github/workflows/ios.yml` checks that the Swift code still compiles on every change under `ios/`.

## Files

| File | What it does |
|---|---|
| `Package.swift`, `xtool.yml` | The xtool/SwiftPM project: bundle ID, icon, Info.plist, and the bundled `Web` folder |
| `Info.plist` | App name, dark mode, portrait only, and the location prompt text for weather |
| `Sources/Pulse/PulseApp.swift` | App entry point and audio setup |
| `Sources/Pulse/PulseWebView.swift` | The web view, links, pop-ups, share sheet and haptics |
| `Sources/Pulse/AppSchemeHandler.swift` | Serves the bundled files at `pulse://app/` so storage and audio work like the website |
| `Sources/Pulse/NativeBridge.swift` | JavaScript glue injected before the app loads |
| `Sources/Pulse/SaveMirror.swift` | The native safety copy of your save |
| `Resources/AppIcon.png` | 1024×1024 app icon made from the existing Pulse icon |
| `sync-web.sh`, `run.sh` | Copy the web app in; copy and build/install in one go |
