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

                override fun onVisibilityChanged(visible: Boolean) {
            super.onVisibilityChanged(visible)
            if (visible) { view.onResume(); tilt.start() } else { tilt.stop(); view.onPause() }
        }

        override fun onDestroy() {
            try { if (receiverOn) { unregisterReceiver(screenOn); receiverOn = false } } catch (_: Exception) {}
            try { tilt.stop(); view.destroy(); renderer.release() } catch (_: Exception) {}
            super.onDestroy()
        }
    }
}
