import { createRequire } from "node:module";

export function clipboardSequenceReader(): () => number | undefined {
  if (process.platform !== "win32" && process.platform !== "darwin") return () => undefined;
  try {
    const require = createRequire(import.meta.url);
    const koffi: typeof import("koffi").default = require("koffi");
    if (process.platform === "win32") {
      const user32 = koffi.load("user32.dll");
      const read = user32.func("uint32_t __stdcall GetClipboardSequenceNumber()");
      return () => Number(read()) || undefined;
    }
    const objc = koffi.load("/usr/lib/libobjc.A.dylib");
    const getClass = objc.func("void *objc_getClass(const char *name)");
    const selector = objc.func("void *sel_registerName(const char *name)");
    const getObject = objc.func("void *objc_msgSend(void *receiver, void *selector)");
    const getCount = objc.func("intptr_t objc_msgSend(void *receiver, void *selector)");
    const pasteboard = getObject(getClass("NSPasteboard"), selector("generalPasteboard"));
    if (!pasteboard) return () => undefined;
    const changeCount = selector("changeCount");
    return () => Number(getCount(pasteboard, changeCount));
  } catch (error) {
    console.warn("CloudBoard could not read the system clipboard change counter", error);
    return () => undefined;
  }
}
