package com.baiyuhang.overture

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.sqrt

/** Left/right and front/back tilt in degrees, the same sense as the browser's gamma / beta. */
class Tilt(ctx: Context, private val onTilt: (gamma: Float, beta: Float) -> Unit) : SensorEventListener {
    private val sm = ctx.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val sensor: Sensor? = sm.getDefaultSensor(Sensor.TYPE_GRAVITY) ?: sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)

    fun start() { sensor?.let { sm.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME) } }
    fun stop() { sm.unregisterListener(this) }

    override fun onSensorChanged(e: SensorEvent) {
        val x = e.values[0]; val y = e.values[1]; val z = e.values[2]
        val g = sqrt(x * x + y * y + z * z).takeIf { it > 1e-3f } ?: return
        // right edge down -> positive, works both flat and upright
        val gamma = Math.toDegrees(asin((-x / g).coerceIn(-1f, 1f).toDouble())).toFloat()
        // flat = 0, upright = 90
        val beta = Math.toDegrees(atan2(y.toDouble(), z.toDouble())).toFloat()
        onTilt(gamma, beta)
    }

    override fun onAccuracyChanged(s: Sensor?, a: Int) {}
}
