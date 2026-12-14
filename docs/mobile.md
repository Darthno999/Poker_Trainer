# Poker Trainer for Android and iPhone

The native projects use the same Three.js client as the web game. Capacitor
loads a local bundle from `dist-mobile`. Phones play in landscape.

## Building

Use Node.js 24 and run these commands at the repository root.

```sh
npm ci
npm run build:mobile
npx cap sync android
cd android
./gradlew assembleDebug
```

Android requires JDK 21 and Android SDK 36. On Windows use
`gradlew.bat assembleDebug`. The test APK is in
`android/app/build/outputs/apk/debug/`.

For iPhone, run the following at the repository root on a Mac with Xcode 26
or newer. Select a team under Signing & Capabilities to run on a device.

```sh
npm ci
npm run build:mobile
npx cap sync ios
npx cap open ios
```

After editing the web client, `npm run mobile:sync` rebuilds and updates both
projects. Run the Android or iOS build again to pick up the changes.

## Game modes

The default build plays locally. Bots use the existing strength and pot odds
policy. The build reads the solver on the build machine to export the same
three preflop charts as the server. It packages only those charts, equity
and abstraction data. The full solver files stay on the build machine.

To build a connected client, set `ENABLE_MOBILE_CLIENTS=true` on the updated
Fastify server and set `VITE_MOBILE_SERVER_URL=https://your-host.example`
in `.env.mobile.local` before building. Use the public HTTPS origin of the
proxy that serves both `/api/` and `/ws/`. The URL is part of the application.
Connected games run on the server, including solo games with the full solver.
The WebView keeps its session in memory. Relaunching the process requires
signing in again.

## Verification

Check entry, a bot hand, raising, pause and resume, quitting, and the range
editor in landscape. Verify the default build in airplane mode. For a
connected build, also check sign-in, a shared table, live updates and logout.
