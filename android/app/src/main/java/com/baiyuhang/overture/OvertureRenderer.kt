package com.baiyuhang.overture

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.opengl.GLES20.*
import android.opengl.GLSurfaceView
import android.opengl.GLUtils
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.Executors
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.*

/**
 * 序 · Overture — the same light as the web version v0.5, drawn with OpenGL ES 2.
 * One instrument at a time comes out of black: a point of light ignites, runs along
 * the instrument's own contours, and the body fills in. Tilt moves the lamp.
 */
class OvertureRenderer(private val ctx: Context, private val throttle: Boolean) : GLSurfaceView.Renderer {

    private class Plate(val id: String, val w: Int, val h: Int, val tex: IntArray, val cy: Float, val bot: Float)

    // ---------- inputs from other threads ----------
    @Volatile private var pendingStep = 1          // a reveal is wanted (first one on start)
    @Volatile private var tiltG = Float.NaN
    @Volatile private var tiltB = Float.NaN
    @Volatile private var fingerX = 0f
    @Volatile private var fingerY = 0f
    @Volatile private var fingerOn = false
    @Volatile private var lastInputNs = 0L

    fun next(step: Int = 1) { pendingStep = step }

    // ---------- placement the person chose (shared with the wallpaper through preferences) ----------
    @Volatile var userOffset = 0f      // -0.25 (higher) .. +0.20 (lower), fraction of the screen height
    @Volatile var userScale = 1f       // 1 .. 1.5
    fun loadPlacement() { val sp = Prefs.of(ctx); userOffset = sp.first; userScale = sp.second }

    /** where each instrument sits in its photo: id -> (centre y, bottom y), 0..1 */
    private val layout: Map<String, Pair<Float, Float>> = try {
        val txt = ctx.assets.open("img/layout.json").bufferedReader().use { it.readText() }
        val o = org.json.JSONObject(txt)
        o.keys().asSequence().associateWith { k -> val a = o.getJSONArray(k); Pair(a.getDouble(0).toFloat(), a.getDouble(1).toFloat()) }
    } catch (_: Exception) { emptyMap() }
    fun onTilt(gamma: Float, beta: Float) {
        if (tiltG.isNaN()) { tiltG = gamma; tiltB = beta }
        // low-pass: keeps the hand's tremor out of the light
        tiltG += (gamma - tiltG) * .35f
        tiltB += (beta - tiltB) * .35f
    }
    fun finger(x: Float, y: Float) { fingerX = x; fingerY = y; fingerOn = true; lastInputNs = System.nanoTime() }
    fun fingerUp() { fingerOn = false; lastInputNs = System.nanoTime() }

