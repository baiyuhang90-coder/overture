package com.baiyuhang.overture

import android.app.Activity
import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.opengl.GLSurfaceView
import android.os.Bundle
import android.view.GestureDetector
import android.view.Gravity
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.abs

/**
 * Open the app: the same light, full screen.
 * Bottom: 调整位置 (drag up/down, pinch to resize — the wallpaper uses the same placement) and 设为壁纸.
 */
class MainActivity : Activity() {
    private lateinit var view: GLSurfaceView
    private lateinit var renderer: OvertureRenderer
    private lateinit var tilt: Tilt
    private lateinit var bar: LinearLayout
    private lateinit var adjustBar: LinearLayout
    private lateinit var hint: TextView
    private var adjusting = false
    private var lastY = 0f

    private fun label(s: String, onClick: () -> Unit) = TextView(this).apply {
        text = s
        setTextColor(Color.argb(150, 220, 225, 235))
        textSize = 12f
        typeface = Typeface.create(Typeface.SERIF, Typeface.NORMAL)
        letterSpacing = .2f
        setPadding(44, 36, 44, 36)
        setOnClickListener { onClick() }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
            View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION

        renderer = OvertureRenderer(this, throttle = false)
        renderer.loadPlacement()
        view = GLSurfaceView(this).apply {
            setEGLContextClientVersion(2)
            preserveEGLContextOnPause = true
            setRenderer(renderer)
        }
        tilt = Tilt(this) { g, b -> renderer.onTilt(g, b) }

        // normal: double tap or a fast sideways flick = next instrument; holding a finger moves the light
        val gd = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onDoubleTap(e: MotionEvent): Boolean { if (!adjusting) renderer.next(1); return true }
            override fun onFling(e1: MotionEvent?, e2: MotionEvent, vx: Float, vy: Float): Boolean {
                if (!adjusting && e1 != null && abs(vx) > 1500 && abs(vx) > abs(vy) * 1.4f) {
                    renderer.next(if (vx < 0) 1 else -1); return true
                }
                return false
            }
        })
        // adjusting: pinch = size
        val sg = ScaleGestureDetector(this, object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScale(d: ScaleGestureDetector): Boolean {
                renderer.userScale = (renderer.userScale * d.scaleFactor).coerceIn(1f, 1.5f); return true
            }
        })
        view.setOnTouchListener { v, e ->
            if (adjusting) {
                sg.onTouchEvent(e)
                when (e.actionMasked) {
                    MotionEvent.ACTION_DOWN -> lastY = e.y
                    MotionEvent.ACTION_MOVE -> if (e.pointerCount == 1 && !sg.isInProgress) {
                        renderer.userOffset = (renderer.userOffset + (e.y - lastY) / v.height).coerceIn(-.25f, .20f)
                        lastY = e.y
                    } else lastY = e.getY(0)
                    MotionEvent.ACTION_POINTER_UP -> lastY = e.getY(if (e.actionIndex == 0) 1 else 0)
                }
            } else {
                gd.onTouchEvent(e)
                when (e.actionMasked) {
                    MotionEvent.ACTION_DOWN, MotionEvent.ACTION_MOVE -> renderer.finger(e.x, e.y)
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> renderer.fingerUp()
                }
            }
            true
        }

        bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            addView(label("调 整 位 置") { setAdjusting(true) })
            addView(label("设 为 壁 纸") { setWallpaper() })
        }
        adjustBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            visibility = View.GONE
            addView(label("复 原") { renderer.userOffset = 0f; renderer.userScale = 1f })
            addView(label("完 成") {
                Prefs.save(this@MainActivity, renderer.userOffset, renderer.userScale)
                setAdjusting(false)
            })
        }
        hint = TextView(this).apply {
            text = "上下拖动 · 调整位置\n双指缩放 · 调整大小"
            setTextColor(Color.argb(120, 220, 225, 235))
            textSize = 12f
            gravity = Gravity.CENTER
            typeface = Typeface.create(Typeface.SERIF, Typeface.NORMAL)
            letterSpacing = .2f
            setLineSpacing(0f, 1.6f)
            visibility = View.GONE
        }
        val bottom = { FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL).apply { bottomMargin = 64 } }
        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            addView(view)
            addView(bar, bottom())
            addView(adjustBar, bottom())
            addView(hint, FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.TOP or Gravity.CENTER_HORIZONTAL).apply { topMargin = 180 })
        }
        setContentView(root)
    }

    private fun setAdjusting(on: Boolean) {
        adjusting = on
        bar.visibility = if (on) View.GONE else View.VISIBLE
        adjustBar.visibility = if (on) View.VISIBLE else View.GONE
        hint.visibility = if (on) View.VISIBLE else View.GONE
        renderer.fingerUp()
    }

    private fun setWallpaper() {
        val i = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER)
            .putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                ComponentName(this, OvertureWallpaper::class.java))
        try { startActivity(i) } catch (_: Exception) {
            startActivity(Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER))
        }
    }

    override fun onResume() {
        super.onResume(); view.onResume(); tilt.start()
        if (!adjusting) renderer.next(1)     // coming back: a new instrument out of the dark
    }

    override fun onPause() {
        if (adjusting) { Prefs.save(this, renderer.userOffset, renderer.userScale); setAdjusting(false) }
        tilt.stop(); view.onPause(); super.onPause()
    }
    override fun onDestroy() { renderer.release(); super.onDestroy() }
}
