package com.baiyuhang.overture

import android.content.Context
import android.content.SharedPreferences

/**
 * The placement the person chose, shared by the app and the wallpaper.
 * Kept in device-protected storage, so the wallpaper can read it right after a reboot,
 * before the phone has been unlocked for the first time.
 */
object Prefs {
    private const val NAME = "overture"

    private fun sp(ctx: Context): SharedPreferences {
        val de = ctx.createDeviceProtectedStorageContext()
        try { de.moveSharedPreferencesFrom(ctx, NAME) } catch (_: Exception) {}   // older test builds kept it elsewhere
        return de.getSharedPreferences(NAME, Context.MODE_PRIVATE)
    }

    fun of(ctx: Context): Pair<Float, Float> = try {
        val s = sp(ctx); Pair(s.getFloat("offset", 0f), s.getFloat("scale", 1f))
    } catch (_: Exception) { Pair(0f, 1f) }

    fun save(ctx: Context, offset: Float, scale: Float) {
        try { sp(ctx).edit().putFloat("offset", offset).putFloat("scale", scale).apply() } catch (_: Exception) {}
    }

    fun guideDone(ctx: Context): Boolean = try { sp(ctx).getBoolean("guide", false) } catch (_: Exception) { false }
    fun setGuideDone(ctx: Context) { try { sp(ctx).edit().putBoolean("guide", true).apply() } catch (_: Exception) {} }
}
