/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import functions from "./Functions"
import asyncStorage from "@react-native-async-storage/async-storage"
import decryption from "../structures/Decryption"
import {gunzipSync} from "fflate"
import {Platform} from "react-native"
import {GetEndpoint, PostEndpoint, PutEndpoint, DeleteEndpoint, Session, PostSearchParams} from "../types/Types"
import {siteURL} from "../ui/site"

export default class HTTPFunctions {
    public static privateKey = ""
    public static privateKeyLock = false
    public static publicKey = ""
    public static publicKeyLock = false
    public static sessionCookie = ""

    public static updateSessionCookie = async (response: Response) => {
        const cookieHeader = response.headers.get("set-cookie")
        const sessionCookie = cookieHeader?.match(/(?:^|,\s*)(connect\.sid=[^;,]*)/)?.[1] ?? ""
        if (Platform.OS === "ios") return sessionCookie

        if (sessionCookie && sessionCookie !== this.sessionCookie) {
            this.sessionCookie = sessionCookie
            await asyncStorage.setItem("cookie", sessionCookie)
        } else if (!this.sessionCookie) {
            const savedCookie = await asyncStorage.getItem("cookie")
            if (!this.sessionCookie && savedCookie) this.sessionCookie = savedCookie
        }
        return sessionCookie
    }

    public static refreshKeys = async () => {
        await asyncStorage.removeItem("publicKey")
        await asyncStorage.removeItem("privateKey")
        this.publicKey = ""
        this.privateKey = ""
    }

    public static updateClientKeys = async (session: Session) => {
        if (this.privateKey) return this.privateKey
        if (this.privateKeyLock) await functions.timeout(1000 + Math.random() * 1000)
        if (!this.privateKey) {
            this.privateKeyLock = true
            const savedPublicKey = await asyncStorage.getItem("publicKey") as string
            const savedPrivateKey = await asyncStorage.getItem("privateKey") as string
            if (savedPublicKey && savedPrivateKey) {
                await functions.http.post("/api/client-key", {publicKey: savedPublicKey}, session)
                this.privateKey = savedPrivateKey
            } else {
                const keys = decryption.generateKeys()
                await functions.http.post("/api/client-key", {publicKey: keys.publicKey}, session)
                await asyncStorage.setItem("publicKey", keys.publicKey)
                await asyncStorage.setItem("privateKey", keys.privateKey)
                this.privateKey = keys.privateKey
            }
        }
        return this.privateKey
    }

    public static updateServerKey = async (session: Session) => {
        if (this.publicKey) return this.publicKey
        if (this.publicKeyLock) await functions.timeout(1000 + Math.random() * 1000)
        if (!this.publicKey) {
            this.publicKeyLock = true
            const response = await functions.http.post("/api/server-key", null, session)
            this.publicKey = response.publicKey
        }
        return this.publicKey
    }

    public static arrayBufferToJSON = (arrayBuffer: ArrayBuffer) => {
        if (!arrayBuffer?.byteLength) return

        try {
            const text = Buffer.from(arrayBuffer).toString("utf8")
            return JSON.parse(text)
        } catch {
            return null
        }
    }

    public static request = async (url: string, options: RequestInit | (() => Promise<Response>)): Promise<Response> => {
        const response = typeof options === "function" ? await options() : await fetch(url, options)
        if (response.status !== 428 || response.headers.get("X-Attestation") !== "required" ||
            !url.startsWith(siteURL + "/")) return response
            
        await this.updateSessionCookie(response)
        await functions.attest.verify({
            challenge: () => this.get("/api/attestation/challenge", null, {} as Session),
            verify: async (body) => {
                const headers = {"Content-Type": "application/json"} as {[key: string]: string}
                if (this.sessionCookie) headers.cookie = this.sessionCookie
                const result = await fetch(`${siteURL}/api/attestation/verify`, {
                    method: "POST", headers, credentials: "include", body: JSON.stringify(body)
                })
                await this.updateSessionCookie(result)
                return result
            }
        })
        if (typeof options === "function") return options()
        const headers = new Headers(options.headers)
        if (this.sessionCookie) headers.set("cookie", this.sessionCookie)
        return fetch(url, {...options, headers})
    }

    public static fetch = async (url: string, headers?: {[key: string]: string}) => {
        if (!headers) headers = {} as {[key: string]: string}
        if (this.sessionCookie) headers["cookie"] = this.sessionCookie
        return this.request(url, {headers, credentials: "include"})
    }

    public static getBuffer = async (link: string, headers?: {[key: string]: string}) => {
        try {
            const response = await this.fetch(link, headers)
            return await response.arrayBuffer()
        } catch {
            return new ArrayBuffer(0)
        }
    }

