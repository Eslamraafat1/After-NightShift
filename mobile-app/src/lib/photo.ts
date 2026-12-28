import * as ImagePicker from "expo-image-picker";
/** Returns a local picture, nothing if the person changed their mind, or "denied". */
export async function takePhoto(camera: boolean): Promise<string | "denied" | null> { if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return "denied"; const o: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.8, exif: false }; const r = camera ? await ImagePicker.launchCameraAsync(o) : await ImagePicker.launchImageLibraryAsync(o); return r.canceled ? null : (r.assets[0]?.uri ?? null); }
export const toBlob = (uri: string) => fetch(uri).then((r) => r.blob());
