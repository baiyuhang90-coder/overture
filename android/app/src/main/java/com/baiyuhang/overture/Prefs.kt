package com.baiyuhang.overture

import android.content.Context

/** The placement the person chose: vertical offset and size, shared by the app and the wallpaper. */
object Prefs {
    private const val NAME = "overture"
    fun of(ctx: Context): Pair<Float, Float> {
        val sp = ctx.getSharedPreferences(NAME, Context.MODE_PRIVATE)
        return Pair(sp.getFloat("offset", 0f), sp.getFloat("scale", 1f))
    }
    fun save(ctx: Context, offset: Float, scale: Float) {
        ctx.getSharedPreferences(NAME, Context.MODE_PRIVATE).edit()
            .putFloat("offset", offset).putFloat("scale", scale).apply()
    }
}
