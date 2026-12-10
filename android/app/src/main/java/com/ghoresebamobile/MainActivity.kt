package com.ghoresebamobile

import android.content.Intent
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "GhoreShebaMobile"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    val dataJson = intent.getStringExtra(NotificationSoundModule.EXTRA_LOCAL_NOTIFICATION_DATA)
    if (!dataJson.isNullOrBlank()) {
      intent.removeExtra(NotificationSoundModule.EXTRA_LOCAL_NOTIFICATION_DATA)
      NotificationSoundModule.emitLocalNotificationTap(dataJson)
    }
  }
}
