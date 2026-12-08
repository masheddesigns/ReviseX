# Deployment, Google Drive Backup & Cross-Platform Packaging

## 1. Host on HTTPS (Zero-Build Static Site)
Deploy the root folder directly to any static HTTPS host:
- **Cloudflare Pages** / **Netlify**: Connect repo or drag-and-drop this folder (build command: none, output directory: `/`).
- **GitHub Pages** uses the repository’s GitHub Actions workflow. Select **GitHub Actions** as the Pages source. A push to `main` generates the build metadata and release notes, then deploys the site. The `.nojekyll` file is included for hosts that run Jekyll.

## 2. Link Google Drive Backup
1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. Enable **Google Drive API**.
3. Configure **OAuth consent screen** (External, add `https://www.googleapis.com/auth/drive.appdata` scope, add your Google account as a Test User while in Testing mode).
4. Create **Credentials → OAuth client ID → Web application**:
   - **Authorized JavaScript origins**: add your live `https://...` URL (and `http://localhost:8080` for local testing).
5. Paste the Client ID into **Settings → Backup & recovery → Custom OAuth Client ID** (or configure the `GOOGLE_CLIENT_ID` secret for the GitHub Pages workflow).

## 3. Windows Application
- **Fastest (PWA):** Open your hosted `https://...` URL in **Microsoft Edge** or **Chrome** → **Install SSC Smart Revision Tracker**. Gives a Start Menu shortcut, standalone window, offline support, and working Google Sign-In.
- **Standalone `.exe` / `.msi` (Tauri v2 scaffold in `native/tauri/`):**
  1. Install [Rust](https://rustup.rs/) and WebView2 on Windows.
  2. Run:
     ```bash
     cd native/tauri
     npm install
     npm run build
     ```
  3. Output installer will be in `native/tauri/src-tauri/target/release/bundle/`.

## 4. Android and Google Play

### Trusted Web Activity

1. Choose the production HTTPS origin and final Android package ID. If you move to another origin, test moving existing study logs by JSON export and import or Google Drive.
2. Generate an Android App Bundle (AAB) with [PWABuilder](https://www.pwabuilder.com/) or [Bubblewrap](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start). Check its target API against the [current Play requirement](https://support.google.com/googleplay/android-developer/answer/11926878).
3. Replace the sample package and fingerprint in `.well-known/assetlinks.json`. Use the **Play app-signing certificate SHA-256** for a Play-installed build. Serve the file at `https://YOUR-ORIGIN/.well-known/assetlinks.json`. With a GitHub Pages project URL, placing it under the project path alone does not verify the origin. [Signing and Digital Asset Links](https://developer.chrome.com/docs/android/trusted-web-activity/android-for-web-devs)
4. Install a signed build from a Play testing track and verify fullscreen launch, system Back, Google sign-in, and backup import and export.

### Capacitor

1. Install Node.js 22 or newer, Android Studio, and Android SDK 36. The scaffold uses [Capacitor 8 for API 36](https://capacitorjs.com/docs/v8/android/setting-target-sdk).
2. Run:
   ```bash
   cd native/capacitor
   npm install
   npm run copy-web
   npx cap add android
   npm run android
   ```
3. Build a signed AAB inside Android Studio. Test sign-in through a supported native OAuth flow and verify backup files on the signed build. The web reminders run while the app is open. If closed-app reminders are required, add and test native scheduling with [Capacitor Local Notifications](https://capacitorjs.com/docs/apis/local-notifications).

### Before submission

- Install the signed build from a testing track. Check TalkBack, large text, keyboard insets, gesture and three-button Back, landscape, offline storage, update, and recovery.
- Publish a privacy policy, link it inside the app and in Play Console, and complete the Data safety declaration for the shipped build and any SDKs. Cover offline records, optional Drive backup, and local recovery retention. [Google Play User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311)
- Check whether the Play account needs a closed test before production access. [Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)
