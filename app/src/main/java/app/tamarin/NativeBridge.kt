package app.tamarin

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.compose.runtime.snapshotFlow
import app.tamarin.suite.SuiteUpdates
import app.tamarin.suite.UpdateState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.io.File

/** Exposed to the page as `TamarinNative`; the contract is game/src/platform/bridge.ts. */
class NativeBridge(
    context: Context,
    private val webView: WebView,
    private val updates: SuiteUpdates,
    private val versionName: String,
    scope: CoroutineScope,
) {
    private val appContext = context.applicationContext
    private val saveDir = File(appContext.filesDir, "save")
    private val saveLock = Any()

    init {
        scope.launch {
            snapshotFlow { updates.state to updates.showBanner }.collect {
                webView.evaluateJavascript("window.__tamarinUpdate && window.__tamarinUpdate(${updateJson()})", null)
            }
        }
    }

    @JavascriptInterface
    fun getInfo(): String =
        JSONObject().put("build", updates.installedBuild).put("version", versionName).toString()

    // Compose snapshot state is readable from any thread.
    @JavascriptInterface
    fun getUpdateState(): String = updateJson()

    @JavascriptInterface
    fun updateAction(action: String) {
        webView.post {
            val state = updates.state
            when (action) {
                "checkOnOpen" -> updates.checkOnOpen()
                "check" -> updates.check()
                "download" -> when (state) {
                    is UpdateState.Available -> updates.download(state.release)
                    is UpdateState.Failed -> state.release?.let { updates.download(it) }
                    else -> Unit
                }
                "install" -> (state as? UpdateState.Ready)?.let { updates.install(it) }
                "later" -> updates.later()
                "cancel" -> updates.cancel()
            }
        }
    }

    @JavascriptInterface
    fun saveData(key: String, value: String) {
        val file = fileFor(key)
        synchronized(saveLock) {
            saveDir.mkdirs()
            val tmp = File(saveDir, ".$key.tmp")
            tmp.outputStream().use { out ->
                out.write(value.toByteArray(Charsets.UTF_8))
                out.fd.sync()
            }
            if (!tmp.renameTo(file)) throw java.io.IOException("Cannot replace save file $key")
        }
    }

    @JavascriptInterface
    fun loadData(key: String): String? {
        val file = fileFor(key)
        synchronized(saveLock) {
            return if (file.exists()) file.readText(Charsets.UTF_8) else null
        }
    }

    @JavascriptInterface
    fun haptic(kind: String) {
        try {
            val effect = when (kind) {
                "tick" -> VibrationEffect.createOneShot(8, 40)
                "light" -> VibrationEffect.createOneShot(12, 80)
                "medium" -> VibrationEffect.createOneShot(20, 150)
                "heavy" -> VibrationEffect.createOneShot(40, 255)
                "success" -> VibrationEffect.createWaveform(longArrayOf(0, 15, 50, 25), intArrayOf(0, 120, 0, 220), -1)
                "error" -> VibrationEffect.createWaveform(longArrayOf(0, 40, 60, 40), intArrayOf(0, 255, 0, 255), -1)
                else -> return
            }
            vibrator().vibrate(effect)
        } catch (_: Exception) {
            // A missing or busy vibrator must never break the game.
        }
    }

    private fun vibrator(): Vibrator =
        if (Build.VERSION.SDK_INT >= 31) {
            (appContext.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            appContext.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
        }

    private fun fileFor(key: String): File {
        require(KEY_PATTERN.matches(key)) { "Invalid save key" }
        return File(saveDir, key)
    }

    private fun updateJson(): String {
        val json = JSONObject().put("installedBuild", updates.installedBuild).put("showBanner", updates.showBanner)
        when (val s = updates.state) {
            UpdateState.Idle -> json.put("phase", "idle")
            UpdateState.Checking -> json.put("phase", "checking")
            UpdateState.UpToDate -> json.put("phase", "upToDate")
            is UpdateState.Available -> json.put("phase", "available").put("build", s.release.build)
            is UpdateState.Downloading ->
                json.put("phase", "downloading").put("build", s.release.build).put("progress", s.progress.toDouble())
            is UpdateState.Ready -> json.put("phase", "ready").put("build", s.release.build).put("note", s.note ?: JSONObject.NULL)
            is UpdateState.Failed -> {
                json.put("phase", "failed").put("message", s.message)
                s.release?.let { json.put("build", it.build) }
            }
        }
        return json.toString()
    }

    private companion object {
        val KEY_PATTERN = Regex("[a-z0-9_-]{1,40}")
    }
}
