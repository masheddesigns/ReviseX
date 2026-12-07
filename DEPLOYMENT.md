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

## 4. Android Application
- **Recommended (TWA via PWABuilder):**
  1. Go to [PWABuilder](https://www.pwabuilder.com/) and enter your hosted `https://...` URL.
  2. Package for **Android** to download `.apk` / `.aab` and your signing key's SHA-256 fingerprint.
  3. Update `.well-known/assetlinks.json` with your `package_name` and `sha256_cert_fingerprints` so the app opens fullscreen without a browser bar.
  4. Google Sign-In works automatically because TWA uses Chrome Custom Tabs.
- **Offline Native APK (Capacitor scaffold in `native/capacitor/`):**
  1. Install Android Studio + SDK.
  2. Run:
     ```bash
     cd native/capacitor
     npm install
     npm run copy-web
     npx cap add android
     npm run android
     ```
  3. Build the `.apk`/`.aab` inside Android Studio. (For Google Sign-In inside an offline Capacitor WebView, add `@capgo/capacitor-social-login`.)
