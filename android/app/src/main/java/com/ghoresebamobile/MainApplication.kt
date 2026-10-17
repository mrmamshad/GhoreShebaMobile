package com.ghoresebamobile

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.media.AudioAttributes
import android.net.Uri
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Register the local DownloadsSaver native module which writes
          // generated PDF invoices into the phone's public Downloads
          // folder via MediaStore. Local modules aren't autolinked.
          add(DownloadsSaverPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    createNotificationChannels()
    loadReactNative(this)
  }

  /**
   * Notification channels are created once per channel id (re-creating an
   * existing channel is a no-op) and must exist before the first FCM push
   * arrives — Android drops the custom sound/behaviour for a push that
   * references a missing channel. IMPORTANCE_HIGH makes the notification
   * play sound + heads-up display even when the app is backgrounded.
   * Matches the channel id set in AndroidManifest (default_notification_
   * channel_id) and the one the backend targets in FcmSender.
   *
   * Sound is set EXPLICITLY to a bundled raw resource. Some OEMs (MIUI /
   * Xiaomi) ignore the channel's inherited sound for FCM-synthesised
   * notifications when the record carries sound=null, so the channel's own
   * sound must be a real resource URI the system can resolve.
   */
  private fun createNotificationChannels() {
    val manager = getSystemService(NotificationManager::class.java)
    val soundUri = Uri.parse(
      "android.resource://${packageName}/${R.raw.new_job}",
    )
    val audioAttrs = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_NOTIFICATION)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    val channel = NotificationChannel(
      "new_assignments",
      "New Assignments",
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = "New work assignments"
      setSound(soundUri, audioAttrs)
      enableVibration(true)
    }
    manager.createNotificationChannel(channel)
  }
}
