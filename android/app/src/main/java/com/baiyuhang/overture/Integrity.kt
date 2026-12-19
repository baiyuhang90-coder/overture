package com.baiyuhang.overture

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import java.security.MessageDigest

/**
 * The author's name is part of the work. If the app was re-packed by someone else (another signing key)
 * or the credit was edited, the app and the wallpaper show only who made it and where the original is.
 */
object Integrity {
    private val K = "HushBaiYuhang2026".toByteArray()
    private val E_CREDITS = byteArrayOf(-83,-30,-42,-45,-70,117,-13,66,58,95,-65,-107,-83,73,44,66,-26,-123,-20,30,-31,117,75,69,62,-29,-83,-92,-118,3,9,76,-14,44,-8,-49,15,-5,80,114,-69,-19,17,56,84,105,-112,-25,-52,-3,92,0,74,113,-123,-123,-52,-22,127,49,66,102,-52,-94,-105,-103,-87,71,27,94,108,-107,-38,-44,-26,108,3,90,122,-33,-114,-120,-74,94,116,100,21,56,105,-91,-75,92,79,0,42,7,87,101,9,99,-87,-27,-102,-90,8,95,20,112,-62,-9,-64,-116,104,39,32,95,-38,-123,-11,-57,96,87,75,47,-52)
    private val E_SIGN = byteArrayOf(-81,-13,-16,21,-37,84,84,-96,101,-9,-3,-40,-109,33,102,94,90,103,-66,-83,-123)
    private val E_AUTHOR = byteArrayOf(-83,-30,-42,-45,-70,117,-13,66,58,95,-65,-107,-83,73,44,66,-26,-123,-20,30,-31,117,75,69,62,-29,-83,-92,-118,3,9,76,55,103,-47,-96,-89,-71)
    private const val H_CREDITS = "a63dce7c15223a9caa694a5c9bc20fe29922246adc376e880a3c06724316243d"
    private const val H_SIGN = "f28d27e5ae1703f06a989201e637e31fbeb699ee614a17c72ccc30d31e2856df"
    private const val H_AUTHOR = "dc3ac3814beae41753828fe073ca85d82c6cf20573b8e8dccc9c9981e1c5ad2d"
    /** SHA-256 of Bai Yuhang's signing certificate */
    private const val CERT = "23867426465aa5a33e7d33339f0d52b4e3bb30887d31993cca984af7144fc15d"

    const val ORIGINAL = "baiyuhang90-coder.github.io/overture/hush"

    private fun dec(e: ByteArray): String =
        String(ByteArray(e.size) { i -> (e[i].toInt() xor K[i % K.size].toInt() xor (i * 31 and 0xff)).toByte() }, Charsets.UTF_8)

    private fun sha(b: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(b).joinToString("") { "%02x".format(it) }

    val credits: String get() = dec(E_CREDITS)
    val sign: String get() = dec(E_SIGN)
    private val author: String get() = dec(E_AUTHOR)

    /** what is shown instead of the light when the copy is not the original */
    val warning: String get() = "此版本已被篡改\nThis copy has been modified\n\n原作者　白 宇 航\nOriginal author: Bai Yuhang\n\n原版　$ORIGINAL"

    /** packaging turns the full-width space into a plain one: compare text, not spacing */
    private fun norm(t: String) = t.replace(Regex("[\\s\u3000\u00a0]+"), " ").trim()

    @Volatile private var cached: Boolean? = null

    fun ok(ctx: Context): Boolean {
        cached?.let { return it }
        val r = textOk(ctx) && certOk(ctx)
        cached = r
        return r
    }

    private fun textOk(ctx: Context): Boolean = try {
        sha(credits.toByteArray()) == H_CREDITS &&
            sha(sign.toByteArray()) == H_SIGN &&
            sha(author.toByteArray()) == H_AUTHOR &&
            norm(ctx.getString(R.string.author)) == norm(author)   // the wallpaper picker shows this one
    } catch (_: Exception) { false }

    @Suppress("DEPRECATION")
    private fun certOk(ctx: Context): Boolean {
        val sigs = try {
            val pm = ctx.packageManager
            if (Build.VERSION.SDK_INT >= 28) {
                val si = pm.getPackageInfo(ctx.packageName, PackageManager.GET_SIGNING_CERTIFICATES).signingInfo
                    ?: return true
                if (si.hasMultipleSigners()) si.apkContentsSigners else si.signingCertificateHistory
            } else pm.getPackageInfo(ctx.packageName, PackageManager.GET_SIGNATURES).signatures
        } catch (_: Exception) { return true }   // never lock out a real copy because the system could not answer
        if (sigs.isNullOrEmpty()) return true
        return sigs.any { sha(it.toByteArray()) == CERT }
    }
}
