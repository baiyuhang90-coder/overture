package com.baiyuhang.overture

import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.opengl.GLSurfaceView
import android.os.Bundle
import android.os.Handler
import android.os.Looper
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
 * 屏息 · Hush — the app screen: the same light, full screen.
 * First run: a short list of what the phone must allow, done one after another with 一键完成.
 * Bottom: 调整位置 (drag / pinch, shared with the wallpaper) and 设为壁纸 (opens the list again).
 */
class MainActivity : Activity() {
    private lateinit var view: GLSurfaceView
    private lateinit var renderer: OvertureRenderer
    private lateinit var tilt: Tilt
    private lateinit var bar: LinearLayout
    private lateinit var adjustBar: LinearLayout
    private lateinit var hint: TextView
    private lateinit var guide: LinearLayout
    private lateinit var rows: LinearLayout
    private lateinit var status: TextView
    private lateinit var allBtn: TextView
    private val ui = Handler(Looper.getMainLooper())

    private var adjusting = false
    private var tampered = false
    private var lastY = 0f

    private lateinit var steps: List<Guide.Step>
    private val visited = HashSet<String>()     // steps the system cannot report on: opened = done
    private val attempted = HashSet<String>()   // tried during this 一键完成 run
    private var auto = false
    private var resumed = false
    private var pausedSinceLaunch = false
    private var launchToken = 0
    private var wallpaperUnreachable = false

    private fun serif(t: String, size: Float, alpha: Int) = TextView(this).apply {
        text = t; textSize = size; gravity = Gravity.CENTER
        setTextColor(Color.argb(alpha, 225, 228, 236))
        typeface = Typeface.create(Typeface.SERIF, Typeface.NORMAL)
        letterSpacing = .18f; setLineSpacing(0f, 1.5f)
    }
    private fun label(s: String, onClick: () -> Unit) = serif(s, 12f, 160).apply {
        setPadding(44, 36, 44, 36); setOnClickListener { onClick() }
    }
    private fun spaced(s: String) = s.toCharArray().joinToString(" ")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (!Integrity.ok(this)) {
            // not the original: show only who made it and where to get it
            tampered = true
            setContentView(serif(Integrity.warning, 13f, 210).apply { setBackgroundColor(Color.BLACK) })
            return
        }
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

