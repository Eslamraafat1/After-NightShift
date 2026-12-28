import { existsSync } from "node:fs";
import { join } from "node:path";
import type { ExpoConfig } from "expo/config";
import { brand } from "./src/contract/brand.ts";

const site = process.env.EXPO_PUBLIC_API_URL ?? ""; const host = /^https:\/\//.test(site) ? new URL(site).host : null;
/** The variable wins, so a second Expo project can be tried without changing brand.ts. */
const easProject = process.env.EAS_PROJECT_ID || brand.app.easProject;
/** From Firebase, for notifications on Android. It holds identifiers, not secrets, so it is committed. An EAS variable with the path of another file wins. */
const firebase = process.env.GOOGLE_SERVICES_JSON || (existsSync(join(__dirname, "google-services.json")) ? "./google-services.json" : undefined);
const why = {
  location: `${brand.name.ar} يستخدم موقعك أثناء توصيلة بدأتها بنفسك فقط، عشان المشتري يشوف إنك قربت. ${brand.name.en} uses your location only during a delivery you start, so the buyer sees you coming.`,
  camera: "تصوّر المنتج أو إثبات التسليم. Take a photo of a product or a proof of delivery.",
  photos: "تختار صورة منتج من موبايلك. Choose a product photo from your phone.",
};
/** The same list as store/privacy.md. */
const collected = ["Name", "EmailAddress", "PhoneNumber", "PhysicalAddress", "PreciseLocation", "PurchaseHistory", "OtherFinancialInfo", "PhotosorVideos", "EmailsOrTextMessages", "CustomerSupport", "OtherUserContent", "UserID", "DeviceID", "ProductInteraction"]
  .map((t) => ({ NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${t}`, NSPrivacyCollectedDataTypeLinked: true, NSPrivacyCollectedDataTypeTracking: false, NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAppFunctionality"] }));
const config: ExpoConfig = {
  name: brand.name.en, slug: "after9", scheme: brand.app.scheme, version: "1.0.0", orientation: "portrait", icon: "./assets/icon.png", userInterfaceStyle: "automatic", backgroundColor: "#071d1e",
  extra: { supportsRTL: true, eas: easProject ? { projectId: easProject } : undefined },
  ios: { bundleIdentifier: brand.app.iosBundle, supportsTablet: false, associatedDomains: host ? [`applinks:${host}`] : undefined, config: { usesNonExemptEncryption: false },
    infoPlist: { CFBundleAllowMixedLocalizations: true, CFBundleDevelopmentRegion: "ar", NSLocationWhenInUseUsageDescription: why.location, NSCameraUsageDescription: why.camera, NSPhotoLibraryUsageDescription: why.photos },
    privacyManifests: { NSPrivacyTracking: false, NSPrivacyTrackingDomains: [], NSPrivacyCollectedDataTypes: collected, NSPrivacyAccessedAPITypes: [{ NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults", NSPrivacyAccessedAPITypeReasons: ["CA92.1"] }] } },
  android: { package: brand.app.androidPackage, googleServicesFile: firebase, allowBackup: false, adaptiveIcon: { foregroundImage: "./assets/adaptive.png", monochromeImage: "./assets/adaptive.png", backgroundColor: "#071d1e" },
    permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION", "CAMERA", "POST_NOTIFICATIONS", "VIBRATE"], blockedPermissions: ["android.permission.RECORD_AUDIO", "android.permission.SYSTEM_ALERT_WINDOW", "android.permission.FOREGROUND_SERVICE", "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK", "android.permission.ACCESS_BACKGROUND_LOCATION", "android.permission.READ_EXTERNAL_STORAGE", "android.permission.WRITE_EXTERNAL_STORAGE", "android.permission.READ_MEDIA_IMAGES"],
    intentFilters: host ? [{ action: "VIEW", autoVerify: true, category: ["BROWSABLE", "DEFAULT"], data: ["/l/", "/ar/p/", "/en/p/", "/ar/s/", "/en/s/", "/ar/order/", "/en/order/"].map((pathPrefix) => ({ scheme: "https", host, pathPrefix })) }] : undefined },
  web: { bundler: "metro", output: "single", favicon: "./assets/icon.png" },
  plugins: [
    "expo-router", "expo-asset", "expo-font", ["expo-secure-store", { faceIDPermission: false }], "expo-localization", "expo-web-browser", "expo-sharing", ["expo-splash-screen", { image: "./assets/splash.png", imageWidth: 150, backgroundColor: "#071d1e" }],
    ["expo-notifications", { icon: "./assets/notification.png", color: "#ff6a4d", sounds: ["./assets/order.wav"] }], ["expo-location", { locationWhenInUsePermission: why.location, locationAlwaysAndWhenInUsePermission: false, locationAlwaysPermission: false, motionUsagePermission: false, isAndroidBackgroundLocationEnabled: false }],
    ["expo-image-picker", { cameraPermission: why.camera, photosPermission: why.photos, microphonePermission: false }], ["expo-audio", { microphonePermission: false, enableBackgroundPlayback: false }],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
};
export default config;
