#FREEMED
# First Aid Kit & Emergency Companion App

An offline-first emergency first-aid guidance app and physical kit management platform.

## Architecture
- **`mobile/`**: React Native (Expo) app with offline-first SQLite storage, voice guidance, emergency protocol flows, and emergency assistance tools.
- **`web/`**: Next.js admin dashboard for safety managers to track kit inventory, expiry dates, and incident reports.
- **Backend / Database**: Supabase (PostgreSQL) with Row Level Security.

## Setup & Configuration
Create a local `.env` file in `mobile/` (not committed) with your Supabase project values:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

Supabase is optional for local/offline use. If these variables are absent, the app keeps working offline and `supabase` is exported as `null`. Emergency calling, emergency contacts, GPS retrieval, and Silent SOS message preparation do not depend on Supabase or an internet connection.

## Phase 1 Foundation
- SQLite schema and repositories for protocols, kits, kit items, incident reports, sync queue, emergency contacts, and user medical information.
- Development-only SQLite verification runner at `/dev/db-tests` (not exposed in production builds).
- Supabase client with environment-based configuration.
- Platform session storage adapter: `expo-secure-store` on native, `localStorage` on web (web storage is not encrypted).

## Phase 2 — Emergency Assistance System

### Implemented Features
- **Emergency Home Screen**
  - Large **CALL 112 NOW** button with accessible label and high-contrast emergency UI.
  - **EMERGENCY SOS** button opening the silent SOS screen without placing a call.
  - Emergency protocols, First Aid Kit, Incident Report, and Emergency Contacts navigation.
  - Location permission status display (no permission prompt on home).
  - Online/offline connection status and emergency assistance status.
  - Offline-first messaging that clearly states 112 dialling does not require login, internet, or GPS.
- **Emergency Calling (India — 112)**
  - Uses React Native `Linking.openURL('tel:112')` through a testable wrapper.
  - Handles dialler-open errors with a manual-call fallback message.
  - Never claims a call was completed just because the dialler opened.
  - Never uses 911.
- **GPS Location**
  - `expo-location` foreground permission requested only when the user taps **Get Current Location** in Silent SOS.
  - Displays latitude, longitude, accuracy when available, and recorded timestamp.
  - Handles permission denied, location services disabled, unavailable provider, and retrieval failure states.
  - Falls back to last-known location with its timestamp; warnings are shown for old locations.
  - Provides retry functionality and a Google Maps link for retrieved coordinates.
  - No background location permission is requested.
- **Silent SOS**
  - Opens without placing a phone call and without automatically sending any message.
  - Displays saved emergency contacts loaded from SQLite.
  - Prepares an editable SOS message with optional note, coordinates, accuracy, timestamp, and map link when location is available.
  - Uses the native share sheet (`Share.share`) with explicit success-uncertainty, cancellation, and error handling.
  - Clearly explains that the app cannot confirm message delivery or that emergency services received GPS coordinates.
  - Includes an explicit **Cancel (Do Not Share)** action.
- **Emergency Contacts**
  - Add, edit, and delete contacts with an in-app delete confirmation.
  - Name, phone number, and relationship validation; invalid entries are rejected and not persisted.
  - All changes are persisted in the existing SQLite `emergency_contacts` table via repository functions.
  - Contacts are loaded from SQLite and remain available offline and after app restart.
  - Does not request access to the phone's contact list.
- **Offline-First Behaviour**
  - Emergency home screen, 112 dialler, emergency contacts, GPS when device services are available, SOS message preparation, and local SQLite storage work independently of Supabase and the internet.
  - Online/offline status is displayed via `@react-native-community/netinfo`.
  - No fake SOS delivery or emergency-services notification status is shown.

### Required Permissions
- **Location (foreground / while in use only)**: requested only when the user taps **Get Current Location** in Silent SOS. Used to display coordinates and include them in an SOS message the user chooses to share. No background location access is requested.
- **Phone dialler via `tel:` linking**: no runtime phone permission is required by the app itself; the operating system opens the dialler with `112`.
- **Network state**: `@react-native-community/netinfo` is used only to display online/offline status.

### Running the Application
From the `mobile/` directory:

```sh
npx @expo/agent-cli dev --android
```

or the standard Expo commands:

```sh
npm start
npm run android
npm run ios
npm run web
```

### Development Verification Routes
Development-only routes are guarded by `__DEV__` and redirect to `/` in production builds:
- `/dev/db-tests` — SQLite schema, migration, persistence, foreign-key, and CRUD verification (including contacts repository and validation).
- `/dev/phase2-tests` — emergency calling, GPS states, stale-location warning, SOS message/map link generation, share handling, contact validation, and offline status tests.

### How to Test GPS on Android
1. Run the app on an Android emulator or physical device and allow location permission when prompted after tapping **Get Current Location** on the Silent SOS screen.
2. **Android Emulator**: open **Settings > Location** and enable **Use location**. Use the emulator's extended controls (**... > Location**) to set a test latitude/longitude and send it to the device. If fixes do not arrive, open **Settings > Location > Google Location Accuracy** and disable improved accuracy so the emulator can use GPS data.
3. **Physical device**: enable **Location** in Android settings, then open Silent SOS and tap **Get Current Location**. Verify latitude, longitude, accuracy, timestamp, and the map link.
4. To test denial/error states: deny foreground location permission, disable device location services, or turn on airplane mode (GPS may still work offline; map link opening requires connectivity).
5. No background location permission should be requested.

### Safely Testing Emergency Calling Without Placing an Actual Call
- Do **not** press **CALL 112 NOW** on a device if you do not want to place a real emergency call; Android may open or trigger the dialler.
- Use the development verification suite (`/dev/phase2-tests`) with injected dialler adapters to confirm the URL is exactly `tel:112` and that failure handling does not claim a call was placed.
- On an emulator or test device, you may verify that pressing **CALL 112 NOW** opens the phone dialler pre-filled with `112`, then immediately cancel before connecting.
- Never change the emergency number to 911 for testing.

### Known Limitations
- Physical Android/iOS device testing was not performed in this environment; automated verification was executed in the Expo web runtime with headless Chrome. Browser tests cannot confirm native dialler, native share sheet, or native GPS hardware behaviour.
- `expo-sqlite` on web uses a WASM VFS that reports `delete` journal mode instead of WAL; native mode enables and expects WAL.
- Web production hosting requires `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin` headers for `expo-sqlite`; `mobile/metro.config.js` configures only the development server.
- Silent SOS relies on the device share sheet. The app cannot confirm whether a message was sent or delivered, and web browsers may not support the Web Share API.
- GPS coordinates are only included in the SOS message when the user has granted foreground location permission and retrieval succeeds. Old last-known locations are labelled with their timestamp and a staleness warning.
- Web session storage uses `localStorage` and is not encrypted. Native session storage uses `expo-secure-store`.
- This app is not a substitute for professional emergency medical services, and no security audit has been performed beyond the implemented safeguards.

### Deferred to Future Phases
- Phase 3 and later features (Supabase synchronization workflows, admin dashboard integration, broader medical records, and any background/remote SOS services) are not implemented in Phase 2.
- Remote SOS endpoints, automatic message delivery, and contacting emergency services through the app are intentionally not implemented.
- Photo attachment for incident reports and QR kit scanning remain placeholders from the existing UI and are not part of Phase 2.
