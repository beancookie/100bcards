/* One-command Android build.
 *
 *   npm run android:apk   -> debug APK for testing
 *   npm run android:release -> signed release APK (needs a signing config)
 *   npm run android:aab   -> release App Bundle for Google Play
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { projectRoot } from './project.mjs';

const args = process.argv.slice(2);
const task = args.includes('aab') ? 'bundleRelease' : args.includes('release') ? 'assembleRelease' : 'assembleDebug';
const isWindows = process.platform === 'win32';

function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, { stdio: 'inherit', shell: isWindows, ...options });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function javaMajor(home) {
  try {
    const result = spawnSync(join(home, 'bin', isWindows ? 'java.exe' : 'java'), ['-version'], { encoding: 'utf8' });
    const output = `${result.stderr ?? ''}${result.stdout ?? ''}`;
    const match = output.match(/version "(\d+)/);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

function pickJavaHome() {
  const candidates = [
    process.env.JAVA_HOME,
    join(process.env.USERPROFILE ?? '', 'scoop', 'apps', 'temurin21-jdk', 'current'),
    join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Android Studio', 'jbr'),
    'C:\\Program Files\\Android\\Android Studio\\jbr',
  ].filter(Boolean);
  for (const home of candidates) {
    if (!existsSync(join(home, 'bin', isWindows ? 'java.exe' : 'java'))) continue;
    const major = javaMajor(home);
    // Gradle 8.14 ships with this project and rejects JDK 25+, so keep to 17–24.
    if (major && major >= 17 && major <= 24) return home;
  }
  console.error('No compatible JDK found (need 17–24). Install JDK 21 and set JAVA_HOME.');
  process.exit(1);
}

function pickAndroidHome() {
  const fromEnv = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  const localProperties = join(projectRoot, 'android', 'local.properties');
  if (existsSync(localProperties)) {
    const match = readFileSync(localProperties, 'utf8').match(/^sdk\.dir=(.+)$/m);
    if (match) {
      const dir = match[1].trim().replace(/\\:/g, ':').replace(/\\\\/g, '\\');
      if (existsSync(dir)) return dir;
    }
  }
  const fallback = join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk');
  if (existsSync(fallback)) return fallback;
  console.error('No Android SDK found. Set ANDROID_HOME or create android/local.properties.');
  process.exit(1);
}

const env = { ...process.env, JAVA_HOME: pickJavaHome(), ANDROID_HOME: pickAndroidHome() };
env.ANDROID_SDK_ROOT = env.ANDROID_HOME;

run(process.execPath, [join(projectRoot, 'scripts', 'build-native.mjs')], { env, shell: false });
run('npx', ['cap', 'sync', 'android'], { env });
run(isWindows ? join(projectRoot, 'android', 'gradlew.bat') : join(projectRoot, 'android', 'gradlew'),
  [task, '--console=plain'], { env, cwd: join(projectRoot, 'android') });

let output = task === 'bundleRelease'
  ? join(projectRoot, 'android', 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab')
  : join(projectRoot, 'android', 'app', 'build', 'outputs', 'apk', task === 'assembleDebug' ? 'debug' : 'release',
    task === 'assembleDebug' ? 'app-debug.apk' : 'app-release.apk');
if (!existsSync(output) && task === 'assembleRelease') {
  const unsigned = join(projectRoot, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release-unsigned.apk');
  if (existsSync(unsigned)) output = unsigned;
}
if (existsSync(output)) {
  console.log(`\nBuilt ${output} (${(statSync(output).size / 1024 / 1024).toFixed(1)} MB)`);
  if (task === 'assembleRelease') {
    console.log(process.env.ANDROID_KEYSTORE_FILE
      ? 'Signed with the keystore in ANDROID_KEYSTORE_FILE.'
      : 'Release APK is unsigned: set ANDROID_KEYSTORE_FILE and the password variables to sign it.');
  }
} else {
  console.error(`\nBuild finished but ${output} was not produced.`);
  process.exitCode = 1;
}
