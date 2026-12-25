# दुकान खाता — Dukaan Khata

An offline-first Nepali shop ledger web app (PWA) designed to replace the paper khata. All ledger data, receipts, and backups stay on the user's device.

## Run locally (Web)
1. Install dependencies: `npm install`
2. Start dev server: `npm run dev`
3. Build production PWA: `npm run build`
4. Run logic unit tests: `npx tsx --test src/utils/ledger.test.ts`

## Build Android APK & AAB from the same codebase (Capacitor)
1. Install Capacitor: `npm install @capacitor/core @capacitor/android && npm install -D @capacitor/cli`
2. Initialize Capacitor pointing `webDir` to `dist`:
   `npx cap init "Dukaan Khata" np.com.dukaankhata.app --web-dir dist`
3. Build the web bundle: `npm run build`
4. Add Android platform & sync: `npx cap add android && npx cap sync android`
5. Open in Android Studio: `npx cap open android`
   - **Debug APK**: Build → Build Bundle(s) / APK(s) → Build APK(s)
   - **Play Store AAB**: Build → Generate Signed Bundle / APK → Android App Bundle

## Enabling AI Assistant (Optional)
Open **Settings → Assistant Key**:
1. Choose **Gemini** or **OpenAI-Compatible**.
2. Paste your own API key (stored locally on your device).
3. Tap **Test Key** to verify, then enable **AI Assistant**.
Even when the key is off, the local khata engine still answers spending/udhari/profit questions, calculates forecasts and what-if projections, and parses entries offline.

## Verification Status
- **Verified**: TypeScript build, production bundle, unit tests (Bikram Sambat date conversion, Nepali digits & `रु` currency format, register running balance, udhari non-counting rule, profit math, category percentages, forecast, what-if, number guard, retry backoff), desktop & mobile browser visual verification.
- **Requires physical Android device**: Play Store signed AAB build, background OS alarm notifications when app is closed, and native hardware camera/microphone permissions inside Capacitor APK.
