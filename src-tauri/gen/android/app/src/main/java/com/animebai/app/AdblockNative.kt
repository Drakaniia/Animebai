package com.animebai.app

import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream

// Bridge to the Rust adblock engine (src-tauri/src/adblock/engine.rs). The library is
// loaded by the generated WryActivity before MainActivity runs.
object AdblockNative {
  @JvmStatic private external fun shouldBlock(url: String, source: String, type: String): Boolean
  @JvmStatic private external fun cosmeticCss(url: String): String?

  fun isAdRequest(request: WebResourceRequest): Boolean {
    val url = request.url.toString()
    val source = request.requestHeaders["Referer"] ?: url
    return try {
      shouldBlock(url, source, requestType(request))
    } catch (e: UnsatisfiedLinkError) {
      false
    }
  }

  fun cosmeticResponse(url: String): WebResourceResponse? {
    if (!url.startsWith("https://animebai-adblock.invalid/")) return null
    val css = try {
      cosmeticCss(url)
    } catch (e: UnsatisfiedLinkError) {
      null
    } ?: return null
    return WebResourceResponse(
      "text/css",
      "utf-8",
      200,
      "OK",
      mapOf("Access-Control-Allow-Origin" to "*"),
      ByteArrayInputStream(css.toByteArray())
    )
  }

  // Android WebView does not expose the resource type, so infer it from Accept and the extension.
  private fun requestType(request: WebResourceRequest): String {
    val accept = request.requestHeaders["Accept"] ?: ""
    val path = request.url.path?.lowercase() ?: ""
    return when {
      accept.startsWith("text/html") -> "sub_frame"
      accept.startsWith("text/css") || path.endsWith(".css") -> "stylesheet"
      accept.startsWith("image/") -> "image"
      path.endsWith(".js") || path.endsWith(".mjs") -> "script"
      else -> "other"
    }
  }
}
