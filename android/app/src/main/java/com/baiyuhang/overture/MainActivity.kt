package com.baiyuhang.overture

import android.app.Activity
import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.opengl.GLSurfaceView
import android.os.Bundle
import android.view.Gravity
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.TextView

/** Open the app: the same light, full screen, with a quiet way to set it as the wallpaper. */
class MainActivity : Activity() {
    private lateinit var view: GLSurfaceView
    private lateinit var renderer: OvertureRenderer
    private lateinit var tilt: Tilt

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
            View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION

        renderer = OvertureRenderer(this, throttle = false)
        view = GLSurfaceView(this).apply {
            setEGLContextClientVersion(2)
            preserveEGLContextOnPause = true
            setRenderer(renderer)
        }
        tilt = Tilt(this) { g, b -> renderer.onTilt(g, b) }

        // double tap or a fast sideways flick: the next instrument; holding a finger moves the light
        val gd = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onDoubleTap(e: MotionEvent): Boolean { renderer.next(1); return true }
            override fun onFling(e1: MotionEvent?, e2: MotionEvent, vx: Float, vy: Float): Boolean {
                if (e1 != null && kotlin.math.abs(vx) > 1500 && kotlin.math.abs(vx) > kotlin.math.abs(vy) * 1.4f) {
                    renderer.next(if (vx < 0) 1 else -1); return true
                }
                return false
            }
        })
        view.setOnTouchListener { _, e ->
            gd.onTouchEvent(e)
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN, MotionEvent.ACTION_MOVE -> renderer.finger(e.x, e.y)
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> renderer.fingerUp()
            }
            true
        }

        val set = TextView(this).apply {
            text = getString(R.string.set_wp)
            setTextColor(Color.argb(140, 220, 225, 235))
            textSize = 12f
            typeface = Typeface.create(Typeface.SERIF, Typeface.NORMAL)
            letterSpacing = .2f
            setPadding(48, 36, 48, 36)
            setOnClickListener {
                val i = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER)
                    .putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                        ComponentName(this@MainActivity, OvertureWallpaper::class.java))
                try { startActivity(i) } catch (_: Exception) {
                    startActivity(Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER))
                }
            }
        }
        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            addView(view)
            addView(set, FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL).apply { bottomMargin = 64 })
        }
        setContentView(root)
    }

    override fun onResume() {
        super.onResume(); view.onResume(); tilt.start()
        renderer.next(1)     // coming back: a new instrument out of the dark
    }

    override fun onPause() { tilt.stop(); view.onPause(); super.onPause() }
    override fun onDestroy() { renderer.release(); super.onDestroy() }
}
