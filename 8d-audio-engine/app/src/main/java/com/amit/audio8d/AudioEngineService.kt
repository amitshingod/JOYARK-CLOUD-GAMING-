package com.amit.audio8d

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.os.Process
import android.util.Log
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.concurrent.thread

enum class AudioSource { CAPTURE, LOCAL_FILE }

/**
 * Foreground service running the real-time pipeline:
 *   AudioRecord (AudioPlaybackCapture) -> DspEngine -> AudioTrack
 * or
 *   MediaCodec decode of a local file -> DspEngine -> AudioTrack
 *
 * Honest limitation: playback capture only receives audio from apps that
 * allow it (allowAudioPlaybackCapture). Apps that opt out produce silence;
 * we detect sustained silence and report it instead of pretending it works.
 * The original app audio also keeps playing — Android gives no way to mute
 * another app — so capture mode is best used with the source app volume
 * managed by the user; local-file mode has no such issue.
 */
class AudioEngineService : Service() {

    companion object {
        const val ACTION_START_CAPTURE = "com.amit.audio8d.START_CAPTURE"
        const val ACTION_START_FILE = "com.amit.audio8d.START_FILE"
        const val ACTION_STOP = "com.amit.audio8d.STOP"
        const val ACTION_UPDATE = "com.amit.audio8d.UPDATE"
        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"
        const val EXTRA_FILE_URI = "file_uri"
        const val EXTRA_MODE = "mode"
        const val EXTRA_INTENSITY = "intensity"
        const val EXTRA_SPEED = "speed"
        private const val CHANNEL_ID = "audio8d"
        private const val NOTIF_ID = 8
        private const val TAG = "Audio8D"
        const val SAMPLE_RATE = 48000

        @Volatile var isRunning = false
        @Volatile var statusText = "Bandh chhe"
        @Volatile var activeSource: AudioSource? = null
        @Volatile var bluetoothName: String? = null
        var stateListener: (() -> Unit)? = null

        fun notifyState() { stateListener?.invoke() }
    }

    private val dsp = DspEngine(SAMPLE_RATE)
    @Volatile private var running = false
    private var worker: Thread? = null
    private var projection: MediaProjection? = null
    private var audioTrack: AudioTrack? = null
    private var audioRecord: AudioRecord? = null
    private lateinit var audioManager: AudioManager
    private var focusRequest: AudioFocusRequest? = null

