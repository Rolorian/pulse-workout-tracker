import SwiftUI
import UIKit
import WebKit

struct PulseWebView: UIViewRepresentable {
    func makeCoordinator() -> WebController { WebController() }
    func makeUIView(context: Context) -> WKWebView { context.coordinator.makeWebView() }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

@MainActor
final class WebController: NSObject, WKNavigationDelegate, WKUIDelegate,
    WKScriptMessageHandler, WKScriptMessageHandlerWithReply {

    private weak var webView: WKWebView?

    func makeWebView() -> WKWebView {
        let config = WKWebViewConfiguration()
        let webRoot = Bundle.main.url(forResource: "Web", withExtension: nil)
            ?? Bundle.main.bundleURL.appendingPathComponent("Web")
        config.setURLSchemeHandler(AppSchemeHandler(root: webRoot), forURLScheme: AppSchemeHandler.scheme)
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        let content = WKUserContentController()
        let boot = NativeBridge.restoreScript(savedJSON: SaveMirror.load()) + NativeBridge.script
        content.addUserScript(WKUserScript(source: boot, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        content.add(self, name: "pulseHaptic")
        content.add(self, name: "pulseSave")
        content.addScriptMessageHandler(self, contentWorld: .page, name: "pulseShare")
        config.userContentController = content

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = pulseBackground
        webView.scrollView.backgroundColor = pulseBackground
        // Let the page's own env(safe-area-inset-*) CSS handle the notch and home bar.
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false
        webView.allowsLinkPreview = false
        webView.isInspectable = true // debug from a Mac's Safari if ever needed
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.load(URLRequest(url: AppSchemeHandler.startURL))
        self.webView = webView
        return webView
    }

    // MARK: - Navigation

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url, let scheme = url.scheme?.lowercased() else {
            decisionHandler(.cancel)
            return
        }
        let mainFrame = navigationAction.targetFrame?.isMainFrame ?? true
        switch scheme {
        case AppSchemeHandler.scheme, "about":
            decisionHandler(.allow)
        case "blob", "data":
            // Never replace the app with a file; saving goes through the share sheet instead.
            decisionHandler(mainFrame ? .cancel : .allow)
        default:
            // Outside links (http, mailto, sms…) open in their own apps.
            if mainFrame {
                UIApplication.shared.open(url)
                decisionHandler(.cancel)
            } else {
                decisionHandler(.allow)
            }
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.load(URLRequest(url: AppSchemeHandler.startURL))
    }

    // MARK: - window.open, alert, confirm, prompt

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url, ["http", "https", "mailto", "sms", "tel"].contains(url.scheme?.lowercased() ?? "") {
            UIApplication.shared.open(url)
        }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(alert, orElse: completionHandler)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(alert, orElse: { completionHandler(false) })
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (String?) -> Void) {
        let alert = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        alert.addTextField { $0.text = defaultText }
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(nil) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { [weak alert] _ in
            completionHandler(alert?.textFields?.first?.text ?? "")
        })
        present(alert, orElse: { completionHandler(nil) })
    }

    // MARK: - Messages from the page

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        switch message.name {
        case "pulseHaptic":
            if let pattern = message.body as? [Any] { Haptics.play(pattern.compactMap { ($0 as? NSNumber)?.doubleValue }) }
        case "pulseSave":
            if let json = message.body as? String { SaveMirror.save(json) }
        default:
            break
        }
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.name == "pulseShare", let body = message.body as? [String: Any] else {
            replyHandler("cancel", nil)
            return
        }
        var items: [Any] = []
        var tempFiles: [URL] = []
        let files = body["files"] as? [[String: Any]] ?? []
        if !files.isEmpty {
            let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            for file in files {
                guard let b64 = file["data"] as? String, let data = Data(base64Encoded: b64) else { continue }
                let raw = (file["name"] as? String) ?? "pulse-file"
                let name = raw.replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: "\\", with: "-")
                let url = dir.appendingPathComponent(name.isEmpty ? "pulse-file" : name)
                if (try? data.write(to: url)) != nil { items.append(url); tempFiles.append(url) }
            }
        } else {
            let text = [body["text"] as? String, body["url"] as? String]
                .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: "\n")
            if !text.isEmpty { items.append(text) }
        }
        guard !items.isEmpty else {
            replyHandler("cancel", nil)
            return
        }
        let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
        sheet.completionWithItemsHandler = { _, completed, _, _ in
            replyHandler(completed ? "ok" : "cancel", nil)
            for url in tempFiles { try? FileManager.default.removeItem(at: url.deletingLastPathComponent()) }
        }
        if let pop = sheet.popoverPresentationController, let webView {
            pop.sourceView = webView
            pop.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        present(sheet, orElse: { replyHandler("cancel", nil) })
    }

    // MARK: - Helpers

    private func present(_ controller: UIViewController, orElse fallback: () -> Void) {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let scene = scenes.first { $0.activationState == .foregroundActive } ?? scenes.first
        var top = scene?.keyWindow?.rootViewController ?? scene?.windows.first?.rootViewController
        while let next = top?.presentedViewController { top = next }
        guard let top else {
            fallback()
            return
        }
        top.present(controller, animated: true)
    }
}

/// Turns the web app's vibration patterns ([on, off, on, …] in ms) into Taptic Engine taps.
@MainActor
enum Haptics {
    static func play(_ pattern: [Double]) {
        var delay = 0.0
        for (index, ms) in pattern.enumerated() {
            if index % 2 == 0, ms > 0 {
                let style: UIImpactFeedbackGenerator.FeedbackStyle = ms <= 15 ? .light : (ms <= 30 ? .medium : .heavy)
                DispatchQueue.main.asyncAfter(deadline: .now() + delay / 1000) {
                    let generator = UIImpactFeedbackGenerator(style: style)
                    generator.impactOccurred()
                }
            }
            delay += max(ms, 0)
        }
    }
}
