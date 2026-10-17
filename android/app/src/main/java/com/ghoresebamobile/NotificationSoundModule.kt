package com.ghoresebamobile

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Intent
import android.provider.Settings
import android.util.Log
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * Small native bridge that exposes the state of the app's push-notification
 * channel ("new_assignments") to the JS side so the UI can tell the provider
 * whether their new-job alerts will actually make a sound.
 *
 * Android does NOT let an app change an existing channel's sound program-
 * atically (the user owns that setting), so we can only:
 *   - report whether the channel currently plays sound, and
 *   - deep-link straight into the system's notification settings for this
 *     app so the user can flip the toggle with one tap.
 */
class NotificationSoundModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = NAME

    @ReactMethod
    fun isSoundEnabled(promise: Promise) {
        try {
            val manager = reactApplicationContext.getSystemService(
                NotificationManager::class.java,
            )
            val channel = manager.getNotificationChannel(CHANNEL_ID)
            if (channel == null) {
                // Channel not created yet — treat as "sound on" so the UI
                // doesn't nag before the app has ever been launched.
                promise.resolve(true)
                return
            }
            // Importance NONE = user muted the whole channel. A null sound
            // also means silent (explicitly toggled off by the user).
            val soundEnabled =
                channel.importance != NotificationManager.IMPORTANCE_NONE &&
                    channel.sound != null
            promise.resolve(soundEnabled)
        } catch (e: Exception) {
            Log.w(NAME, "isSoundEnabled failed", e)
            promise.resolve(true) // fail open — never nag on an error
        }
    }

    @ReactMethod
    fun openNotificationSettings() {
        try {
            val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                putExtra(Settings.EXTRA_APP_PACKAGE, reactApplicationContext.packageName)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactApplicationContext.startActivity(intent)
        } catch (e: Exception) {
            Log.w(NAME, "openNotificationSettings failed", e)
        }
    }

    companion object {
        const val NAME = "NotificationSound"
        const val CHANNEL_ID = "new_assignments"
    }
}