        // normal: double tap or a fast sideways flick = next instrument; a held finger moves the light
        val gd = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onDoubleTap(e: MotionEvent): Boolean { if (!adjusting) renderer.next(1); return true }
            override fun onFling(e1: MotionEvent?, e2: MotionEvent, vx: Float, vy: Float): Boolean {
                if (!adjusting && e1 != null && abs(vx) > 1500 && abs(vx) > abs(vy) * 1.4f) {
                    renderer.next(if (vx < 0) 1 else -1); return true
                }
                return false
            }
        })
        // adjusting: drag = position, pinch = size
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
            addView(label("关 于") { showGuide(true) })
        }
        adjustBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            visibility = View.GONE
            addView(label("复 原") { renderer.userOffset = 0f; renderer.userScale = 1f })
            addView(label("完 成") { Prefs.save(this@MainActivity, renderer.userOffset, renderer.userScale); setAdjusting(false) })
        }
        hint = serif("上下拖动 · 调整位置\n双指缩放 · 调整大小", 12f, 120).apply { visibility = View.GONE }

        // ---------- the list of what the phone must allow ----------
        steps = Guide.steps(this)
        rows = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL }
        status = serif("", 11f, 120)
        allBtn = label("一 键 完 成") {}
        guide = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.argb(222, 0, 0, 0))
            isClickable = true
            setPadding(48, 0, 48, 0)
            addView(serif("屏 息", 24f, 225))
            addView(serif("H U S H", 10f, 110), LinearLayout.LayoutParams(-2, -2).apply { topMargin = 8 })
            addView(serif("每次亮屏，暗场里亮起一件乐器\n倾斜手机，光跟着你走", 12f, 140),
                LinearLayout.LayoutParams(-2, -2).apply { topMargin = 40; bottomMargin = 40 })
            addView(serif("为了让壁纸一直稳定运行，请允许以下几项", 11f, 110), LinearLayout.LayoutParams(-2, -2).apply { bottomMargin = 18 })
            addView(rows)
            addView(status, LinearLayout.LayoutParams(-2, -2).apply { topMargin = 18 })
            addView(allBtn, LinearLayout.LayoutParams(-2, -2).apply { topMargin = 30 })
            addView(label("稍 后") { Prefs.setGuideDone(this@MainActivity); showGuide(false) })
            addView(serif(Integrity.credits, 10f, 95), LinearLayout.LayoutParams(-2, -2).apply { topMargin = 36 })
            visibility = View.GONE
        }

        val bottom = { FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL).apply { bottomMargin = 64 } }
        setContentView(FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            addView(view)
            addView(bar, bottom())
            // the author's signature, always on the app screen (the wallpaper itself stays clean)
            addView(serif(Integrity.sign, 9.5f, 70), FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL).apply { bottomMargin = 28 })
            addView(adjustBar, bottom())
            addView(hint, FrameLayout.LayoutParams(-2, -2, Gravity.TOP or Gravity.CENTER_HORIZONTAL).apply { topMargin = 180 })
            addView(guide, FrameLayout.LayoutParams(-1, -1))
        })
    }

    // ---------- steps ----------
    private fun done(s: Guide.Step): Boolean = s.isDone?.invoke(this) ?: (s.key in visited)

    private fun refreshRows() {
        rows.removeAllViews()
        for ((i, s) in steps.withIndex()) {
            val d = done(s)
            val row = serif("${if (d) "●" else "○"}   ${i + 1} · ${spaced(s.title)}", 13f, if (d) 120 else 215).apply {
                setPadding(24, 22, 24, 4); setOnClickListener { auto = false; launch(s) }
            }
            val note = serif(if (d) "已完成" else s.note, 10f, if (d) 80 else 120).apply {
                setPadding(24, 0, 24, 18); setOnClickListener { auto = false; launch(s) }
            }
            rows.addView(row); rows.addView(note)
        }
        val all = steps.all { done(it) }
        status.text = when {
            all -> "全部完成。锁屏再点亮，就能看到了"
            wallpaperUnreachable -> "这台手机没能直接打开壁纸设置，请手动：\n设置 → 壁纸（或 壁纸与个性化）→ 动态壁纸 → 屏息 · Hush"
            else -> ""
        }
        allBtn.text = if (all) "开 始" else "一 键 完 成"
        allBtn.setOnClickListener {
            if (steps.all { done(it) }) { Prefs.setGuideDone(this); showGuide(false) }
            else { auto = true; attempted.clear(); wallpaperUnreachable = false; runNext() }
        }
    }

    /** one after another: open the next step that is not done yet */
    private fun runNext() {
        val s = steps.firstOrNull { !done(it) && it.key !in attempted }
        if (s == null) { auto = false; refreshRows(); return }
        attempted += s.key
        launch(s)
    }

    /** open a step; if the system silently swallowed it (we never left the screen), try the next way */
    private fun launch(s: Guide.Step, idx: Int = 0) {
        val intents = s.intents(this)
        if (idx >= intents.size) {
            if (s.key == "wallpaper") { wallpaperUnreachable = true; refreshRows(); if (auto) ui.postDelayed({ runNext() }, 300) }
            else { visited += s.key; Guide.start(this, Guide.fallback(this)) }
            return
        }
        pausedSinceLaunch = false
        val tok = ++launchToken
        if (!Guide.start(this, intents[idx])) { launch(s, idx + 1); return }
        if (s.isDone == null) visited += s.key
        ui.postDelayed({ if (tok == launchToken && resumed && !pausedSinceLaunch) launch(s, idx + 1) }, 1500)
    }

    private fun showGuide(on: Boolean) {
        guide.visibility = if (on) View.VISIBLE else View.GONE
        bar.visibility = if (on || adjusting) View.GONE else View.VISIBLE
        if (on) refreshRows()
    }

    private fun setAdjusting(on: Boolean) {
        adjusting = on
        bar.visibility = if (on) View.GONE else View.VISIBLE
        adjustBar.visibility = if (on) View.VISIBLE else View.GONE
        hint.visibility = if (on) View.VISIBLE else View.GONE
        renderer.fingerUp()
    }

    override fun onResume() {
        super.onResume(); resumed = true
        if (tampered) return
        view.onResume(); tilt.start()
        if (!adjusting) renderer.next(1)     // coming back: a new instrument out of the dark
        if (!Prefs.guideDone(this) || guide.visibility == View.VISIBLE) showGuide(true)
        if (auto) ui.postDelayed({ if (resumed && auto) runNext() }, 700)
    }

    override fun onPause() {
        resumed = false; pausedSinceLaunch = true
        if (tampered) { super.onPause(); return }
        if (adjusting) { Prefs.save(this, renderer.userOffset, renderer.userScale); setAdjusting(false) }
        tilt.stop(); view.onPause(); super.onPause()
    }

    override fun onDestroy() { ui.removeCallbacksAndMessages(null); if (!tampered) renderer.release(); super.onDestroy() }
}