    public static get = async <T extends string>(endpoint: T, params: GetEndpoint<T>["params"], session: Session) => {
        const privateKey = await this.updateClientKeys(session)
        const publicKey = await this.updateServerKey(session)
        const headers = {"x-csrf-token": session.csrfToken}

        const cacheKey = `${endpoint}_${JSON.stringify([session.username, params])}`
        const cacheable = endpoint !== "/api/user/session" && endpoint !== "/api/attestation/challenge" &&
            (params as PostSearchParams)?.sort !== "random"
        if (cacheable) {
            const cachedResponse = functions.cache.cachedResponses.get(cacheKey)
            if (cachedResponse && Date.now() < cachedResponse.expires) {
                return cachedResponse.data as GetEndpoint<T>["response"]
            } else {
                functions.cache.cachedResponses.delete(cacheKey)
            }
        }

        try {
            const parsedURL = functions.util.parseURLParams(siteURL + endpoint, params)
            let response = await this.fetch(parsedURL, headers)
            if (endpoint === "/api/attestation/challenge" && response.status === 401) {
                await this.updateSessionCookie(response)
                const publicKey = await asyncStorage.getItem("publicKey")
                if (publicKey) {
                    await this.post("/api/client-key", {publicKey}, session)
                    response = await this.fetch(parsedURL, headers)
                }
            }
            await this.updateSessionCookie(response)

            if (!response.ok && endpoint === "/api/attestation/challenge") {
                throw new Error(`Challenge request failed`)
            }
            if (response.status === 404) throw new Error("404")
            if (response.status === 403) throw new Error("403")
            if (!response.ok) throw new Error(await response.text())

            const arrayBuffer = await response.arrayBuffer()

            if (response.headers.get("X-Encrypted-Content-Encoding") === "gzip") {
                const compressed = decryption.decryptAPI(arrayBuffer, privateKey, publicKey, session)
                if (!compressed?.byteLength) throw new Error("Failed to decrypt gzip response")
                const data = JSON.parse(Buffer.from(gunzipSync(compressed)).toString("utf8"))
                if (cacheable) functions.cache.cachedResponses.set(cacheKey, {data, expires: Date.now() + functions.cache.cacheDuration})
                return data as GetEndpoint<T>["response"]
            }

            const json = functions.http.arrayBufferToJSON(arrayBuffer)
            if (json !== null) {
                if (cacheable) functions.cache.cachedResponses.set(cacheKey, {data: json, expires: Date.now() + functions.cache.cacheDuration})
                return json as GetEndpoint<T>["response"]
            }

            let decrypted = decryption.decryptAPI(arrayBuffer, privateKey, publicKey, session)?.toString()
            try {
                decrypted = JSON.parse(decrypted!)
            } catch {}
            if (cacheable) functions.cache.cachedResponses.set(cacheKey, {data: decrypted, expires: Date.now() + functions.cache.cacheDuration})
            return decrypted as GetEndpoint<T>["response"]
        } catch (err: any) {
            if (err.message.includes("No public key")) this.refreshKeys()
            return Promise.reject(err)
        }
    }

    public static post = async <T extends string>(endpoint: T, data: PostEndpoint<T>["params"], session: Session) => {
        const headers = {"Content-Type": "application/json", "x-csrf-token": session.csrfToken} as {[key: string]: string}
        if (this.sessionCookie) headers["cookie"] = this.sessionCookie
        try {
            let body = data ? JSON.stringify(data) : null
            let response = await this.request(siteURL + endpoint, {method: "POST", headers, credentials: "include", body})
            await this.updateSessionCookie(response)
            let text = await response.text()
            if (!response.ok) throw new Error(text)
            try {
                text = JSON.parse(text)
            } catch {}
            return text as PostEndpoint<T>["response"]
        } catch (err) {
            return Promise.reject(err)
        }
    }

    public static postForm = async <T extends string>(endpoint: T, data: PostEndpoint<T>["params"], session: Session) => {
        const headers = {"x-csrf-token": session.csrfToken} as {[key: string]: string}
        if (this.sessionCookie) headers["cookie"] = this.sessionCookie
        try {
            let body = data as FormData
            let response = await this.request(siteURL + endpoint, {method: "POST", headers, credentials: "include", body})
            await this.updateSessionCookie(response)
            let text = await response.text()
            if (!response.ok) throw new Error(text)
            try {
                text = JSON.parse(text)
            } catch {}
            return text as PostEndpoint<T>["response"]
        } catch (err) {
            return Promise.reject(err)
        }
    }

    public static put = async <T extends string>(endpoint: T, data: PutEndpoint<T>["params"], session: Session) => {
        const headers = {"Content-Type": "application/json", "x-csrf-token": session.csrfToken} as {[key: string]: string}
        if (this.sessionCookie) headers["cookie"] = this.sessionCookie
        try {
            let body = data ? JSON.stringify(data) : null
            let response = await this.request(siteURL + endpoint, {method: "PUT", headers, credentials: "include", body})
            await this.updateSessionCookie(response)
            let text = await response.text()
            if (!response.ok) throw new Error(text)
            try {
                text = JSON.parse(text)
            } catch {}
            return text as PutEndpoint<T>["response"]
        } catch (err) {
            return Promise.reject(err)
        }
    }

    public static delete = async <T extends string>(endpoint: T, params: DeleteEndpoint<T>["params"], session: Session) => {
        const headers = {"x-csrf-token": session.csrfToken} as {[key: string]: string}
        if (this.sessionCookie) headers["cookie"] = this.sessionCookie
        try {
            const parsedURL = functions.util.parseURLParams(siteURL + endpoint, params)
            let response = await this.request(parsedURL, {method: "DELETE", headers, credentials: "include"})
            await this.updateSessionCookie(response)
            let text = await response.text()
            if (!response.ok) throw new Error(text)
            try {
                text = JSON.parse(text)
            } catch {}
            return text as DeleteEndpoint<T>["response"]
        } catch (err) {
            return Promise.reject(err)
        }
    }
}