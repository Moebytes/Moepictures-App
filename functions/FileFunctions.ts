/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import path from "path"
import {Platform, PermissionsAndroid} from "react-native"
import {saveDocuments} from "@react-native-documents/picker"
import {CameraRoll} from "@react-native-camera-roll/camera-roll"
import {Dirs, FileSystem as fs} from "react-native-file-access"
import ImageResizer from "@bam.tech/react-native-image-resizer"
import functions from "./Functions"

const imageExtensions = [".jpg", ".jpeg", ".png", ".webp", ".avif"]
const animationExtensions = [".gif", ".webp", ".apng", ".png", ".zip"]
const videoExtensions = [".mp4", ".webm", ".mov", ".mkv"]
const audioExtensions = [".mp3", ".wav", ".ogg", ".flac", ".aac"]

export default class FileFunctions {
    public static requestWritePermission = async () => {
        if (Platform.OS !== "android") return true

        if (Platform.Version >= 33) return true

        const granted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE)
        if (granted) return true

        const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE)

        return result === PermissionsAndroid.RESULTS.GRANTED
    }

    public static saveRemoteImage = async (img: string) => {
        const dir = Dirs.DocumentDir
        const dest = `file://${dir}/${path.basename(functions.util.pruneURLParams(img))}`
        await fs.fetch(img, {path: dest})
        return dest
    }

    public static saveBase64Image = async (base64: string, filename: string) => {
        const dir = Dirs.DocumentDir
        const dest = `file://${dir}/${filename}`
        await fs.writeFile(dest, base64, "base64")
        return dest
    }

    public static readBytes = async (dest: string) => {
        const base64 = await fs.readFile(dest, "base64")
        return Uint8Array.from(Buffer.from(base64, "base64"))
    }

    public static deleteLocation = async (dest: string) => {
        if (await fs.exists(dest)) {
            await fs.unlink(dest)
        }
    }

    public static resizeLocalImage = async (img: string, width: number, height: number, deleteOriginal = true) => {
        const result = await ImageResizer.createResizedImage(img, width, height, "PNG", 100)
        if (deleteOriginal) this.deleteLocation(img)
        return result.uri
    }
    
    public static saveToCameraRoll = async (img: string, filename: string) => {
        const dir = Dirs.DocumentDir
        let dest = `file://${dir}/${filename}`

        try {
            if (!img.startsWith("file://")) {
                await fs.fetch(img, {path: dest})
            } else {
                dest = img
            }
            await CameraRoll.saveAsset(dest)
        } finally {
            this.deleteLocation(dest)
        }
    }

    public static getMimeType = (filename: string) => {
        const mimeTypes: Record<string, string> = {
            jpg: "image/jpeg",
            jpeg: "image/jpeg",
            png: "image/png",
            gif: "image/gif",
            webp: "image/webp",
            avif: "image/avif",
            psd: "image/vnd.adobe.photoshop",
            zip: "application/zip"
        }

        const ext = path.extname(filename).slice(1).toLowerCase()
        return mimeTypes[ext] || "application/octet-stream"
    }

    public static saveToFiles = async (source: string, filename: string, headers?: {[key: string]: string}) => {
        const name = path.basename(filename.replace(/\\/g, "/"))
        if (!name || name === "." || name === "..") throw new Error("Invalid filename")

        const tempDir = source.startsWith("file://") ? null : `${Dirs.CacheDir}/download-${Math.random()}`
        const uri = tempDir ? `file://${tempDir}/${encodeURIComponent(name)}` : source
        try {
            if (tempDir) {
                await fs.mkdir(tempDir)
                const {ok, getHeader, status} = await fs.fetch(source, {path: uri, headers})
                if (!ok || getHeader("content-type")?.startsWith("text/html")) throw new Error(`Download failed (${status})`)
            }
            const [result] = await saveDocuments({sourceUris: [uri], copy: true, fileName: name, mimeType: this.getMimeType(name)})
            if (result.error) throw new Error(result.error)
        } finally {
            await this.deleteLocation(tempDir ?? source)
        }
    }

    public static isImage = (file?: string) => {
        if (!file) return false
        file = file.replace(/\?.*$/, "")
        if (file?.startsWith("blob:")) {
            const ext = file.split("#")?.[1] || ""
            return functions.util.arrayIncludes(ext, imageExtensions)
        }
        if (file.startsWith("data:image")) {
            return true
        }
        const ext = file.startsWith(".") ? file : path.extname(file)
        return functions.util.arrayIncludes(ext, imageExtensions)
    }

    public static isAnimation = (file?: string) => {
        if (!file) return false
        file = file.replace(/\?.*$/, "")
        if (file?.startsWith("blob:")) {
            const ext = file.split("#")?.[1] || ""
            return functions.util.arrayIncludes(ext, animationExtensions)
        }
        if (file.startsWith("data:image")) {
            return true
        }
        const ext = file.startsWith(".") ? file : path.extname(file)
        return functions.util.arrayIncludes(ext, animationExtensions)
    }

    public static isVideo = (file?: string) => {
        if (!file) return false
        file = file.replace(/\?.*$/, "")
        if (file?.startsWith("blob:")) {
            const ext = file.split("#")?.[1] || ""
            return functions.util.arrayIncludes(ext, videoExtensions)
        }
        const ext = file.startsWith(".") ? file : path.extname(file)
        return functions.util.arrayIncludes(ext, videoExtensions)
    }

    public static isAudio = (file?: string) => {
        if (!file) return false
        file = file.replace(/\?.*$/, "")
        if (file?.startsWith("blob:")) {
            const ext = file.split("#")?.[1] || ""
            return functions.util.arrayIncludes(ext, audioExtensions)
        }
        const ext = file.startsWith(".") ? file : path.extname(file)
        return functions.util.arrayIncludes(ext, audioExtensions)
    }

    public static isGIF = (file?: string) => {
        if (!file) return false
        file = file.replace(/\?.*$/, "")
        if (file?.startsWith("blob:")) {
            const ext = file.split("#")?.[1] || ""
            return ext === ".gif"
        }
        if (file?.startsWith("data:image/gif")) {
            return true
        }
        const ext = file.startsWith(".") ? file : path.extname(file)
        return ext === ".gif"
    }

    public static isZip = (file?: string) => {
        if (!file) return false
        file = file.replace(/\?.*$/, "")
        if (file?.startsWith("blob:")) {
            const ext = file.split("#")?.[1] || ""
            return ext === ".zip"
        }
        const ext = file.startsWith(".") ? file : path.extname(file)
        return ext === ".zip"
    }

    public static isWebP = (file?: string) => {
        if (!file) return false
        file = file.replace(/\?.*$/, "")
        if (file?.startsWith("blob:")) {
            const ext = file.split("#")?.[1] || ""
            return ext === ".webp"
        }
        if (file?.startsWith("data:image/webp")) {
            return true
        }
        const ext = file.startsWith(".") ? file : path.extname(file)
        return ext === ".webp"
    }

    public static isPNG = (file?: string) => {
        if (!file) return false
        file = file.replace(/\?.*$/, "")
        if (file?.startsWith("blob:")) {
            const ext = file.split("#")?.[1] || ""
            return ext === ".png" || ext === ".apng"
        }
        if (file?.startsWith("data:image/png")) {
            return true
        }
        const ext = file.startsWith(".") ? file : path.extname(file)
        return ext === ".png" || ext === ".apng"
    }

    public static isAnimatedWebp = (buffer: ArrayBuffer) => {
        let str = ""
        const byteArray = new Uint8Array(Buffer.from(buffer))
        for (let i = 0; i < byteArray.length; i++) {
            str += String.fromCharCode(byteArray[i])
        }
        return str.indexOf("ANMF") !== -1
    }

    public static isAnimatedPng = (buffer: ArrayBuffer) => {
        let str = ""
        const byteArray = new Uint8Array(Buffer.from(buffer))
        for (let i = 0; i < byteArray.length; i++) {
            str += String.fromCharCode(byteArray[i])
        }
        return str.indexOf("acTL") !== -1
    }
}
