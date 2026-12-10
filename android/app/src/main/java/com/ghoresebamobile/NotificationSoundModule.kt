package com.ghoresebamobile

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.util.Log
import androidx.core.app.NotificationCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.lang.ref.WeakReference
import java.util.concurrent.atomic.AtomicInteger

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

    init {
        activeContextRef = WeakReference(reactContext)
    }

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

    /**
     * Post a real Android heads-up system notification (with sound & tray
     * entry) on the `new_assignments` channel when an FCM push arrives while
     * the app is already in the foreground.
     */
    @ReactMethod
    fun showLocalNotification(title: String, body: String, dataJson: String?) {
        try {
            val context = reactApplicationContext
            val manager = context.getSystemService(NotificationManager::class.java)
            val notificationId = nextNotificationId.incrementAndGet()

            val tapIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                if (!dataJson.isNullOrBlank()) {
                    putExtra(EXTRA_LOCAL_NOTIFICATION_DATA, dataJson)
                }
            }

            val pendingIntent = PendingIntent.getActivity(
                context,
                notificationId,
                tapIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )

            val soundUri = Uri.parse("android.resource://${context.packageName}/${R.raw.new_job}")

            val builder = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title.ifBlank { "Ghore Seba" })
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setSound(soundUri)
                .setVibrate(longArrayOf(0, 250, 150, 250))
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)

            manager.notify(notificationId, builder.build())
        } catch (e: Exception) {
            Log.w(NAME, "showLocalNotification failed", e)
        }
    }

    companion object {
        const val NAME = "NotificationSound"
        const val CHANNEL_ID = "new_assignments"
        const val EXTRA_LOCAL_NOTIFICATION_DATA = "ghore_seba_local_notification_data"
        const val EVENT_LOCAL_NOTIFICATION_TAPPED = "localNotificationTapped"

        private val nextNotificationId = AtomicInteger(1000)
        @Volatile
        private var activeContextRef: WeakReference<ReactApplicationContext>? = null

        fun emitLocalNotificationTap(dataJson: String) {
            try {
                val ctx = activeContextRef?.get() ?: return
                if (ctx.hasActiveReactInstance()) {
                    ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                        .emit(EVENT_LOCAL_NOTIFICATION_TAPPED, dataJson)
                }
            } catch (e: Exception) {
                Log.w(NAME, "emitLocalNotificationTap failed", e)
            }
        }
    }
}
