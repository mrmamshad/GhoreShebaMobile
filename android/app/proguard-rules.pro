# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:

# --- React Native core ---
-keep class com.facebook.react.** { *; }
-keep class com.facebook.hermes.** { *; }
-keep class com.facebook.jni.** { *; }
-dontwarn com.facebook.react.**
-dontwarn com.facebook.hermes.**

# --- Kotlin ---
-keep class kotlin.** { *; }
-keep class kotlinx.** { *; }
-dontwarn kotlin.**
-dontwarn kotlinx.**

# --- OkHttp / Okio (used by React Native networking) ---
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn org.conscrypt.**

# --- react-native-html-to-pdf uses pdfbox-android which optionally
#     references a JP2 (JPEG-2000) decoder we don't ship. Skip R8's
#     missing-class check for the optional decoder + pdfbox internals.
-dontwarn com.gemalto.jp2.**
-dontwarn com.tom_roush.pdfbox.**
-keep class com.tom_roush.pdfbox.** { *; }
-keep class com.christopherdro.htmltopdf.** { *; }

# --- react-native-share ---
-keep class cl.json.** { *; }
-dontwarn cl.json.**

# --- react-native-image-picker uses AndroidX legacy APIs ---
-dontwarn com.imagepicker.**
-keep class com.imagepicker.** { *; }

# --- Strip low-signal logging in release builds ---
-assumenosideeffects class android.util.Log {
    public static *** d(...);
    public static *** v(...);
    public static *** i(...);
}
