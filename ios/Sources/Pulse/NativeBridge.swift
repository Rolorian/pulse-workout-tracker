import Foundation

/// JavaScript injected before the page's own scripts. It fills the gaps between
/// Safari-on-the-home-screen and an app: real haptics, the share sheet for saving
/// backups/images, and a native copy of your save so it can't be lost.
enum NativeBridge {
    static let script = #"""
    (function () {
      if (window.__pulseNative) return;
      window.__pulseNative = true;
      window.PULSE_NATIVE = { platform: 'ios' };
      // The app is always "installed": hide the Add-to-Home-Screen hint.
      try { Object.defineProperty(navigator, 'standalone', { get: function () { return true; }, configurable: true }); } catch (e) {}
      var H = window.webkit && window.webkit.messageHandlers;
      if (!H) return;

      // ---- Haptics: the app's vibration patterns drive the iPhone's Taptic Engine
      try {
        navigator.vibrate = function (p) {
          try { H.pulseHaptic.postMessage(Array.isArray(p) ? p : [p]); } catch (e) {}
          return true;
        };
      } catch (e) {}

      // ---- Share sheet (also used for "downloads", which iOS apps don't have)
      var toB64 = function (blob) {
        return new Promise(function (res, rej) {
          var r = new FileReader();
          r.onload = function () { res(String(r.result).split(',')[1] || ''); };
          r.onerror = rej;
          r.readAsDataURL(blob);
        });
      };
      var pack = function (files) {
        return Promise.all(Array.prototype.map.call(files || [], function (f) {
          return toB64(f).then(function (d) { return { name: f.name || 'pulse-file', type: f.type || '', data: d }; });
        }));
      };
      try {
        navigator.canShare = function (d) { return !!d && !!(d.text || d.url || d.title || (d.files && d.files.length)); };
        navigator.share = function (d) {
          d = d || {};
          return pack(d.files).then(function (files) {
            return H.pulseShare.postMessage({ title: String(d.title || ''), text: String(d.text || ''), url: d.url ? String(d.url) : '', files: files });
          }).then(function (r) {
            if (r !== 'ok') throw new DOMException('Share cancelled', 'AbortError');
          });
        };
      } catch (e) {}

      // Remember blobs behind object URLs, because the app revokes them right after click().
      var blobs = new Map();
      var create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL);
      URL.createObjectURL = function (o) { var u = create(o); if (o instanceof Blob) blobs.set(u, o); return u; };
      URL.revokeObjectURL = function (u) { setTimeout(function () { blobs.delete(u); revoke(u); }, 30000); };

      var saveLink = function (a) {
        var href = a.href || '', name = a.getAttribute('download') || 'pulse-file';
        var got = blobs.has(href) ? Promise.resolve(blobs.get(href)) : fetch(href).then(function (r) { return r.blob(); });
        got.then(function (b) {
          return navigator.share({ files: [new File([b], name, { type: b.type || 'application/octet-stream' })] });
        }).catch(function () {});
      };
      var isSaveLink = function (a) { return a && a.hasAttribute && a.hasAttribute('download') && /^(blob:|data:)/.test(a.href || ''); };
      var click = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (isSaveLink(this)) { saveLink(this); return; }
        return click.call(this);
      };
      document.addEventListener('click', function (e) {
        var a = e.target && e.target.closest && e.target.closest('a[download]');
        if (isSaveLink(a)) { e.preventDefault(); saveLink(a); }
      }, true);

      // ---- Native copy of the save (restored automatically if iOS ever wipes web storage)
      var snap = function () {
        try {
          var o = {};
          for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); o[k] = localStorage.getItem(k); }
          H.pulseSave.postMessage(JSON.stringify(o));
        } catch (e) {}
      };
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') snap(); });
      window.addEventListener('pagehide', snap);
      setInterval(snap, 300000);
      setTimeout(snap, 15000);
      // "Delete all data" must also clear the native copy, or it would come back.
      var clear = Storage.prototype.clear;
      Storage.prototype.clear = function () { var r = clear.apply(this, arguments); setTimeout(snap, 0); return r; };
    })();
    """#

    /// Puts the native copy back before the page loads, but only when web storage is empty.
    static func restoreScript(savedJSON: String?) -> String {
        guard let json = savedJSON, json.count > 2 else { return "" }
        return """
        (function () {
          try {
            if (localStorage.length === 0) {
              var d = \(json);
              for (var k in d) { if (typeof d[k] === 'string') localStorage.setItem(k, d[k]); }
              window.__pulseRestored = Object.keys(d).length;
            }
          } catch (e) {}
        })();

        """
    }
}
