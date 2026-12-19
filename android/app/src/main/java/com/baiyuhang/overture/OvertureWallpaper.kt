package com.baiyuhang.overture

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.opengl.GLSurfaceView
import android.service.wallpaper.WallpaperService
import android.view.SurfaceHolder

/**
 * The live wallpaper. It lives behind the lock screen and the home screen.
 * Every time the screen turns on, a new instrument comes out of the dark.
 */
class OvertureWallpaper : WallpaperService() {

    override fun onCreateEngine(): Engine = GLEngine()

    inner class GLEngine : Engine() {
        private lateinit var view: WallView
        private lateinit var renderer: OvertureRenderer
        private lateinit var tilt: Tilt
        private var receiverOn = false
        private var tampered = false

        /** not the original: the wallpaper shows the author and the original address instead of the light */
        private fun drawWarning() {
            val h = surfaceHolder
            val c = try { h.lockCanvas() } catch (_: Exception) { null } ?: return
            try {
                c.drawColor(android.graphics.Color.BLACK)
                val p = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
                    color = android.graphics.Color.argb(210, 225, 228, 236)
                    textAlign = android.graphics.Paint.Align.CENTER
                    textSize = c.width / 26f
                    typeface = android.graphics.Typeface.SERIF
                }
                val lines = Integrity.warning.split("\n")
                var y = c.height / 2f - lines.size * p.textSize * .8f
                for (l in lines) { c.drawText(l, c.width / 2f, y, p); y += p.textSize * 1.6f }
            } finally { try { h.unlockCanvasAndPost(c) } catch (_: Exception) {} }
        }

        /** a GLSurfaceView that draws into the wallpaper's surface instead of a window */
        inner class WallView(ctx: Context) : GLSurfaceView(ctx) {
            override fun getHolder(): SurfaceHolder = this@GLEngine.surfaceHolder
            fun destroy() = super.onDetachedFromWindow()
        }

        private val screenOn = object : BroadcastReceiver() {
            override fun onReceive(c: Context?, i: Intent?) { renderer.next(1) }
        }

        override fun onCreate(surfaceHolder: SurfaceHolder) {
            super.onCreate(surfaceHolder)
            setOffsetNotificationsEnabled(false)   // the light does not follow home-screen paging
            if (!Integrity.ok(this@OvertureWallpaper)) { tampered = true; return }
            renderer = OvertureRenderer(this@OvertureWallpaper, throttle = true)
            view = WallView(this@OvertureWallpaper).apply {
                setEGLContextClientVersion(2)
                preserveEGLContextOnPause = true
                setRenderer(renderer)
                renderMode = GLSurfaceView.RENDERMODE_CONTINUOUSLY
            }
            tilt = Tilt(this@OvertureWallpaper) { g, b -> renderer.onTilt(g, b) }
            try { registerReceiver(screenOn, IntentFilter(Intent.ACTION_SCREEN_ON)); receiverOn = true } catch (_: Exception) {}
        }

        /** tell Android 12+ the wallpaper is black, so the system colours (Material You) stay neutral */
        override fun onComputeColors(): android.app.WallpaperColors? =
            if (android.os.Build.VERSION.SDK_INT >= 27)
                android.app.WallpaperColors(android.graphics.Color.valueOf(android.graphics.Color.BLACK), null, null)
            else null

                override fun onSurfaceChanged(holder: SurfaceHolder?, format: Int, width: Int, height: Int) {
            super.onSurfaceChanged(holder, format, width, height)
            if (tampered) drawWarning()
        }

        override fun onVisibilityChanged(visible: Boolean) {
            super.onVisibilityChanged(visible)
            if (tampered) { if (visible) drawWarning(); return }
            if (visible) { view.onResume(); tilt.start() } else { tilt.stop(); view.onPause() }
        }

        override fun onDestroy() {
            if (tampered) { super.onDestroy(); return }
            try { if (receiverOn) { unregisterReceiver(screenOn); receiverOn = false } } catch (_: Exception) {}
            try { tilt.stop(); view.destroy(); renderer.release() } catch (_: Exception) {}
            super.onDestroy()
        }
    }
}
