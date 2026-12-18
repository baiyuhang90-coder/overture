package com.baiyuhang.overture

import android.content.Context
import java.io.File

/**
 * The placement the person chose, shared by the app and the wallpaper.
 * The wallpaper runs in its own process, so this is a small file (re-read at every reveal),
 * kept in device-protected storage so it can be read right after a reboot, before the first unlock.
 */
object Prefs {
    private fun file(ctx: Context) = File(ctx.createDeviceProtectedStorageContext().filesDir, "place.txt")

    fun of(ctx: Context): Pair<Float, Float> = try {
        val p = file(ctx).readText().trim().split(" ")
        Pair(p[0].toFloat().coerceIn(-.25f, .20f), p[1].toFloat().coerceIn(1f, 1.5f))
    } catch (_: Exception) { Pair(0f, 1f) }

    fun save(ctx: Context, offset: Float, scale: Float) {
        try {
            val f = file(ctx); val tmp = File(f.parentFile, "place.tmp")
            tmp.writeText("$offset $scale"); tmp.renameTo(f)
        } catch (_: Exception) {}
    }

    private fun sp(ctx: Context) = ctx.getSharedPreferences("guide", Context.MODE_PRIVATE)
    fun guideDone(ctx: Context): Boolean = try { sp(ctx).getBoolean("done", false) } catch (_: Exception) { false }
    fun setGuideDone(ctx: Context) { try { sp(ctx).edit().putBoolean("done", true).apply() } catch (_: Exception) {} }
}
