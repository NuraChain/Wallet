package wallet.nurachain.net

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Rect
import android.net.Uri
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.view.inputmethod.InputMethodManager
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebViewDatabase
import android.widget.FrameLayout
import androidx.activity.result.ActivityResult
import androidx.core.content.ContextCompat
import androidx.core.graphics.Insets
import androidx.core.view.DisplayCutoutCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.ScriptHandler
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject

class BrowserBridge(
    private val activity: Activity,
    private val host: WebView,
    private val askAndroid: (Array<String>, (Boolean) -> Unit) -> Unit,
    private val chooseAndroid: (Intent, (ActivityResult?) -> Unit) -> Unit
) {

    private val pages = LinkedHashMap<String, WebView>()

    private class Ask(val tab: String, val request: PermissionRequest)

    private val asks = LinkedHashMap<String, Ask>()

    // A page waiting on the system's file picker, by tab: the webview takes its answer once and once only.
    private val choosers = LinkedHashMap<String, ValueCallback<Array<Uri?>?>>()

    private var askCount = 0

    private var desktop: Boolean = false

    private var dappScript: String = ""

    private val scripts = LinkedHashMap<String, ScriptHandler>()

    // The system's own status-bar ink, captured once so leaving a site restores it exactly.
    private var systemBarInk: Boolean? = null

    companion object {
        private const val SOLE = "sole"

        /** The wallet's page card, `rounded-[1.75rem]` inside its 1px border, so the page fills its corners. */
        private const val CORNER = 27.0

        private const val DESKTOP_AGENT =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"
    }

    private val density get() = activity.resources.displayMetrics.density

    private fun px(value: Double) = (value * density).toInt()

    private fun isWeb(scheme: String?) = scheme?.lowercase() == "https" || scheme?.lowercase() == "http"

    private fun originOf(url: String?): String {
        val uri = runCatching { android.net.Uri.parse(url ?: "") }.getOrNull() ?: return ""

        val scheme = uri.scheme?.lowercase() ?: return ""

        if (!isWeb(scheme)) {
            return ""
        }

        val host = uri.host ?: return ""

        val port = uri.port
        val standard = if (scheme == "https") 443 else 80

        return if (port < 0 || port == standard) "$scheme://$host" else "$scheme://$host:$port"
    }

    private inner class Provider(private val id: String, private val view: WebView) {

        @JavascriptInterface
        fun request(payload: String) {
            activity.runOnUiThread {
                val origin = originOf(view.url)

                if (origin.isEmpty()) {
                    return@runOnUiThread
                }

                val message = JSONObject()
                    .put("label", id)
                    .put("origin", origin)
                    .put("payload", payload)

                val literal = JSONObject.quote(message.toString())

                host.evaluateJavascript("window.__nuraDappRequest && window.__nuraDappRequest($literal)", null)
            }
        }
    }

    private fun applyScript(id: String, view: WebView) {
        if (dappScript.isEmpty() || !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            return
        }

        scripts.remove(id)?.remove()

        scripts[id] = WebViewCompat.addDocumentStartJavaScript(view, dappScript, setOf("*"))
    }

    private fun publish(id: String, view: WebView, loading: Boolean, progress: Int) {
        val state = JSONObject()
            .put("id", id)
            .put("url", view.url ?: "")
            .put("title", view.title ?: "")
            .put("canBack", view.canGoBack())
            .put("canForward", view.canGoForward())
            .put("loading", loading)
            .put("progress", progress)

        host.post {
            host.evaluateJavascript("window.__nuraBrowserState && window.__nuraBrowserState($state)", null)
        }
    }

    private fun deviceOf(resource: String) = when (resource) {
        PermissionRequest.RESOURCE_AUDIO_CAPTURE -> "microphone"
        PermissionRequest.RESOURCE_VIDEO_CAPTURE -> "camera"
        else -> null
    }

    private fun permissionOf(resource: String) = when (resource) {
        PermissionRequest.RESOURCE_AUDIO_CAPTURE -> Manifest.permission.RECORD_AUDIO
        PermissionRequest.RESOURCE_VIDEO_CAPTURE -> Manifest.permission.CAMERA
        else -> null
    }

    /**
     * The origin comes from the request's frame, never from the page. WebView grants all or nothing,
     * so a request holding anything but camera or microphone is refused whole.
     */
    private fun ask(tab: String, request: PermissionRequest) {
        val origin = originOf(request.origin?.toString())
        val wanted = request.resources ?: emptyArray()
        val kinds = wanted.mapNotNull { deviceOf(it) }

        if (origin.isEmpty() || kinds.isEmpty() || kinds.size != wanted.size) {
            request.deny()

            return
        }

        askCount += 1

        val ticket = askCount.toString()

        asks[ticket] = Ask(tab, request)

        val message = JSONObject()
            .put("ticket", ticket)
            .put("label", tab)
            .put("origin", origin)
            .put("kinds", JSONArray(kinds))

        val literal = JSONObject.quote(message.toString())

        // No listener (a locked wallet) is refused now rather than left for the page to wait on.
        host.evaluateJavascript("window.__nuraPermission ? window.__nuraPermission($literal) === true : false") { taken ->
            if (taken != "true") {
                asks.remove(ticket)?.request?.deny()
            }
        }
    }

    private fun dropAsks(keep: (Ask) -> Boolean) {
        val gone = asks.filterValues { !keep(it) }

        for ((ticket, ask) in gone) {
            asks.remove(ticket)

            ask.request.deny()
        }
    }

    /**
     * A file input in a page, put to the system picker with what the page accepts. The answer is the
     * picker's result, or nothing at all if the user backs out; a tab that asks again, or goes away,
     * gets the answer still owed to it rather than leaving the page waiting.
     */
    private fun choose(tab: String, callback: ValueCallback<Array<Uri?>?>, params: WebChromeClient.FileChooserParams): Boolean {
        choosers.remove(tab)?.onReceiveValue(null)

        val intent = params.createIntent()

        if (params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) {
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        }

        choosers[tab] = callback

        chooseAndroid(intent) { result ->
            choosers.remove(tab)?.onReceiveValue(
                WebChromeClient.FileChooserParams.parseResult(result?.resultCode ?: Activity.RESULT_CANCELED, result?.data)
            )
        }

        return true
    }

    private fun applyAgent(view: WebView) {
        if (desktop) {
            view.settings.userAgentString = DESKTOP_AGENT
        } else {
            view.settings.userAgentString = WebSettings.getDefaultUserAgent(activity).replace("; wv", "")
        }

        view.settings.useWideViewPort = true
        view.settings.loadWithOverviewMode = true
    }

    private fun applyVisible(view: WebView, visible: Boolean) {
        view.visibility = if (visible) View.VISIBLE else View.GONE

        if (visible) {
            view.onResume()
        } else {
            view.onPause()
        }
    }

    private fun layout(view: WebView, x: Double, y: Double, width: Double, height: Double) {
        val params = FrameLayout.LayoutParams(px(width), px(height))

        params.leftMargin = px(x)
        params.topMargin = px(y)

        val last = view.layoutParams as? FrameLayout.LayoutParams

        view.layoutParams = params

        if (last == null || last.leftMargin != params.leftMargin || last.topMargin != params.topMargin ||
            last.width != params.width || last.height != params.height
        ) {
            ViewCompat.requestApplyInsets(view)
        }
    }

    /**
     * A tab is handed the window's insets whole, wherever it sits, and the page pads for them through
     * `env(safe-area-inset-*)`: under the wallet's toolbar a site made room for a status bar and a
     * cutout it was nowhere near. Each edge keeps only the part that reaches into the tab. Measured
     * from the layout params, since insets are dispatched before the new bounds are laid out.
     */
    private fun overlap(view: View, insets: WindowInsetsCompat): WindowInsetsCompat {
        val parent = view.parent as? View ?: return insets
        val params = view.layoutParams as? FrameLayout.LayoutParams ?: return insets
        val window = view.rootView

        if (window.width == 0 || window.height == 0) {
            return insets
        }

        val origin = IntArray(2).also { parent.getLocationInWindow(it) }

        val left = origin[0] + params.leftMargin
        val top = origin[1] + params.topMargin
        val right = window.width - (left + params.width)
        val bottom = window.height - (top + params.height)

        fun clip(edges: Insets) = Insets.of(
            (edges.left - left).coerceAtLeast(0),
            (edges.top - top).coerceAtLeast(0),
            (edges.right - right).coerceAtLeast(0),
            (edges.bottom - bottom).coerceAtLeast(0)
        )

        val builder = WindowInsetsCompat.Builder(insets)

        for (type in listOf(
            WindowInsetsCompat.Type.systemBars(),
            WindowInsetsCompat.Type.displayCutout(),
            WindowInsetsCompat.Type.tappableElement(),
            WindowInsetsCompat.Type.systemGestures(),
            WindowInsetsCompat.Type.mandatorySystemGestures()
        )) {
            builder.setInsets(type, clip(insets.getInsets(type)))
        }

        // The page reads a cutout from the cutout itself, not from its inset.
        val cutout = insets.displayCutout

        if (cutout != null) {
            val safe = clip(Insets.of(cutout.safeInsetLeft, cutout.safeInsetTop, cutout.safeInsetRight, cutout.safeInsetBottom))

            builder.setDisplayCutout(
                if (safe == Insets.NONE) null
                else DisplayCutoutCompat(Rect(safe.left, safe.top, safe.right, safe.bottom), cutout.boundingRects)
            )
        }

        return builder.build()
    }

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    private fun build(id: String): WebView {
        val view = WebView(activity)

        view.settings.javaScriptEnabled = true
        view.settings.domStorageEnabled = true
        view.settings.databaseEnabled = true
        view.settings.loadWithOverviewMode = true
        view.settings.useWideViewPort = true
        view.settings.builtInZoomControls = true
        view.settings.displayZoomControls = false
        view.settings.mediaPlaybackRequiresUserGesture = false
        view.settings.javaScriptCanOpenWindowsAutomatically = true
        applyAgent(view)

        view.settings.allowFileAccess = false
        view.settings.allowContentAccess = false
        view.settings.allowFileAccessFromFileURLs = false
        view.settings.allowUniversalAccessFromFileURLs = false
        view.settings.setGeolocationEnabled(false)

        view.setBackgroundColor(Color.WHITE)

        view.outlineProvider = object : ViewOutlineProvider() {
            override fun getOutline(target: View, outline: Outline) {
                outline.setRoundRect(0, 0, target.width, target.height, (CORNER * density).toFloat())
            }
        }
        view.clipToOutline = true

        // The wallet shows no scrollbars on a phone, so neither does a site inside it.
        view.isVerticalScrollBarEnabled = false
        view.isHorizontalScrollBarEnabled = false

        CookieManager.getInstance().setAcceptThirdPartyCookies(view, true)

        view.addJavascriptInterface(Provider(id, view), "__nuraEthereum")

        ViewCompat.setOnApplyWindowInsetsListener(view) { target, insets ->
            ViewCompat.onApplyWindowInsets(target, overlap(target, insets))
        }

        // A tap on a site never reaches the wallet's page, so a field there (the address bar) kept
        // its focus and the keyboard stayed up. Checked on the way down, before the tab takes focus.
        view.setOnTouchListener { _, event ->
            if (event.actionMasked == MotionEvent.ACTION_DOWN && host.hasFocus()) {
                dismissKeyboard()
            }

            false
        }

        applyScript(id, view)

        view.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (isWeb(request.url.scheme)) {
                    return false
                }

                // A non-web scheme (WalletConnect pairing, wallet deep link) is offered to the wallet.
                val literal = JSONObject.quote(request.url.toString())
                val tab = JSONObject.quote(id)

                host.post {
                    host.evaluateJavascript("window.__nuraDappLink && window.__nuraDappLink($literal, $tab)", null)
                }

                return true
            }

            override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
                if (dappScript.isNotEmpty() && !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                    view.evaluateJavascript(dappScript, null)
                }

                publish(id, view, true, 0)
            }

            override fun onPageFinished(view: WebView, url: String?) {
                publish(id, view, false, 100)
            }

            // A page that moves on through its own history loads nothing, so neither callback above sees it.
            override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
                publish(id, view, view.progress < 100, view.progress)
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) {
                    publish(id, view, false, 100)
                }
            }
        }

        view.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, newProgress: Int) {
                publish(id, view, newProgress < 100, newProgress)
            }

            override fun onPermissionRequest(request: PermissionRequest) {
                ask(id, request)
            }

            override fun onShowFileChooser(
                view: WebView,
                filePathCallback: ValueCallback<Array<Uri?>?>,
                fileChooserParams: WebChromeClient.FileChooserParams
            ): Boolean = choose(id, filePathCallback, fileChooserParams)

            override fun onPermissionRequestCanceled(request: PermissionRequest) {
                asks.entries.removeAll { it.value.request === request }
            }
        }

        return view
    }

    private fun dismissKeyboard() {
        host.evaluateJavascript("document.activeElement && document.activeElement.blur && document.activeElement.blur()", null)

        activity.getSystemService(InputMethodManager::class.java)?.hideSoftInputFromWindow(host.windowToken, 0)
    }

    @JavascriptInterface
    fun setBarInk(ink: String) {
        activity.runOnUiThread {
            val bars = WindowCompat.getInsetsController(activity.window, activity.window.decorView)

            val system = systemBarInk ?: bars.isAppearanceLightStatusBars.also { systemBarInk = it }

            // A light status bar, as Android names it, is one whose ink is dark.
            bars.isAppearanceLightStatusBars = when (ink) {
                "dark" -> true
                "light" -> false
                else -> system
            }
        }
    }

    @JavascriptInterface
    fun open(url: String, x: Double, y: Double, width: Double, height: Double) = openTab(SOLE, url, true, x, y, width, height)

    @JavascriptInterface
    fun setBounds(x: Double, y: Double, width: Double, height: Double) = boundsTab(SOLE, x, y, width, height)

    @JavascriptInterface
    fun close() = closeTab(SOLE)

    @JavascriptInterface
    fun setVisible(visible: Boolean) = visibleTab(SOLE, visible)

    @JavascriptInterface
    fun reload() = reloadTab(SOLE)

    @JavascriptInterface
    fun back() = backTab(SOLE)

    @JavascriptInterface
    fun forward() = forwardTab(SOLE)

    @JavascriptInterface
    fun openTab(id: String, url: String, visible: Boolean, x: Double, y: Double, width: Double, height: Double) {
        if (!isWeb(runCatching { android.net.Uri.parse(url).scheme }.getOrNull())) {
            return
        }

        activity.runOnUiThread {
            val root = activity.findViewById<ViewGroup>(android.R.id.content)
            val view = pages[id] ?: build(id).also {
                pages[id] = it
                root.addView(it)
            }

            layout(view, x, y, width, height)

            applyVisible(view, visible)

            if (view.url != url) {
                view.loadUrl(url)
            }
        }
    }

    @JavascriptInterface
    fun boundsTab(id: String, x: Double, y: Double, width: Double, height: Double) {
        activity.runOnUiThread { pages[id]?.let { layout(it, x, y, width, height) } }
    }

    @JavascriptInterface
    fun permissionReply(ticket: String, allowed: Boolean) {
        activity.runOnUiThread {
            val request = asks.remove(ticket)?.request ?: return@runOnUiThread

            if (!allowed) {
                request.deny()

                return@runOnUiThread
            }

            val grant = { request.grant(request.resources) }

            val missing = request.resources
                .mapNotNull { permissionOf(it) }
                .filter { ContextCompat.checkSelfPermission(activity, it) != PackageManager.PERMISSION_GRANTED }

            if (missing.isEmpty()) {
                grant()
            } else {
                askAndroid(missing.toTypedArray()) { granted -> if (granted) grant() else request.deny() }
            }
        }
    }

    @JavascriptInterface
    fun closeAll() {
        activity.runOnUiThread {
            scripts.clear()

            dropAsks { false }

            for (callback in choosers.values) {
                callback.onReceiveValue(null)
            }

            choosers.clear()

            for ((_, view) in pages) {
                (view.parent as? ViewGroup)?.removeView(view)

                view.stopLoading()
                view.destroy()
            }

            pages.clear()
        }
    }

    /** What every site kept goes with the wallet. Cookies, storage and cache are process-wide, so
     * the host clears them for all tabs; the tabs close first so none writes again. */
    @JavascriptInterface
    fun clearData() {
        closeAll()

        activity.runOnUiThread {
            CookieManager.getInstance().removeAllCookies(null)
            CookieManager.getInstance().flush()

            WebStorage.getInstance().deleteAllData()
            GeolocationPermissions.getInstance().clearAll()
            WebViewDatabase.getInstance(activity).clearHttpAuthUsernamePassword()

            host.clearCache(true)
        }
    }

    @JavascriptInterface
    fun closeTab(id: String) {
        activity.runOnUiThread {
            scripts.remove(id)

            dropAsks { it.tab != id }

            choosers.remove(id)?.onReceiveValue(null)

            pages.remove(id)?.let { view ->
                (view.parent as? ViewGroup)?.removeView(view)

                view.stopLoading()
                view.destroy()
            }
        }
    }

    @JavascriptInterface
    fun setDappScript(script: String) {
        activity.runOnUiThread {
            dappScript = script

            for ((id, view) in pages) {
                applyScript(id, view)
            }
        }
    }

    @JavascriptInterface
    fun dappReply(id: String, payload: String) {
        activity.runOnUiThread {
            val literal = JSONObject.quote(payload)

            pages[id]?.evaluateJavascript("window.__nuraWalletReply && window.__nuraWalletReply($literal)", null)
        }
    }

    @JavascriptInterface
    fun dappEmit(id: String, payload: String) {
        activity.runOnUiThread {
            val literal = JSONObject.quote(payload)

            pages[id]?.evaluateJavascript("window.__nuraWalletEvent && window.__nuraWalletEvent($literal)", null)
        }
    }

    @JavascriptInterface
    fun visibleTab(id: String, visible: Boolean) {
        activity.runOnUiThread { pages[id]?.let { applyVisible(it, visible) } }
    }

    @JavascriptInterface
    fun reloadTab(id: String) {
        activity.runOnUiThread { pages[id]?.reload() }
    }

    @JavascriptInterface
    fun backTab(id: String) {
        activity.runOnUiThread { pages[id]?.let { if (it.canGoBack()) it.goBack() } }
    }

    @JavascriptInterface
    fun forwardTab(id: String) {
        activity.runOnUiThread { pages[id]?.let { if (it.canGoForward()) it.goForward() } }
    }

    @JavascriptInterface
    fun setDesktop(desktop: Boolean) {
        if (this.desktop == desktop) {
            return
        }

        this.desktop = desktop

        activity.runOnUiThread {
            for (view in pages.values) {
                applyAgent(view)

                view.reload()
            }
        }
    }
}
