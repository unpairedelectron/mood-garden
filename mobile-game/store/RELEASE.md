# From here to the stores

## Needs you (nobody else can do these)

1. Pick the final name (see `listing.md`) and app ID. `app.moodgarden.forest` is set in `capacitor.config.ts`,
   `android/app/build.gradle` and the Xcode project. It can never change after the first upload.
2. Join the Apple Developer Program and open a Google Play developer account. Both charge a fee and check identity.
   Google asks new personal accounts to run a closed test with a group of testers before release: check the
   current rule in Play Console early, because it adds weeks.
3. Choose a public support email. Replace `SUPPORT_EMAIL` in `privacy.html` and `support.html`, put both pages
   on a public address, and give those addresses to the stores.
4. Play it on real phones, an older Android phone included. Go through the list at the end.

## Build

Needs Node 24 or newer.

```bash
npm ci
npm test && npm run test:flow && npm run test:lake
npm run build && npm run test:app
npm run app
```

`npm run app` builds the game and copies it into `ios/` and `android/`. Run it after every change.

**iPhone and iPad** (a Mac with Xcode): `npx cap open ios`, choose your team under Signing & Capabilities, run it on
a phone, then Product, Archive, Distribute.

**Android** (Android Studio, or the command line with the Android SDK): make a signing key once and keep a copy
somewhere safe.

```bash
keytool -genkey -v -keystore android/release.jks -alias moodgarden -keyalg RSA -keysize 4096 -validity 10000
```

Create `android/keystore.properties` (ignored by git) with `storeFile=release.jks`, `storePassword`, `keyAlias=moodgarden`
and `keyPassword`. Then:

```bash
cd android && ./gradlew bundleRelease
```

Upload `android/app/build/outputs/bundle/release/app-release.aab`.

For each later release raise `version` in `package.json`, `versionCode` in `android/app/build.gradle`, and the version
and build number in Xcode.

## Check on real phones

- [ ] Starts in a few seconds; first tree can be planted without help
- [ ] Walking and turning with two thumbs; pinch out to the sky and back
- [ ] Smooth after ten minutes, and the phone is not hot (try Settings, Battery, Saver)
- [ ] Faces, hands and hair look right close up; choosing between people is quick
- [ ] Walk out to two places and back: no stutter on the way, and the phone does not reload the game
- [ ] By the fire: the crackle is clear, music sits under it, neither is harsh on a phone speaker
- [ ] Sound plays, stops when you leave the app or take a call, and comes back
- [ ] Photo: take, share, save to the photo library
- [ ] Watch it grow: plays, and the film can be shared
- [ ] Backup: save it to Files or Drive, erase everything, open the backup
- [ ] Close the app from the app switcher and reopen: nothing is lost
- [ ] Airplane mode: everything works
- [ ] Back button on Android closes sheets first, then leaves
- [ ] Notch, rounded corners and landscape: no button is covered
- [ ] Largest text size in Settings
- [ ] A forest code sent between an iPhone and an Android phone
