import { app,BrowserWindow,clipboard,ipcMain,Menu,nativeImage,safeStorage,Tray, type NativeImage } from "electron";import { createHash, randomUUID } from "node:crypto";import { promises as fs } from "node:fs";import path from "node:path";import { ClipboardLoopGuard } from "./loop-guard.js";
import { clipboardSequenceReader } from "./clipboard-sequence.js";
type Config={apiUrl:string;deviceToken?:string;deviceId?:string;paused?:boolean};
const guard=new ClipboardLoopGuard();
let win:BrowserWindow|null=null,tray:Tray|null=null,config:Config={apiUrl:"http://localhost:3000"},localTimer:NodeJS.Timeout|undefined,syncTimer:NodeJS.Timeout|undefined,lastActivity=Date.now();
let sending = false;
let receiving = false;
let clipboardVersion = 0;
let readClipboardSequence: () => number | undefined = () => undefined;
const configPath=()=>path.join(app.getPath("userData"),"config.json");async function loadConfig(){try{const raw=JSON.parse(await fs.readFile(configPath(),"utf8"));config={...config,...raw};if(raw.protectedToken&&safeStorage.isEncryptionAvailable())config.deviceToken=safeStorage.decryptString(Buffer.from(raw.protectedToken,"base64"))}catch{}}
async function saveConfig(){const stored:any={apiUrl:config.apiUrl,deviceId:config.deviceId,paused:config.paused};if(config.deviceToken){if(!safeStorage.isEncryptionAvailable())throw new Error("Secure credential storage is unavailable");stored.protectedToken=safeStorage.encryptString(config.deviceToken).toString("base64")}await fs.writeFile(configPath(),JSON.stringify(stored),{encoding:"utf8",mode:0o600})}
const hash=(b:string|Buffer)=>createHash("sha256").update(b).digest("hex");async function api(route:string,init:RequestInit={}){if(!config.deviceToken)throw new Error("Device is not paired");const r=await fetch(`${config.apiUrl}${route}`,{...init,headers:{Authorization:`Bearer ${config.deviceToken}`,...init.headers}});if(!r.ok)throw new Error((await r.json().catch(()=>null))?.error?.message??`CloudBoard returned ${r.status}`);return r}
type Upload = { key: string; body: string | Buffer; mime: string; token: string; attempts: number };
let pendingUpload: Upload | undefined;

function compressImage(image: NativeImage) {
  const limit = 3 * 1024 * 1024;
  const png = image.toPNG();
  if (png.length <= limit) return { body: png, mime: "image/png" };
  for (const maxSize of [2200, 1800, 1400, 1000]) {
    const { width, height } = image.getSize();
    const longest = Math.max(width, height);
    if (longest > maxSize) image = image.resize({ width: Math.max(1, Math.round(width * maxSize / longest)), quality: "better" });
    for (const quality of [85, 70, 55]) {
      const jpeg = image.toJPEG(quality);
      if (jpeg.length <= limit) return { body: jpeg, mime: "image/jpeg" };
    }
  }
  throw new Error("Clipboard image cannot be compressed below 3 MB");
}

async function upload(item: Upload) {
  if (typeof item.body === "string") {
    const isUrl = /^https?:\/\/\S+$/i.test(item.body);
    await api("/api/v1/clipboard", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contentType: isUrl ? "URL" : "TEXT", mimeType: isUrl ? "text/uri-list" : "text/plain",
        content: item.body, idempotencyKey: item.key,
      }),
    });
  } else {
    await api("/api/v1/clipboard/image", {
      method: "POST",
      headers: { "content-type": item.mime, "idempotency-key": item.key },
      body: new Uint8Array(item.body),
    });
  }
}

async function inspectClipboard(force = false) {
  const token = config.deviceToken;
  if (config.paused || !token) return;
  try {
    const image = clipboard.readImage();
    const hasImage = !image.isEmpty();
    const text = hasImage ? "" : clipboard.readText();
    const current = hasImage ? `image:${hash(image.toBitmap())}` : text ? `text:${hash(text)}` : "";
    if (pendingUpload?.token !== token) pendingUpload = undefined;
    if (guard.shouldUpload(current, readClipboardSequence()) || (force && current)) {
      clipboardVersion++;
      pendingUpload = undefined;
      const payload = hasImage ? compressImage(image) : { body: text, mime: "text/plain" };
      pendingUpload = { ...payload, key: randomUUID(), token, attempts: 0 };
    }
  } catch (error) {
    win?.webContents.send("state", { connected: false, error: String(error) });
    return;
  }
  const item = pendingUpload;
  if (!item || sending) return;
  sending = true;
  try {
    item.attempts++;
    await upload(item);
    if (pendingUpload === item) pendingUpload = undefined;
    lastActivity = Date.now();
    if (!receiving) scheduleSync();
    win?.webContents.send("state", { connected: true });
  } catch (error) {
    if (pendingUpload === item && item.attempts >= 3) pendingUpload = undefined;
    win?.webContents.send("state", { connected: false, error: String(error) });
  } finally {
    sending = false;
  }
}

