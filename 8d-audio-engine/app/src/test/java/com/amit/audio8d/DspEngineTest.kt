package com.amit.audio8d

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.sin

class DspEngineTest {

    @Test fun panCenterIsEqualPower() {
        val g = DspEngine().panGains(0f)
        assertEquals(g[0], g[1], 0.0001f)
        assertEquals(1.0, (g[0] * g[0] + g[1] * g[1]).toDouble(), 0.001)
    }

    @Test fun panHardLeftAndRight() {
        val dsp = DspEngine()
        val l = dsp.panGains(-1f); val r = dsp.panGains(1f)
        assertTrue(l[0] > 0.99f && l[1] < 0.01f)
        assertTrue(r[1] > 0.99f && r[0] < 0.01f)
    }

    @Test fun leftToRightMovesEnergyBetweenEars() {
        val dsp = DspEngine(48000)
        dsp.mode = AudioMode.LEFT_TO_RIGHT
        dsp.intensity = 1f
        dsp.speedHz = 0.25f // 4s cycle
        // 2 seconds of constant stereo tone; compare energy first vs second half-cycle peaks
        val frames = 48000 * 2
        val buf = FloatArray(frames * 2) { 0.5f }
        dsp.process(buf)
        fun energy(fromFrame: Int, toFrame: Int, ch: Int): Double {
            var e = 0.0
            for (f in fromFrame until toFrame) { val v = buf[f * 2 + ch]; e += v * v }
            return e
        }
        // Around phase PI/2 (t=1s) pan is hard right; around 3PI/2 would be left (t=3s, beyond buffer)
        val rightEnergyAt1s = energy(48000 - 2400, 48000 + 2400, 1)
        val leftEnergyAt1s = energy(48000 - 2400, 48000 + 2400, 0)
        assertTrue("right should dominate at t=1s: R=$rightEnergyAt1s L=$leftEnergyAt1s",
            rightEnergyAt1s > leftEnergyAt1s * 4)
    }

    @Test fun spatial360RotatesAndStaysBounded() {
        val dsp = DspEngine(48000)
        dsp.mode = AudioMode.SPATIAL_360
        dsp.intensity = 1f
        dsp.speedHz = 0.25f
        val frames = 48000 * 4
        val buf = FloatArray(frames * 2) { i -> (0.6 * sin(i * 0.05)).toFloat() }
        dsp.process(buf)
        var peak = 0f
        for (v in buf) { val a = abs(v); if (a > peak) peak = a }
        assertTrue("output must stay bounded, peak=$peak", peak <= 1.0f)
        assertTrue("output must not be silent", peak > 0.1f)
    }

    @Test fun zeroIntensityIsPassthrough() {
        val dsp = DspEngine(48000)
        dsp.intensity = 0f
        val buf = floatArrayOf(0.1f, -0.2f, 0.3f, -0.4f)
        val copy = buf.copyOf()
        dsp.process(buf)
        assertTrue(buf.contentEquals(copy))
    }

    @Test fun softClipLimits() {
        val dsp = DspEngine()
        assertTrue(dsp.softClip(5f) <= 1.0f)
        assertTrue(dsp.softClip(-5f) >= -1.0f)
        assertEquals(0.5f, dsp.softClip(0.5f), 0.0001f)
    }
}
