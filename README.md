# I&C Engineering Toolkit — Android app

Offline Android app built from *IC Engineering Master Toolkit KSA v2.1*. The whole app is
`app/src/main/assets/index.html`, shown full-screen in a WebView. Inputs, project info and the
instrument list are saved on the phone.

## Option A — Android Studio (about 5 minutes)
1. Install Android Studio (free): https://developer.android.com/studio
2. File → Open → select this `ICToolkit` folder. Let Gradle sync finish.
3. Build → Build App Bundle(s) / APK(s) → **Build APK(s)**.
4. Click **locate** in the popup. The file is `app/build/outputs/apk/debug/app-debug.apk`.
5. Copy it to your phone and open it (allow "Install unknown apps" when asked).

## Option B — GitHub, no install on your PC
1. Create a new GitHub repository and upload the contents of this folder (keep `.github`).
2. Open the **Actions** tab → *Build APK* → it runs automatically on upload (or click *Run workflow*).
3. When it finishes (~4 min), download **ICToolkit-apk** from the run's *Artifacts* section and unzip it.

## Updating the app
Edit `app/src/main/assets/index.html`, bump `versionCode` in `app/build.gradle`, rebuild.

The release APK is signed with the Android debug key, which is fine for sideloading on your own
devices. For Google Play, create your own keystore (Build → Generate Signed Bundle / APK).


