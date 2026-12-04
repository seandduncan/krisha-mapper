import SafariServices
import SwiftUI
import UIKit
import WebKit

/// Hosts the game (bundled HTML/JS in the "web" folder) in a WKWebView and bridges the
/// few things the web page can't do well on its own: durable storage, haptics, opening
/// Wikipedia in an in-app Safari view, and pausing when the app goes to the background.
struct GameView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> GameViewController { GameViewController() }
    func updateUIViewController(_ controller: GameViewController, context: Context) {}
}

final class GameViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, SFSafariViewControllerDelegate {
    private var webView: WKWebView!
    private let defaults = UserDefaults.standard
    /// Keys the game may store. "save" = progress, best times, settings; "wiki" = offline Wikipedia summaries.
    private let storeKeys: Set<String> = ["save", "wiki"]
    /// Keys kept in a file instead of UserDefaults: the Wikipedia cache grows to megabytes, and UserDefaults
    /// loads its whole plist into memory at launch and rewrites it on every change.
    private let fileKeys: Set<String> = ["wiki"]
    /// File writes happen off the main thread, one at a time and in order (the last write wins).
    private let fileQueue = DispatchQueue(label: "km.store.files", qos: .utility)

    /// Application Support/KrishaMapper/<key>.json (the folder is created on first use; it is backed up with the
    /// rest of the app's data and is not visible in the Files app).
    private func storeURL(_ key: String) -> URL? {
        guard let base = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                                      appropriateFor: nil, create: true) else { return nil }
        let dir = base.appendingPathComponent("KrishaMapper", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent(key + ".json")
    }

    /// One-time move of keys that used to live in UserDefaults into their files. The old value is removed only
    /// after the file is written, so an interrupted first launch loses nothing.
    private func migrateFileKeys() {
        for key in fileKeys {
            guard let old = defaults.string(forKey: "km." + key), let url = storeURL(key) else { continue }
            if !FileManager.default.fileExists(atPath: url.path) {
                do { try Data(old.utf8).write(to: url, options: .atomic) } catch { continue }
            }
            defaults.removeObject(forKey: "km." + key)
        }
    }

    private func readStored(_ key: String) -> String? {
        if fileKeys.contains(key) {
            guard let url = storeURL(key), let data = try? Data(contentsOf: url) else { return nil }
            return String(data: data, encoding: .utf8)
        }
        return defaults.string(forKey: "km." + key)
    }

    private func writeStored(_ key: String, _ value: String) {
        if fileKeys.contains(key) {
            guard let url = storeURL(key) else { return }
            let data = Data(value.utf8)
            // the page flushes its cache when the app goes to the background: ask iOS for the few moments the write needs
            var task = UIBackgroundTaskIdentifier.invalid
            task = UIApplication.shared.beginBackgroundTask(withName: "km.store." + key) {
                UIApplication.shared.endBackgroundTask(task); task = .invalid
            }
            fileQueue.async {
                try? data.write(to: url, options: .atomic)
                DispatchQueue.main.async { if task != .invalid { UIApplication.shared.endBackgroundTask(task); task = .invalid } }
            }
        } else {
            defaults.set(value, forKey: "km." + key)
        }
    }

    /// The saved data handed to the page before it starts (read fresh each time, so a reload sees the latest).
    private func makeKVScript() -> WKUserScript {
        fileQueue.sync {}   // a write still queued from before a reload lands first
        var stored: [String: String] = [:]
        for key in storeKeys {
            if let value = readStored(key) { stored[key] = value }
        }
        let json = (try? JSONSerialization.data(withJSONObject: stored)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
        return WKUserScript(source: "window.__KM_KV = \(json);", injectionTime: .atDocumentStart, forMainFrameOnly: true)
    }

    override func loadView() {
        migrateFileKeys()
        let contentController = WKUserContentController()
        contentController.addUserScript(makeKVScript())
        for name in ["kv", "haptic", "open", "export"] {
            contentController.add(WeakMessageHandler(self), name: name)
        }

        let config = WKWebViewConfiguration()
        config.userContentController = contentController
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        webView = WKWebView(frame: .zero, configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 5 / 255, green: 10 / 255, blue: 20 / 255, alpha: 1)
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsLinkPreview = false
        webView.navigationDelegate = self
        #if DEBUG
        if #available(iOS 16.4, *) { webView.isInspectable = true }   // Safari Web Inspector: development builds only
        #endif
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        if let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") {
            webView.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(pauseGame), name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(pauseGame), name: UIApplication.didEnterBackgroundNotification, object: nil)
        tap.prepare(); notify.prepare()
        // backups shared in an earlier run that never got cleaned up (the app was killed with the sheet open)
        try? FileManager.default.removeItem(at: exportDir)
    }

