package com.amit.audio8d

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

enum class AudioMode { SPATIAL_360, LEFT_TO_RIGHT }

/**
 * Real-time stereo DSP for the two 8D modes. Pure Kotlin, no Android deps,
 * so the math is unit-testable on the JVM.
 *
 * LEFT_TO_RIGHT: equal-power stereo panning driven by a sine LFO.
 * SPATIAL_360: rotating virtual source — interaural level difference (ILD,
 * equal-power pan by azimuth) + interaural time difference (ITD, fractional
 * delay line per ear, max ~0.7 ms) + slight rear attenuation when the source
 * passes behind the listener. This is a binaural-style simulation, not HRTF
 * convolution; it works best on headphones.
 */
class DspEngine(private val sampleRate: Int = 48000) {

    @Volatile var mode: AudioMode = AudioMode.SPATIAL_360
    /** 0..1 — how strong the effect is. 0 = dry passthrough. */
    @Volatile var intensity: Float = 0.8f
    /** Rotation/pan cycles per second, 0.02..1.0 (UI slider maps here). */
    @Volatile var speedHz: Float = 0.12f

    private var phase: Double = 0.0 // radians

    // ITD delay lines (circular), one per ear.
    private val maxDelaySamples = (sampleRate * 0.0007).toInt().coerceAtLeast(1) // ~0.7 ms
    private val delayL = FloatArray(maxDelaySamples + 2)
    private val delayR = FloatArray(maxDelaySamples + 2)
    private var delayPos = 0

    fun reset() {
        phase = 0.0
        delayL.fill(0f); delayR.fill(0f); delayPos = 0
    }

    /** Equal-power pan gains for pan in [-1, 1]. Returns [left, right]. */
    fun panGains(pan: Float): FloatArray {
        val p = pan.coerceIn(-1f, 1f)
        val angle = (p + 1f) * (PI / 4.0) // 0..PI/2
        return floatArrayOf(cos(angle).toFloat(), sin(angle).toFloat())
    }

    private fun readDelayed(buf: FloatArray, delaySamples: Float): Float {
        val size = buf.size
        val whole = delaySamples.toInt()
        val frac = delaySamples - whole
        val i0 = ((delayPos - whole) % size + size) % size
        val i1 = ((delayPos - whole - 1) % size + size) % size
        return buf[i0] * (1f - frac) + buf[i1] * frac
    }

    /**
     * Process interleaved stereo float PCM in place.
     * [frames] = number of stereo frames in [buffer] starting at [offset].
     */
    fun process(buffer: FloatArray, offset: Int = 0, frames: Int = (buffer.size - offset) / 2) {
        val inten = intensity.coerceIn(0f, 1f)
        if (inten <= 0.001f) { advancePhase(frames); return }
        val phaseInc = 2.0 * PI * speedHz.coerceIn(0.0f, 2.0f) / sampleRate
        var idx = offset
        for (f in 0 until frames) {
            val inL = buffer[idx]
            val inR = buffer[idx + 1]
            // Mono-ize partially for the moving source so the image actually
            // travels; keep some original stereo width.
            val mono = (inL + inR) * 0.5f
            val srcL = inL * (1f - inten * 0.7f) + mono * (inten * 0.7f)
            val srcR = inR * (1f - inten * 0.7f) + mono * (inten * 0.7f)

            when (mode) {
                AudioMode.LEFT_TO_RIGHT -> {
                    val pan = (sin(phase) * inten).toFloat()
                    val g = panGains(pan)
                    // Normalize so center stays ~unity loudness.
                    val norm = 1.0f / sqrt(0.5f)
                    buffer[idx] = softClip(srcL * g[0] * norm * 0.85f + inL * (1f - inten) * 0.15f)
                    buffer[idx + 1] = softClip(srcR * g[1] * norm * 0.85f + inR * (1f - inten) * 0.15f)
                }
                AudioMode.SPATIAL_360 -> {
                    // Azimuth: 0 = front, PI/2 = right, PI = back, 3PI/2 = left.
                    val azimuth = phase
                    val pan = (sin(azimuth) * inten).toFloat()
                    val g = panGains(pan)
                    val norm = 1.0f / sqrt(0.5f)
                    // Rear attenuation + slight lowpass feel via level drop.
                    val rear = cos(azimuth).toFloat() // 1 front, -1 back
                    val rearGain = 1f - inten * 0.25f * (0.5f - 0.5f * rear)
                    // ITD: ear farther from source is delayed.
                    val itd = (sin(azimuth) * inten).toFloat() // -1..1
                    val delayLeft = if (itd > 0) itd * maxDelaySamples else 0f
                    val delayRight = if (itd < 0) -itd * maxDelaySamples else 0f

                    delayL[delayPos] = srcL
                    delayR[delayPos] = srcR
                    val dL = readDelayed(delayL, delayLeft)
                    val dR = readDelayed(delayR, delayRight)
                    delayPos = (delayPos + 1) % delayL.size

                    buffer[idx] = softClip(dL * g[0] * norm * rearGain * 0.85f)
                    buffer[idx + 1] = softClip(dR * g[1] * norm * rearGain * 0.85f)
                }
            }
            phase += phaseInc
            if (phase > 2.0 * PI) phase -= 2.0 * PI
            idx += 2
        }
    }

    private fun advancePhase(frames: Int) {
        phase += 2.0 * PI * speedHz / sampleRate * frames
        phase %= (2.0 * PI)
    }

    /** Gentle tanh-like limiter so boosted panning never hard-clips. */
    fun softClip(x: Float): Float {
        val ax = if (x < 0) -x else x
        return if (ax <= 0.9f) x else {
            val s = if (x < 0) -1f else 1f
            s * (0.9f + 0.1f * (1f - 1f / (1f + (ax - 0.9f) * 5f)))
        }
    }
}
