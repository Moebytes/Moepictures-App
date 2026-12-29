/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import functions from "../functions/Functions"
import permissions from "./Permissions"
import {ServerSession} from "../types/Types"

export default class Decryption {
    public static generateKeys = () => {
        return {publicKey: "", privateKey: ""}
    }

    public static decrypt = (arrayBuffer: ArrayBuffer, privateKey: string, serverPublicKey: string, session: ServerSession) => {
        return Buffer.from(arrayBuffer)
    }

    public static decryptAPI = (data: unknown, privateKey: string, serverPublicKey: string, session: ServerSession) => {
        return data
    }

     public static decryptedLink = async (link: string, privateKey: string, serverPublicKey: string, session: ServerSession) => {
        if (permissions.noEncryption(session)) return link
        if (link.includes("/unverified")) return link
        if (functions.file.isVideo(link)) return link
        const response = await functions.http.fetch(link)
        const buffer = await response.arrayBuffer()
        if (!functions.crypto.isEncrypted(buffer, link)) return link
        try {
            let decrypted = Decryption.decrypt(buffer, privateKey, serverPublicKey, session)
            if (!decrypted.byteLength) decrypted = Buffer.from(buffer)
            const base64 = functions.byte.arrayBufferToBase64(decrypted.buffer)
            return base64
        } catch {
            return link
        }
     }

     public static decryptedBuffer = async (link: string, privateKey: string, serverPublicKey: string, session: ServerSession) => {
        const response = await functions.http.fetch(link)
        const buffer = await response.arrayBuffer()
        if (permissions.noEncryption(session)) return buffer
        if (link.includes("/unverified")) return buffer
        if (functions.file.isVideo(link)) return buffer
        if (!functions.crypto.isEncrypted(buffer, link)) return buffer
        const decrypted = Decryption.decrypt(buffer, privateKey, serverPublicKey, session)
        return decrypted
     }
}