async function pollRemote() {
  if (receiving) return;
  const token = config.deviceToken;
  if (config.paused || !token || sending || pendingUpload) return scheduleSync();
  const version = clipboardVersion;
  const sequence = readClipboardSequence();
  const canApply = () => token === config.deviceToken && !config.paused && clipboardVersion === version
    && sequence === readClipboardSequence();
  receiving = true;
  try {
    const { data } = await (await api("/api/v1/clipboard/latest")).json();
    if (data.id !== guard.lastAppliedId && canApply()) {
      if (data.contentType === "IMAGE") {
        const bytes = Buffer.from(await (await api(`/api/v1/clipboard/${data.id}/content`)).arrayBuffer());
        if (!canApply()) return;
        const image = nativeImage.createFromBuffer(bytes);
        if (image.isEmpty()) throw new Error("CloudBoard could not open the synced image");
        clipboard.writeImage(image);
        guard.markRemote(data.id, `image:${hash(clipboard.readImage().toBitmap())}`, readClipboardSequence());
      } else {
        clipboard.writeText(data.content);
        guard.markRemote(data.id, `text:${hash(clipboard.readText())}`, readClipboardSequence());
      }
      lastActivity = Date.now();
      win?.webContents.send("remote-item", data);
    }
    win?.webContents.send("state", { connected: true });
  } catch (error) {
    if (!String(error).includes("No active")) win?.webContents.send("state", { connected: false, error: String(error) });
  } finally {
    receiving = false;
    scheduleSync();
  }
}

function scheduleSync() {
  clearTimeout(syncTimer);
  const idle = Date.now() - lastActivity;
  const ms = idle < 120000 ? 2000 : idle < 900000 ? 4000 : idle < 3600000 ? 15000 : 30000;
  syncTimer = setTimeout(pollRemote, ms);
}
function createWindow(){win=new BrowserWindow({width:820,height:620,minWidth:640,minHeight:480,show:false,webPreferences:{preload:path.join(import.meta.dirname,"preload.cjs"),contextIsolation:true,nodeIntegration:false,sandbox:true}});void win.loadURL(process.env.VITE_DEV_SERVER_URL??`file://${path.join(import.meta.dirname,"../dist/index.html")}`);win.on("close",e=>{if(!(app as any).isQuitting){e.preventDefault();win?.hide()}});win.once("ready-to-show",()=>win?.show())}
function createTray(){const icon=nativeImage.createFromDataURL("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAACTSURBVHgBpZKBCYAgEEV/TeAIjuIIbdQIuUGt0CS1gW1iZ2jIVaTnhw+Cvs8/OYDJA4Y8kR3ZR2/kmazxJbpUEfQ/Dm/UG7wVwHkjlQdMFfDdJMFaACebnjJGyDWgcnZu1/lrCrl6NCoEHJBrDwEr5NrT6ko/UV8xdLAC2N49mlc5CylpYh8wCwqrvbBGLoKGvz8Bfq0QPWEUo/EAAAAASUVORK5CYII=");tray=new Tray(icon);const menu=()=>Menu.buildFromTemplate([{label:"CloudBoard",enabled:false},{label:`Status: ${config.deviceToken?"Connected":"Not paired"}`,enabled:false},{label:"Open CloudBoard",click:()=>{win?.show();win?.focus();lastActivity=Date.now()}},{type:"separator"},{label:"Sync",type:"checkbox",checked:!config.paused,click:i=>{config.paused=!i.checked;void saveConfig()}},{label:"Send Current Clipboard",click:()=>void inspectClipboard(true)},{label:"Get Latest",click:()=>void pollRemote()},{label:"Pause for 15 Minutes",click:()=>{config.paused=true;void saveConfig();setTimeout(()=>{config.paused=false;void saveConfig()},900000)}},{type:"separator"},{label:"Quit",click:()=>{(app as any).isQuitting=true;app.quit()}}]);tray.setToolTip("CloudBoard");tray.setContextMenu(menu());tray.on("click",()=>{win?.show();win?.focus()});tray.on("right-click",()=>tray?.popUpContextMenu(menu()));tray.on("double-click",()=>{win?.show();win?.focus()})}
app.whenReady().then(async()=>{await loadConfig();readClipboardSequence=clipboardSequenceReader();createWindow();createTray();localTimer=setInterval(()=>void inspectClipboard(),1000);scheduleSync()});app.on("activate",()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();else win?.show()});app.on("window-all-closed",()=>{});app.on("before-quit",()=>{clearInterval(localTimer);clearTimeout(syncTimer)});
ipcMain.handle("config:get",()=>({apiUrl:config.apiUrl,paired:Boolean(config.deviceToken),paused:config.paused}));ipcMain.handle("pair",async(_,{apiUrl,code,name})=>{const platform=process.platform==="darwin"?"MACOS":"WINDOWS";const r=await fetch(`${apiUrl}/api/v1/devices/pair`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({pairingCode:code,deviceName:name,platform})});const j=await r.json();if(!r.ok)throw new Error(j.error?.message??"Pairing failed");config={apiUrl,deviceToken:j.data.deviceToken,deviceId:j.data.deviceId};await saveConfig();lastActivity=Date.now();scheduleSync();return true});ipcMain.handle("logout",async()=>{config.deviceToken=undefined;config.deviceId=undefined;await saveConfig()});ipcMain.handle("send-now",()=>inspectClipboard(true));
