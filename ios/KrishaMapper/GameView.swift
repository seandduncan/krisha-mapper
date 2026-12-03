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

final class GameViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private var webView: WKWebView!
    private let defaults = UserDefaults.standard
    /// Keys the game may store. "save" = progress, best times, settings; "wiki" = offline Wikipedia summaries.
    private let storeKeys: Set<String> = ["save", "wiki"]

    override func loadView() {
        let contentController = WKUserContentController()
        var stored: [String: String] = [:]
        for key in storeKeys {
            if let value = defaults.string(forKey: "km." + key) { stored[key] = value }
        }
        let json = (try? JSONSerialization.data(withJSONObject: stored)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
        contentController.addUserScript(WKUserScript(source: "window.__KM_KV = \(json);",
                                                     injectionTime: .atDocumentStart, forMainFrameOnly: true))
        for name in ["kv", "haptic", "open"] {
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
        if #available(iOS 16.4, *) { webView.isInspectable = true }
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
            defaults.set(value, forKey: "km." + key)
        case "haptic":
            switch message.body as? String {
            case "success": notify.notificationOccurred(.success); notify.prepare()
            case "error": notify.notificationOccurred(.error); notify.prepare()
            default: tap.impactOccurred(); tap.prepare()  // kept warm: a fresh generator per key adds delay
            }
        case "open":
            guard let text = message.body as? String, let url = URL(string: text),
                  ["https", "http"].contains(url.scheme?.lowercased() ?? "") else { return }
            present(SFSafariViewController(url: url), animated: true)
        default:
            break
        }
    }

    /// Keep the game in place: any web link opens in an in-app Safari view instead.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = action.request.url, ["https", "http"].contains(url.scheme?.lowercased() ?? "") {
            present(SFSafariViewController(url: url), animated: true)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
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
