package com.amit.audio8d

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast

class MainActivity : Activity() {

    private var mode = AudioMode.SPATIAL_360
    private var source = AudioSource.CAPTURE
    private var intensity = 0.8f
    private var speedHz = 0.12f
    private var fileUri: Uri? = null

    private lateinit var statusView: TextView
    private lateinit var btView: TextView
    private lateinit var startBtn: Button
    private lateinit var mode360Btn: Button
    private lateinit var modeLrBtn: Button
    private lateinit var srcCaptureBtn: Button
    private lateinit var srcFileBtn: Button
    private lateinit var fileLabel: TextView

    private val mint = Color.parseColor("#2EE59D")
    private val bg = Color.parseColor("#050505")
    private val card = Color.parseColor("#121212")
    private val muted = Color.parseColor("#9AA0A6")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        buildUi()
        AudioEngineService.stateListener = { runOnUiThread { refresh() } }
        refresh()
    }

    override fun onDestroy() {
        if (AudioEngineService.stateListener != null) AudioEngineService.stateListener = null
        super.onDestroy()
    }

    private fun pill(selected: Boolean): GradientDrawable = GradientDrawable().apply {
        cornerRadius = 999f
        setColor(if (selected) mint else card)
        setStroke(2, if (selected) mint else Color.parseColor("#2A2A2A"))
    }

    private fun label(text: String, size: Float, color: Int, bold: Boolean = false) = TextView(this).apply {
        this.text = text; textSize = size; setTextColor(color)
        if (bold) typeface = Typeface.DEFAULT_BOLD
    }

    private fun choiceButton(text: String, onClick: () -> Unit) = Button(this).apply {
        this.text = text; textSize = 15f; isAllCaps = false
        setOnClickListener { onClick() }
    }

    private fun buildUi() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(bg)
            setPadding(48, 64, 48, 64)
        }
        root.addView(label("8D Audio Engine", 30f, Color.WHITE, true))
        root.addView(label("360° Spatial ane Left-to-Right audio effect — headphones ma sauthi saru lagshe", 14f, muted).apply {
            setPadding(0, 12, 0, 40)
        })

        root.addView(label("MODE", 12f, mint, true))
        val modeRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(0, 16, 0, 36) }
        mode360Btn = choiceButton("360° Spatial") { mode = AudioMode.SPATIAL_360; refresh(); pushUpdate() }
        modeLrBtn = choiceButton("Left-to-Right") { mode = AudioMode.LEFT_TO_RIGHT; refresh(); pushUpdate() }
        modeRow.addView(mode360Btn, LinearLayout.LayoutParams(0, -2, 1f).apply { marginEnd = 16 })
        modeRow.addView(modeLrBtn, LinearLayout.LayoutParams(0, -2, 1f))
        root.addView(modeRow)

        root.addView(label("AUDIO SOURCE", 12f, mint, true))
        val srcRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(0, 16, 0, 12) }
        srcCaptureBtn = choiceButton("Biji app nu music") { source = AudioSource.CAPTURE; refresh() }
        srcFileBtn = choiceButton("Mari file") { source = AudioSource.LOCAL_FILE; refresh() }
        srcRow.addView(srcCaptureBtn, LinearLayout.LayoutParams(0, -2, 1f).apply { marginEnd = 16 })
        srcRow.addView(srcFileBtn, LinearLayout.LayoutParams(0, -2, 1f))
        root.addView(srcRow)
        fileLabel = label("File pasand kareli nathi", 13f, muted)
        root.addView(fileLabel)
        root.addView(choiceButton("Audio file pasand karo") {
            val i = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE); type = "audio/*"
            }
            startActivityForResult(i, 42)
        }.apply { background = pill(false); setTextColor(Color.WHITE) })
        root.addView(label(
            "Note: YouTube Music jevi ketlik apps playback capture block kari shake chhe. " +
            "Evu thay to app status ma lakhshe — tyare 'Mari file' mode chokkas chalshe.",
            12f, muted
        ).apply { setPadding(0, 16, 0, 36) })

        root.addView(label("INTENSITY", 12f, mint, true))
        root.addView(SeekBar(this).apply {
            max = 100; progress = 80
            setOnSeekBarChangeListener(simpleSeek { intensity = it / 100f; pushUpdate() })
        })
        root.addView(label("SPEED", 12f, mint, true).apply { setPadding(0, 24, 0, 0) })
        root.addView(SeekBar(this).apply {
            max = 100; progress = 20
            setOnSeekBarChangeListener(simpleSeek { speedHz = 0.02f + (it / 100f) * 0.48f; pushUpdate() })
        })

        startBtn = Button(this).apply {
            textSize = 18f; isAllCaps = false; typeface = Typeface.DEFAULT_BOLD
            setPadding(0, 36, 0, 36)
            setOnClickListener { if (AudioEngineService.isRunning) stopEngine() else startEngine() }
        }
        root.addView(startBtn, LinearLayout.LayoutParams(-1, -2).apply { topMargin = 48 })

        btView = label("", 14f, Color.WHITE).apply { setPadding(0, 40, 0, 8) }
        root.addView(btView)
        statusView = label("", 14f, muted)
        root.addView(statusView)
        root.addView(label(
            "Support: YouTube @oneshot_ytss • Instagram @amit.shingad • Telegram @ai_to_make_master",
            11f, muted
        ).apply { gravity = Gravity.CENTER; setPadding(0, 48, 0, 0) })

        setContentView(ScrollView(this).apply { setBackgroundColor(bg); addView(root) })
    }

    private fun simpleSeek(onChange: (Int) -> Unit) = object : SeekBar.OnSeekBarChangeListener {
        override fun onProgressChanged(sb: SeekBar?, p: Int, fromUser: Boolean) { if (fromUser) onChange(p) }
        override fun onStartTrackingTouch(sb: SeekBar?) {}
        override fun onStopTrackingTouch(sb: SeekBar?) {}
    }

    private fun refresh() {
        mode360Btn.background = pill(mode == AudioMode.SPATIAL_360)
        mode360Btn.setTextColor(if (mode == AudioMode.SPATIAL_360) Color.BLACK else Color.WHITE)
        modeLrBtn.background = pill(mode == AudioMode.LEFT_TO_RIGHT)
        modeLrBtn.setTextColor(if (mode == AudioMode.LEFT_TO_RIGHT) Color.BLACK else Color.WHITE)
        srcCaptureBtn.background = pill(source == AudioSource.CAPTURE)
        srcCaptureBtn.setTextColor(if (source == AudioSource.CAPTURE) Color.BLACK else Color.WHITE)
        srcFileBtn.background = pill(source == AudioSource.LOCAL_FILE)
        srcFileBtn.setTextColor(if (source == AudioSource.LOCAL_FILE) Color.BLACK else Color.WHITE)
        startBtn.text = if (AudioEngineService.isRunning) "Bandh karo" else "Start karo"
        startBtn.background = pill(!AudioEngineService.isRunning)
        startBtn.setTextColor(if (AudioEngineService.isRunning) Color.WHITE else Color.BLACK)
        btView.text = AudioEngineService.bluetoothName?.let { "Bluetooth: $it connect chhe" }
            ?: "Bluetooth: connect nathi (headphones jodo to 8D effect saru lagshe)"
        statusView.text = "Status: ${AudioEngineService.statusText}"
    }

    private fun params(intent: Intent) = intent.apply {
        putExtra(AudioEngineService.EXTRA_MODE, mode.name)
        putExtra(AudioEngineService.EXTRA_INTENSITY, intensity)
        putExtra(AudioEngineService.EXTRA_SPEED, speedHz)
    }

    private fun pushUpdate() {
        if (AudioEngineService.isRunning) {
            startService(params(Intent(this, AudioEngineService::class.java)
                .setAction(AudioEngineService.ACTION_UPDATE)))
        }
    }

    private fun ensurePermissions(): Boolean {
        val needed = mutableListOf(Manifest.permission.RECORD_AUDIO)
        if (Build.VERSION.SDK_INT >= 33) needed.add(Manifest.permission.POST_NOTIFICATIONS)
        if (Build.VERSION.SDK_INT >= 31) needed.add(Manifest.permission.BLUETOOTH_CONNECT)
        val missing = needed.filter { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (missing.isNotEmpty()) { requestPermissions(missing.toTypedArray(), 7); return false }
        return true
    }

    private fun startEngine() {
        if (!ensurePermissions()) { Toast.makeText(this, "Permission aapo pachhi fari Start dabavo", Toast.LENGTH_LONG).show(); return }
        when (source) {
            AudioSource.CAPTURE -> {
                val mpm = getSystemService(MediaProjectionManager::class.java)
                startActivityForResult(mpm.createScreenCaptureIntent(), 100)
            }
            AudioSource.LOCAL_FILE -> {
                val uri = fileUri
                if (uri == null) { Toast.makeText(this, "Pehla audio file pasand karo", Toast.LENGTH_LONG).show(); return }
                startForegroundService(params(Intent(this, AudioEngineService::class.java)
                    .setAction(AudioEngineService.ACTION_START_FILE)
                    .putExtra(AudioEngineService.EXTRA_FILE_URI, uri.toString())))
            }
        }
    }

    private fun stopEngine() {
        startService(Intent(this, AudioEngineService::class.java).setAction(AudioEngineService.ACTION_STOP))
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        when (requestCode) {
            100 -> {
                if (resultCode == RESULT_OK && data != null) {
                    startForegroundService(params(Intent(this, AudioEngineService::class.java)
                        .setAction(AudioEngineService.ACTION_START_CAPTURE)
                        .putExtra(AudioEngineService.EXTRA_RESULT_CODE, resultCode)
                        .putExtra(AudioEngineService.EXTRA_RESULT_DATA, data)))
                } else {
                    Toast.makeText(this, "Capture permission nakaari — effect chalu nahi thay", Toast.LENGTH_LONG).show()
                }
            }
            42 -> {
                if (resultCode == RESULT_OK) {
                    fileUri = data?.data
                    fileUri?.let {
                        contentResolver.takePersistableUriPermission(it, Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        fileLabel.text = "File: ${it.lastPathSegment ?: it}"
                        source = AudioSource.LOCAL_FILE; refresh()
                    }
                }
            }
        }
    }
}