    /// One long-lived generator each, prepared ahead of time, so key taps feel instant.
    private let tap = UIImpactFeedbackGenerator(style: .light)
    private let notify = UINotificationFeedbackGenerator()

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    /// Called when the phone locks, the app is switched away from, or a call comes in.
    @objc private func pauseGame() {
        webView.evaluateJavaScript("window.KM && window.KM.pause()", completionHandler: nil)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        switch message.name {
        case "kv":
            guard let body = message.body as? [String: Any],
                  let key = body["k"] as? String, storeKeys.contains(key),
                  let value = body["v"] as? String else { return }
            writeStored(key, value)
        case "haptic":
            switch message.body as? String {
            case "success": notify.notificationOccurred(.success); notify.prepare()
            case "error": notify.notificationOccurred(.error); notify.prepare()
            default: tap.impactOccurred(); tap.prepare()  // kept warm: a fresh generator per key adds delay
            }
        case "open":
            guard let text = message.body as? String, let url = URL(string: text),
                  ["https", "http"].contains(url.scheme?.lowercased() ?? "") else { return }
            guard presentedViewController == nil else { return }
            presentSafari(url)
        case "export":
            // the backup file: offered through the share sheet ("Save to Files"). If a sheet or Safari view is already
            // up, the newest request waits and opens as soon as that one is closed, instead of being dropped.
            guard let body = message.body as? [String: Any], let name = body["name"] as? String,
                  let text = body["text"] as? String else { return }
            pendingExport = (name: name, text: text)
            presentPendingExport()
        default:
            break
        }
    }

    // MARK: backups

    private var pendingExport: (name: String, text: String)?
    /// Backups are written here and deleted when the share sheet closes (and at the next launch, just in case).
    private var exportDir: URL { FileManager.default.temporaryDirectory.appendingPathComponent("exports", isDirectory: true) }

    private func presentPendingExport() {
        guard let job = pendingExport else { return }
        guard presentedViewController == nil, viewIfLoaded?.window != nil else {
            // something is on screen: tell the page it is queued (no-op if the page has no handler)
            webView.evaluateJavaScript("window.KM && window.KM.exportQueued && window.KM.exportQueued()", completionHandler: nil)
            return
        }
        pendingExport = nil
        let safe = job.name.replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: ":", with: "-")
        let dir = exportDir
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appendingPathComponent(safe.isEmpty ? "krisha-mapper-backup.json" : safe)
        do { try job.text.write(to: url, atomically: true, encoding: .utf8) } catch { return }
        let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        share.popoverPresentationController?.sourceView = view
        share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        share.completionWithItemsHandler = { [weak self] _, _, _, _ in
            try? FileManager.default.removeItem(at: url)   // the share target has its own copy by now
            // the sheet is still finishing its dismissal: try the next queued backup once it is gone
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self?.presentPendingExport() }
        }
        present(share, animated: true)
    }

    private func presentSafari(_ url: URL) {
        let safari = SFSafariViewController(url: url)
        safari.delegate = self
        present(safari, animated: true)
    }

    /// Closing a Wikipedia page lets a backup that was asked for meanwhile open.
    func safariViewControllerDidFinish(_ controller: SFSafariViewController) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in self?.presentPendingExport() }
    }

    /// Keep the game in place: any web link opens in an in-app Safari view instead.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if #available(iOS 14.5, *), action.shouldPerformDownload { decisionHandler(.cancel); return }
        if let scheme = action.request.url?.scheme?.lowercased(), ["blob", "data"].contains(scheme) { decisionHandler(.cancel); return }
        if let url = action.request.url, ["https", "http"].contains(url.scheme?.lowercased() ?? "") {
            if presentedViewController == nil { presentSafari(url) }
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    /// iOS can end the page's process while the app is in the background (memory pressure): reload it,
    /// handing over the latest saved progress rather than the copy from when the app was opened.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        let cc = webView.configuration.userContentController
        cc.removeAllUserScripts()
        cc.addUserScript(makeKVScript())
        webView.reload()
    }
}

/// Avoids a retain cycle between WKUserContentController and the view controller.
final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}
