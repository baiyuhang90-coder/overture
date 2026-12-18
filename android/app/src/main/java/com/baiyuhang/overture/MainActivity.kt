package com.baiyuhang.overture

import android.app.Activity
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
    private lateinit var guide: LinearLayout
    private lateinit var gStatus: TextView
    private lateinit var gSet: TextView
    private lateinit var gBrand: TextView
    private lateinit var gBrandNote: TextView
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
            addView(label("设 为 壁 纸") { showGuide(true) })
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
        // ---------- first run: everything needed, in one place ----------
        val brand = Guide.brandStep(this)
        fun line(t: String, size: Float, alpha: Int) = TextView(this).apply {
            text = t; textSize = size; gravity = Gravity.CENTER
            setTextColor(Color.argb(alpha, 225, 228, 236))
            typeface = Typeface.create(Typeface.SERIF, Typeface.NORMAL)
            letterSpacing = .18f; setLineSpacing(0f, 1.5f)
        }
        gStatus = line("", 12f, 130)
        gSet = label("一 键 设 为 壁 纸") { Guide.setWallpaper(this) }
        gBrand = label(if (brand != null) "${brand.what.toCharArray().joinToString(" ")}" else "") { brand?.let { Guide.openBrandStep(this, it) } }
        gBrandNote = line(if (brand != null) "${brand.brand}手机：打开后找到「序 · Overture」并开启\n这样手机重启后，壁纸也会一直在" else "", 11f, 100)
        guide = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setBackgroundColor(Color.argb(215, 0, 0, 0))
            isClickable = true      // the light underneath does not react while this is open
            setPadding(48, 0, 48, 0)
            addView(line("序 · Overture", 20f, 220), LinearLayout.LayoutParams(-2, -2).apply { topMargin = 0 })
            addView(line("每次亮屏，暗场里亮起一件乐器\n倾斜手机，光跟着你走\n\n不需要任何权限", 12f, 140),
                LinearLayout.LayoutParams(-2, -2).apply { topMargin = 36; bottomMargin = 56 })
            addView(gStatus)
            addView(gSet)
            if (brand != null) { addView(gBrand, LinearLayout.LayoutParams(-2, -2).apply { topMargin = 24 }); addView(gBrandNote) }
            addView(label("开 始") { Prefs.setGuideDone(this@MainActivity); showGuide(false) },
                LinearLayout.LayoutParams(-2, -2).apply { topMargin = 56 })
            visibility = View.GONE
        }
        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            addView(view)
            addView(bar, bottom())
            addView(adjustBar, bottom())
            addView(hint, FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.TOP or Gravity.CENTER_HORIZONTAL).apply { topMargin = 180 })
            addView(guide, FrameLayout.LayoutParams(-1, -1).apply { }.also { guide.gravity = Gravity.CENTER })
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

    /** the guide shows itself on first run, and whenever this is not (or no longer) the wallpaper */
    private fun showGuide(on: Boolean) {
        guide.visibility = if (on) View.VISIBLE else View.GONE
        bar.visibility = if (on || adjusting) View.GONE else View.VISIBLE
        if (on) refreshGuide()
    }

    private fun refreshGuide() {
        val set = Guide.isOurWallpaper(this)
        gStatus.text = if (set) "已 是 桌 面 和 锁 屏 壁 纸" else ""
        gStatus.visibility = if (set) View.VISIBLE else View.GONE
        gSet.text = if (set) "重 新 设 置" else "一 键 设 为 壁 纸"
    }

    override fun onResume() {
        super.onResume(); view.onResume(); tilt.start()
        if (!adjusting) renderer.next(1)     // coming back: a new instrument out of the dark
        if (!Prefs.guideDone(this)) showGuide(true) else if (guide.visibility == View.VISIBLE) refreshGuide()
    }

    override fun onPause() {
        if (adjusting) { Prefs.save(this, renderer.userOffset, renderer.userScale); setAdjusting(false) }
        tilt.stop(); view.onPause(); super.onPause()
    }
    override fun onDestroy() { renderer.release(); super.onDestroy() }
}
