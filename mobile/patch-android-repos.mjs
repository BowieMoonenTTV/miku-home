// Adds Google's public mirror of Maven Central in front of mavenCentral() in the generated
// Android project, so a build still works when Maven Central answers 429 (Too Many Requests).
// google() stays first; Maven Central stays last as a fallback. Only download locations change:
// nothing about the app, its permissions or its manifest (see patch-android.mjs).
// Run after `npx cap add android`. Idempotent.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const MIRROR = 'maven { url "https://maven-central.storage-download.googleapis.com/maven2/" }';
const files = ["android/build.gradle", "android/app/build.gradle", "android/capacitor-cordova-android-plugins/build.gradle", "android/settings.gradle"];
let changed = 0;
for (const f of files) {
  if (!existsSync(f)) continue;
  const before = readFileSync(f, "utf8");
  if (before.includes(MIRROR)) continue;
  // Put the mirror directly before each mavenCentral() call, keeping the indentation.
  const after = before.replace(/^([ \t]*)mavenCentral\(\)/gm, (_m, indent) => `${indent}${MIRROR}\n${indent}mavenCentral()`);
  if (after !== before) { writeFileSync(f, after); changed++; console.log("Added Maven Central mirror to", f); }
}
if (!changed) console.log("Maven Central mirror already present (or no mavenCentral() found)");