    private val deviceCallback = object : AudioDeviceCallback() {
        override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>) { updateBluetooth() }
        override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>) { updateBluetooth() }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        audioManager = getSystemService(AudioManager::class.java)
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL_ID, "8D Audio Engine", NotificationManager.IMPORTANCE_LOW)
        )
        audioManager.registerAudioDeviceCallback(deviceCallback, null)
        updateBluetooth()
    }

    override fun onDestroy() {
        stopPipeline()
        audioManager.unregisterAudioDeviceCallback(deviceCallback)
        super.onDestroy()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_UPDATE -> {
                applyParams(intent)
                if (running) updateNotification()
            }
            ACTION_STOP -> {
                stopPipeline()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
            ACTION_START_CAPTURE -> {
                applyParams(intent)
                val code = intent.getIntExtra(EXTRA_RESULT_CODE, 0)
                @Suppress("DEPRECATION")
                val data: Intent? = intent.getParcelableExtra(EXTRA_RESULT_DATA)
                if (data == null) { setStatus("Capture permission malyu nahi"); stopSelf(); return START_NOT_STICKY }
                startForegroundCompat(mediaProjection = true)
                val mpm = getSystemService(MediaProjectionManager::class.java)
                projection = mpm.getMediaProjection(code, data)
                projection?.registerCallback(object : MediaProjection.Callback() {
                    override fun onStop() { stopPipeline(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }
                }, null)
                startCapturePipeline()
            }
            ACTION_START_FILE -> {
                applyParams(intent)
                val uri = intent.getStringExtra(EXTRA_FILE_URI)?.let { Uri.parse(it) }
                if (uri == null) { setStatus("File pasand karo"); stopSelf(); return START_NOT_STICKY }
                startForegroundCompat(mediaProjection = false)
                startFilePipeline(uri)
            }
        }
        return START_STICKY
    }

    private fun applyParams(intent: Intent) {
        intent.getStringExtra(EXTRA_MODE)?.let {
            dsp.mode = runCatching { AudioMode.valueOf(it) }.getOrDefault(dsp.mode)
        }
        if (intent.hasExtra(EXTRA_INTENSITY)) dsp.intensity = intent.getFloatExtra(EXTRA_INTENSITY, dsp.intensity)
        if (intent.hasExtra(EXTRA_SPEED)) dsp.speedHz = intent.getFloatExtra(EXTRA_SPEED, dsp.speedHz)
    }

    private fun startForegroundCompat(mediaProjection: Boolean) {
        val type = if (mediaProjection) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
                   else ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, buildNotification(), type)
        else startForeground(NOTIF_ID, buildNotification())
    }

    private fun buildNotification(): Notification {
        val stopIntent = PendingIntent.getService(
            this, 1, Intent(this, AudioEngineService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val openIntent = PendingIntent.getActivity(
            this, 2, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val modeName = if (dsp.mode == AudioMode.SPATIAL_360) "360° Spatial" else "Left-to-Right"
        return Notification.Builder(this, CHANNEL_ID)
            .setContentTitle("8D Audio Engine — $modeName")
            .setContentText(statusText)
            .setSmallIcon(R.drawable.ic_launcher)
            .setContentIntent(openIntent)
            .addAction(Notification.Action.Builder(null, "Bandh karo", stopIntent).build())
            .setOngoing(true)
            .build()
    }

    private fun updateNotification() {
        getSystemService(NotificationManager::class.java).notify(NOTIF_ID, buildNotification())
    }

    private fun setStatus(text: String) {
        statusText = text
        notifyState()
        if (running) updateNotification()
    }

    private fun updateBluetooth() {
        val bt = audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS).firstOrNull {
            it.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP || it.type == AudioDeviceInfo.TYPE_BLE_HEADSET
        }
        bluetoothName = bt?.productName?.toString()
        notifyState()
    }

    private fun requestFocus(): Boolean {
        val attrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build()
        focusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(attrs)
            .setOnAudioFocusChangeListener { change ->
                if (change == AudioManager.AUDIOFOCUS_LOSS) setStatus("Audio focus gayu — biji app vaage chhe")
            }
            .build()
        return audioManager.requestAudioFocus(focusRequest!!) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    }

    private fun newAudioTrack(): AudioTrack {
        val minBuf = AudioTrack.getMinBufferSize(
            SAMPLE_RATE, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_FLOAT
        )
        return AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    // CRITICAL anti-feedback: our processed output must never be
                    // captured by AudioPlaybackCapture (including by ourselves),
                    // otherwise it loops through the DSP and repeats endlessly.
                    .setAllowedCapturePolicy(AudioAttributes.ALLOW_CAPTURE_BY_NONE)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setSampleRate(SAMPLE_RATE)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO)
                    .setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
                    .build()
            )
            .setBufferSizeInBytes(maxOf(minBuf, SAMPLE_RATE / 5 * 8)) // ~200ms
            .setTransferMode(AudioTrack.MODE_STREAM)
            .setPerformanceMode(AudioTrack.PERFORMANCE_MODE_LOW_LATENCY)
            .build()
    }

    private fun startCapturePipeline() {
        stopWorkerOnly()
        val proj = projection ?: run { setStatus("Capture permission nathi"); return }
        requestFocus()
        running = true; isRunning = true; activeSource = AudioSource.CAPTURE
        dsp.reset()
        worker = thread(name = "8d-capture", priority = Thread.MAX_PRIORITY) {
            try {
                val config = AudioPlaybackCaptureConfiguration.Builder(proj)
                    .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                    .addMatchingUsage(AudioAttributes.USAGE_GAME)
                    // CRITICAL anti-feedback: never capture our own app's output.
                    // Without this, the processed AudioTrack output (USAGE_MEDIA)
                    // is re-captured and looped through the DSP, repeating one
                    // line 20-25 times even after the source is paused.
                    .excludeUid(Process.myUid())
                    .build()
                val minBuf = AudioRecord.getMinBufferSize(
                    SAMPLE_RATE, AudioFormat.CHANNEL_IN_STEREO, AudioFormat.ENCODING_PCM_FLOAT
                )
                val record = AudioRecord.Builder()
                    .setAudioPlaybackCaptureConfig(config)
                    .setAudioFormat(
                        AudioFormat.Builder()
                            .setSampleRate(SAMPLE_RATE)
                            .setChannelMask(AudioFormat.CHANNEL_IN_STEREO)
                            .setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
                            .build()
                    )
                    .setBufferSizeInBytes(maxOf(minBuf, SAMPLE_RATE / 5 * 8))
                    .build()
                audioRecord = record
                val track = newAudioTrack(); audioTrack = track
                record.startRecording(); track.play()
                setStatus("Capture chalu — biji app ma music vagado")
                val buf = FloatArray(1024 * 2)
                var silentFrames = 0L
                var warnedSilence = false
                var flushedOnSilence = false
                while (running) {
                    val read = record.read(buf, 0, buf.size, AudioRecord.READ_BLOCKING)
                    if (read <= 0) { if (running) Thread.sleep(10); continue }
                    val frames = read / 2
                    var peak = 0f
                    for (i in 0 until read) { val a = kotlin.math.abs(buf[i]); if (a > peak) peak = a }
                    if (peak < 0.0005f) {
                        silentFrames += frames
                        // Safety: source paused/silent -> flush queued output so
                        // any repeats die immediately instead of trailing on.
                        if (!flushedOnSilence && silentFrames > SAMPLE_RATE / 2L) {
                            flushedOnSilence = true
                            try { track.pause(); track.flush(); track.play() } catch (_: Exception) {}
                        }
                        if (!warnedSilence && silentFrames > SAMPLE_RATE * 6L) {
                            warnedSilence = true
                            setStatus("Audio nathi maltu — app capture block karti hoy shake (YouTube Music jevi apps opt-out kari shake). Local file mode try karo.")
                        }
                    } else { silentFrames = 0; flushedOnSilence = false; if (warnedSilence) { warnedSilence = false; setStatus("Capture chalu — 8D effect laage chhe") } }
                    dsp.process(buf, 0, frames)
                    track.write(buf, 0, read, AudioTrack.WRITE_BLOCKING)
                }
            } catch (e: Exception) {
                Log.e(TAG, "capture failed", e)
                setStatus("Capture error: ${e.message}")
            } finally {
                releaseAudio()
            }
        }
        notifyState()
    }

    private fun startFilePipeline(uri: Uri) {
        stopWorkerOnly()
        requestFocus()
        running = true; isRunning = true; activeSource = AudioSource.LOCAL_FILE
        dsp.reset()
        worker = thread(name = "8d-file", priority = Thread.MAX_PRIORITY) {
            try {
                setStatus("File vaage chhe — 8D effect sathe")
                decodeAndPlay(uri)
                if (running) setStatus("File puru thayu")
            } catch (e: Exception) {
                Log.e(TAG, "file playback failed", e)
                setStatus("File error: ${e.message}")
            } finally {
                running = false; isRunning = false; activeSource = null
                releaseAudio(); notifyState()
                stopForeground(STOP_FOREGROUND_REMOVE); stopSelf()
            }
        }
        notifyState()
    }

    /** Decode any MediaCodec-supported audio file to stereo float PCM, DSP, play. Loops until stopped. */
    private fun decodeAndPlay(uri: Uri) {
        val track = newAudioTrack(); audioTrack = track; track.play()
        while (running) {
            val extractor = MediaExtractor()
            extractor.setDataSource(this, uri, null)
            var audioTrackIndex = -1
            var format: MediaFormat? = null
            for (i in 0 until extractor.trackCount) {
                val f = extractor.getTrackFormat(i)
                if (f.getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true) {
                    audioTrackIndex = i; format = f; break
                }
            }
            if (audioTrackIndex < 0 || format == null) { extractor.release(); throw IllegalStateException("Aa file ma audio nathi") }
            extractor.selectTrack(audioTrackIndex)
            val mime = format.getString(MediaFormat.KEY_MIME)!!
            val srcRate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            val srcChannels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            val codec = MediaCodec.createDecoderByType(mime)
            codec.configure(format, null, null, 0)
            codec.start()
            val info = MediaCodec.BufferInfo()
            var inputDone = false
            var outputDone = false
            val pcm = FloatArray(8192 * 2)
            while (running && !outputDone) {
                if (!inputDone) {
                    val inIdx = codec.dequeueInputBuffer(10_000)
                    if (inIdx >= 0) {
                        val inBuf = codec.getInputBuffer(inIdx)!!
                        val size = extractor.readSampleData(inBuf, 0)
                        if (size < 0) {
                            codec.queueInputBuffer(inIdx, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                            inputDone = true
                        } else {
                            codec.queueInputBuffer(inIdx, 0, size, extractor.sampleTime, 0)
                            extractor.advance()
                        }
                    }
                }
                val outIdx = codec.dequeueOutputBuffer(info, 10_000)
                if (outIdx >= 0) {
                    val outBuf: ByteBuffer = codec.getOutputBuffer(outIdx)!!
                    outBuf.order(ByteOrder.LITTLE_ENDIAN)
                    val isFloat = codec.outputFormat.containsKey(MediaFormat.KEY_PCM_ENCODING) &&
                        codec.outputFormat.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT
                    val frames = if (isFloat) info.size / (4 * srcChannels) else info.size / (2 * srcChannels)
                    var p = 0
                    // Nearest-neighbour resample to 48 kHz stereo.
                    val outFrames = (frames.toLong() * SAMPLE_RATE / srcRate).toInt()
                    var produced = 0
                    while (produced < outFrames && running) {
                        val chunk = minOf(outFrames - produced, pcm.size / 2)
                        for (f in 0 until chunk) {
                            val srcFrame = ((produced + f).toLong() * srcRate / SAMPLE_RATE).toInt().coerceAtMost(frames - 1)
                            val l: Float; val r: Float
                            if (isFloat) {
                                l = outBuf.getFloat(info.offset + srcFrame * srcChannels * 4)
                                r = if (srcChannels > 1) outBuf.getFloat(info.offset + (srcFrame * srcChannels + 1) * 4) else l
                            } else {
                                l = outBuf.getShort(info.offset + srcFrame * srcChannels * 2) / 32768f
                                r = if (srcChannels > 1) outBuf.getShort(info.offset + (srcFrame * srcChannels + 1) * 2) / 32768f else l
                            }
                            pcm[p++] = l; pcm[p++] = r
                        }
                        dsp.process(pcm, 0, chunk)
                        audioTrack?.write(pcm, 0, chunk * 2, AudioTrack.WRITE_BLOCKING)
                        produced += chunk; p = 0
                    }
                    codec.releaseOutputBuffer(outIdx, false)
                    if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
                }
            }
            codec.stop(); codec.release(); extractor.release()
            // loop the file until user stops
        }
    }

    private fun stopWorkerOnly() {
        running = false
        worker?.join(1500)
        worker = null
        releaseAudio()
    }

    private fun releaseAudio() {
        try { audioRecord?.stop() } catch (_: Exception) {}
        audioRecord?.release(); audioRecord = null
        try { audioTrack?.pause(); audioTrack?.flush(); audioTrack?.stop() } catch (_: Exception) {}
        audioTrack?.release(); audioTrack = null
    }

    private fun stopPipeline() {
        running = false; isRunning = false; activeSource = null
        worker?.join(1500); worker = null
        releaseAudio()
        projection?.stop(); projection = null
        focusRequest?.let { audioManager.abandonAudioFocusRequest(it) }
        setStatus("Bandh chhe")
        notifyState()
    }
}
