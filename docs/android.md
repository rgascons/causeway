# Android

The app in `android/` is one screen that shows the game from files inside the app. It has no libraries, asks for no permissions, and never uses the internet. Everything about it is in [`GameActivity.java`](../android/app/src/main/java/io/github/rgascons/causeway/GameActivity.java).

## Building it

You need, besides Node.js:

- Java 17 or newer
- The Android SDK with platform 36, with its folder in the environment variable `ANDROID_HOME`. [Android Studio](https://developer.android.com/studio) brings both

```sh
npm install
npm run build:android
```

This makes `android/causeway-<version>.apk`. Copy it to the phone and open it. Android asks once whether the app you opened it with may install others.

## The key

Android only installs an update if it is signed with the same key as the app that is already there. The first build makes that key, `android/causeway.keystore`. Git ignores it, because whoever has it can make updates.

**Keep a copy of it.** Without it, a new version can only be installed after removing the old one, and that deletes the player's progress. To build on another computer, put the file in `android/` first.

An update also needs a version in `package.json` that is not lower than the one on the phone.

## What can never change

Progress on phones depends on these staying as they are:

- `applicationId` in [`android/app/build.gradle`](../android/app/build.gradle)
- `HOST` in `GameActivity.java`, because a web page's storage belongs to its address

## How it fits the game

- The phone's back button presses Escape in the game. If the game has no use for it, the app closes.
- The game pauses itself when the app goes to the background, just as in a browser tab. Android may stop an app that is there for long, and then the run is lost.
- `isAndroidApp` in [`src/core/flags.ts`](../src/core/flags.ts) is for texts that are different on a phone.