    // ---------- GL state ----------
    private var prog = 0
    // the quad's vertices must outlive this call: GL reads them at every draw
    private val quad = ByteBuffer.allocateDirect(8 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer()
    private val loc = HashMap<String, Int>()
    private var W = 1f
    private var H = 1f
    private val density = ctx.resources.displayMetrics.density

    // ---------- plates ----------
    private val plates = ArrayList<String>().apply {
        for (i in 1..14) for (v in "ABCDE") add(String.format(java.util.Locale.ROOT, "%02d%c", i, v))   // ROOT: Arabic/Persian locales would write other digits
    }
    private var order = ArrayList<String>()
    private var pos = -1
    private val ready = HashMap<String, Plate>()          // uploaded, GL thread only
    private val loading = HashSet<String>()                // GL thread only
    private val upq = ConcurrentLinkedQueue<() -> Unit>()  // one texture upload per frame
    private val io = Executors.newSingleThreadExecutor()
    private var cur: Plate? = null
    private var waitingFor: String? = null

    // ---------- light state (mirrors the web version) ----------
    private val restX = -.78f
    private val restY = -.42f
    private var ltX = restX; private var ltY = restY
    private var lvX = 0f; private var lvY = 0f
    private var parX = 0f; private var parY = 0f
    private var introT = 99f
    private val introDur = 3.2f
    private var nextIdleSweep = 11f
    private var idleSweepT = -1f
    private var tilt0G = Float.NaN
    private var tilt0B = Float.NaN
    private var preloaded = false
    private var t0 = System.nanoTime()
    private var prevNs = t0

    // look "now": [photo gamma, bloom, halation, grain], [blade, beam, vignette, contrast]
    private val k1 = floatArrayOf(1.04f, .25f, .10f, .015f)
    private val k2 = floatArrayOf(1.0f, 0.3f, .52f, 1.00f)

    @Volatile private var broken = false

    override fun onSurfaceCreated(unused: GL10?, config: EGLConfig?) {
        broken = false
        try { setup() } catch (_: Throwable) { broken = true }
    }

    private fun setup() {
        // a new context: everything uploaded before is gone
        ready.clear(); loading.clear(); upq.clear(); cur = null; waitingFor = null
        val vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"
        val fs = ctx.resources.openRawResource(R.raw.fs).bufferedReader().use { it.readText() }
        prog = glCreateProgram()
        glAttachShader(prog, shader(GL_VERTEX_SHADER, vs))
        glAttachShader(prog, shader(GL_FRAGMENT_SHADER, fs))
        glLinkProgram(prog)
        glUseProgram(prog)
        quad.put(floatArrayOf(-1f, -1f, 1f, -1f, -1f, 1f, 1f, 1f)).position(0)
        val ap = glGetAttribLocation(prog, "p")
        glEnableVertexAttribArray(ap)
        glVertexAttribPointer(ap, 2, GL_FLOAT, false, 0, quad)
        for (n in listOf("uFd", "uB", "uN", "uG", "uR", "uW", "uRes", "uRect", "uL", "uI", "uT", "uP", "uSw", "uSd", "uM", "uF", "uZ", "uFl", "uK1", "uK2"))
            loc[n] = glGetUniformLocation(prog, n)
        glUniform1i(loc["uB"]!!, 0); glUniform1i(loc["uN"]!!, 1); glUniform1i(loc["uG"]!!, 2)
        glUniform1i(loc["uR"]!!, 3); glUniform1i(loc["uW"]!!, 4)
        glUniform4fv(loc["uK1"]!!, 1, k1, 0)
        glUniform4fv(loc["uK2"]!!, 1, k2, 0)
        glDisable(GL_DEPTH_TEST); glDisable(GL_BLEND)
        if (pendingStep == 0) pendingStep = 1
    }

    private fun shader(type: Int, src: String): Int {
        val s = glCreateShader(type)
        glShaderSource(s, src); glCompileShader(s)
        val ok = IntArray(1); glGetShaderiv(s, GL_COMPILE_STATUS, ok, 0)
        if (ok[0] == 0) throw RuntimeException("shader: " + glGetShaderInfoLog(s))
        return s
    }

    override fun onSurfaceChanged(unused: GL10?, width: Int, height: Int) {
        glViewport(0, 0, width, height); W = width.toFloat(); H = height.toFloat()
    }

    // ---------- order ----------
    private fun shuffle(): ArrayList<String> {
        val a = ArrayList(plates); a.shuffle()
        // never the same instrument twice in a row across reshuffles
        if (order.isNotEmpty() && a[0].substring(0, 2) == order.last().substring(0, 2)) a.add(a.removeAt(0))
        return a
    }
    private fun nextId(step: Int): String {
        pos += step
        if (pos >= order.size) { order = shuffle(); pos = 0 }
        if (pos < 0) pos = 0
        return order[pos]
    }
    private fun peekNext(): String? = if (pos + 1 < order.size) order[pos + 1] else null

    // ---------- loading: decode off the GL thread, upload one texture per frame ----------
    private fun request(id: String) {
        if (ready.containsKey(id) || !loading.add(id)) return
        io.execute {
            // decode; if memory is short, try again at half size; if even that fails, skip this one
            fun decode(sample: Int): List<Bitmap>? = try {
                val opt = BitmapFactory.Options().apply { inPreferredConfig = Bitmap.Config.ARGB_8888; inScaled = false; inSampleSize = sample }
                listOf("_b", "_n", "_g", "_r", "_w").map { k ->
                    ctx.assets.open("img/$id$k.jpg").use { BitmapFactory.decodeStream(it, null, opt)!! }
                }
            } catch (_: Throwable) { null }
            val bms = decode(1) ?: decode(2)
            if (bms == null) {
                upq.add { loading.remove(id); if (waitingFor == id) { waitingFor = null; pendingStep = 1 } }
                return@execute
            }
            val w = bms[0].width; val h = bms[0].height
            val tex = IntArray(5)
            bms.forEachIndexed { i, bm ->
                upq.add {
                    val t = IntArray(1); glGenTextures(1, t, 0)
                    glActiveTexture(GL_TEXTURE5)            // a spare unit: never disturbs what is on screen
                    glBindTexture(GL_TEXTURE_2D, t[0])
                    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR)
                    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR)
                    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE)
                    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE)
                    GLUtils.texImage2D(GL_TEXTURE_2D, 0, bm, 0)
                    bm.recycle()
                    tex[i] = t[0]
                    if (i == 4) { val l = layout[id] ?: Pair(.62f, .95f); ready[id] = Plate(id, w, h, tex, l.first, l.second); loading.remove(id) }
                }
            }
        }
    }

    private fun drop(p: Plate) { glDeleteTextures(5, p.tex, 0); ready.remove(p.id) }

    private fun go(step: Int, t: Float) {
        val id = nextId(step)
        request(id)
        waitingFor = id
        cur = null                       // black until it is ready: every reveal starts from the dark
        idleSweepT = -1f; nextIdleSweep = t + 12f + (Math.random() * 5).toFloat()
        tilt0G = tiltG; tilt0B = tiltB   // re-centre the tilt where the hand is now
        preloaded = false
        loadPlacement()
    }

    private fun ease(x: Float): Float { val c = x.coerceIn(0f, 1f); return 1f - (1f - c).pow(3) }
    private fun sine(x: Float): Float { val c = x.coerceIn(0f, 1f); return .5f - .5f * cos(PI.toFloat() * c) }

    override fun onDrawFrame(unused: GL10?) {
        // whatever goes wrong, the wallpaper must never crash: a crash makes the system drop it
        if (broken) { glClearColor(0f, 0f, 0f, 1f); glClear(GL_COLOR_BUFFER_BIT); try { Thread.sleep(200) } catch (_: InterruptedException) {}; return }
        try { frame() } catch (_: Throwable) { glClearColor(0f, 0f, 0f, 1f); glClear(GL_COLOR_BUFFER_BIT) }
    }

    private fun frame() {
        val nowNs = System.nanoTime()
        val dt = min((nowNs - prevNs) / 1e9f, .05f); prevNs = nowNs
        val t = (nowNs - t0) / 1e9f

        val step = pendingStep
        if (step != 0) { pendingStep = 0; go(step, t) }
        upq.poll()?.invoke()
        waitingFor?.let { id ->
            ready[id]?.let { p ->
                val old = cur
                cur = p; waitingFor = null; introT = 0f
                // keep only what is on screen and what comes next
                for (q in ArrayList(ready.values)) if (q !== p && q !== old) drop(q)
                if (old != null && old !== p) drop(old)
            }
        }
        introT += dt
        if (!preloaded && cur != null && introT > introDur + .8f) {
            preloaded = true; peekNext()?.let { request(it) }
        }

        // where the light wants to be
        var tx = restX; var ty = restY
        val idle = (nowNs - lastInputNs) / 1e6 > 2600
        val p = cur
        val tg = tiltG; val tb = tiltB
        if (fingerOn && p != null) {
            val r = rect(p)
            val cx = r[0] + r[2] / 2; val cy = r[1] + r[3] * .62f
            val vx = fingerX - cx; val vy = fingerY - cy
            val m = hypot(vx, vy).takeIf { it > 0 } ?: 1f
            val k = min(1.25f, m / (min(W, H) * .42f))
            tx = vx / m * k; ty = vy / m * k
        } else if (!tg.isNaN() && !tilt0G.isNaN()) {
            // about 10 degrees of tilt sweeps the light across a whole side
            tx = (restX + (tg - tilt0G) / 10f).coerceIn(-1.9f, 1.9f)
            ty = (restY + (tb - tilt0B) / 12f).coerceIn(-1.9f, 1.9f)
        } else if (idle) {
            // breathing light when nothing is held
            tx = restX + sin(t * .21f) * .55f + sin(t * .077f) * .25f
            ty = restY + sin(t * .17f + 1.3f) * .35f
        }

        // intro: the lamp starts low and grazing, then rises to rest
        val ip = ease((introT - .9f) / (introDur - .9f))
        val sx = restX - .3f; val sy = restY + .25f
        val targX = sx + (tx - sx) * ip; val targY = sy + (ty - sy) * ip
        // the lamp has a little weight: a spring, slightly under-damped
        val kS = if (fingerOn) 90f else 38f
        val cS = 2f * sqrt(kS) * .82f
        lvX += ((targX - ltX) * kS - lvX * cS) * dt; lvY += ((targY - ltY) * kS - lvY * cS) * dt
        ltX += lvX * dt; ltY += lvY * dt
        val reach = min(hypot(ltX, ltY) / 1.7f, 1f)
        val lz = (.5f - .3f * reach) * (.45f + .55f * ease((introT - .9f) / 1.6f))

        // parallax follows the hand
        var ptx = 0f; var pty = 0f
        if (!tg.isNaN() && !tilt0G.isNaN() && !fingerOn) {
            ptx = ((tg - tilt0G) / 25f).coerceIn(-1f, 1f) * -9f * density
            pty = ((tb - tilt0B) / 25f).coerceIn(-1f, 1f) * -9f * density
        } else if (fingerOn) {
            ptx = (fingerX / W - .5f) * -10f * density; pty = (fingerY / H - .5f) * -10f * density
        }
        val pk = 1f - exp(-dt * 6f)
        parX += (ptx - parX) * pk; parY += (pty - parY) * pk

        glUniform2f(loc["uP"]!!, parX, parY)
        glUniform2f(loc["uRes"]!!, W, H)
        glUniform1f(loc["uT"]!!, t % 1000f)
        glUniform3f(loc["uL"]!!, ltX, ltY, lz)
        glUniform3f(loc["uSw"]!!, -1f, 0f, 0f)
        glUniform2f(loc["uSd"]!!, .55f, .835f)

        if (p != null) {
            val r = rect(p)
            glUniform4f(loc["uRect"]!!, r[0], r[1], r[2], r[3])
            glUniform1f(loc["uFd"]!!, r[4])
            for (i in 0 until 5) { glActiveTexture(GL_TEXTURE0 + i); glBindTexture(GL_TEXTURE_2D, p.tex[i]) }
            // left/right light picks between the two photographs
            val mx = ((ltX + .75f) / 1.5f).coerceIn(0f, 1f)
            glUniform1f(loc["uM"]!!, mx * mx * (3 - 2 * mx))
            glUniform1f(loc["uF"]!!, ease((introT - .4f) / 2.4f))
            glUniform1f(loc["uZ"]!!, 1f + .04f * (1f - ease(introT / 3.8f)))

            // the reveal: a point of light ignites -> it runs along the contours -> the body fills in
            var f0 = -1f; var f1 = 0f; var f2 = 0f
            val fp = (introT - .3f) / 2.0f
            if (fp > -.05f && introT < 3.5f) {   // run until every envelope has reached zero
                f0 = -.07f + 1.16f * sine(fp)
                f1 = sine((introT - .3f) / .45f) * (1f - sine((introT - 1.7f) / .8f))
                f2 = .85f * sine((introT - .45f) / .6f) * (1f - sine((introT - 2.1f) / 1.1f))
            }
            // when nobody touches it, light runs along the instrument again now and then, very softly
            if (introT > introDur + 1f && (nowNs - lastInputNs) / 1e6 > 4000) {
                if (idleSweepT < 0 && t > nextIdleSweep) idleSweepT = 0f
            }
            if (idleSweepT >= 0) {
                idleSweepT += dt
                val b2 = idleSweepT / 3.4f
                if (b2 >= 1) { idleSweepT = -1f; nextIdleSweep = t + 10f + (Math.random() * 6).toFloat() }
                else { f0 = -.07f + 1.16f * sine(b2); f1 = .32f * sin(PI.toFloat() * b2); f2 = 0f }
            }
            glUniform3f(loc["uFl"]!!, f0, f1, f2)
            glUniform1f(loc["uI"]!!, ease((introT - 1.25f) / 1.9f).pow(1.45f))
        } else {
            glUniform4f(loc["uRect"]!!, -10f, -10f, 1f, 1f); glUniform1f(loc["uI"]!!, 0f)
            glUniform1f(loc["uM"]!!, 0f); glUniform1f(loc["uF"]!!, 1f); glUniform1f(loc["uZ"]!!, 1f)
            glUniform3f(loc["uFl"]!!, -1f, 0f, 0f); glUniform1f(loc["uFd"]!!, 0f)
        }
        glDrawArrays(GL_TRIANGLE_STRIP, 0, 4)

        // as a wallpaper, once the reveal has settled the light only drifts: 30 fps is plenty
        if (throttle && introT > introDur + 1.5f && idleSweepT < 0 && !fingerOn && waitingFor == null && upq.isEmpty()) {
            val spent = (System.nanoTime() - nowNs) / 1e6
            val wait = 33 - spent
            if (wait > 1) try { Thread.sleep(wait.toLong()) } catch (_: InterruptedException) {}
        }
    }

    /** image rect in px + bottom-edge fade */
    private fun rect(p: Plate): FloatArray {
        if (W / H > .75f || p.h * (W / p.w) > H) {   // landscape / tablet: fit the height
            val s = H / p.h; val w = p.w * s
            return floatArrayOf((W - w) / 2, 0f, w, H, 0f)
        }
        // portrait: full width (or larger), the instrument centred a little below the middle,
        // then moved and scaled the way the person set it
        val s = W / p.w * userScale
        val w = p.w * s; val h = p.h * s; val x = (W - w) / 2
        val off = userOffset
        var y = H * (.52f + off) - p.cy * h
        y = min(y, H * (.985f + max(off, 0f)) - p.bot * h)   // keep the instrument off the screen bottom
        val fd = ((H - (y + h)) / (H * .04f)).coerceIn(0f, 1f)  // photo's bottom edge on screen: fade it
        return floatArrayOf(x, y, w, h, fd)
    }

    fun release() { io.shutdownNow() }
}
