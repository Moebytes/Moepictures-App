/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {Dirs, FileSystem as fs} from "react-native-file-access"
import functions from "./Functions"
import {TagCount, Alias, Session} from "../types/Types"

interface TagCountCache {
    scope: string
    expires: number
    tags: {[key: string]: TagCount}
}

export default class CacheFunctions {
    private static tagCountRequests = new Map<string, Promise<{[key: string]: TagCount}>>()
    public static cachedThumbs = new Map<string, string>()
    private static cachedImages = new Map<string, string>()
    public static cachedResponses = new Map<string, {data: unknown, expires: number}>()
    private static cachedImageBytes = 0
    private static maxImageCacheBytes = 32 * 1024 * 1024
    public static cacheDuration = 1000
    public static cacheExpiryTime = 15 * 60 * 1000
    public static cacheExpiry = Date.now() + this.cacheExpiryTime
    
    public static getImageCache = (cacheKey: string) => {
        if (Date.now() > this.cacheExpiry) {
            this.cachedImages.clear()
            this.cachedImageBytes = 0
            this.cacheExpiry = Date.now() + this.cacheExpiryTime
            return ""
        }
        const image = this.cachedImages.get(cacheKey)
        if (!image) return ""
        this.cachedImages.delete(cacheKey)
        this.cachedImages.set(cacheKey, image)
        return image
    }

    public static setImageCache = (cacheKey: string, image: string) => {
        const previous = this.cachedImages.get(cacheKey)
        if (previous !== undefined) {
            this.cachedImageBytes -= previous.length * 2
            this.cachedImages.delete(cacheKey)
        }

        const size = image.length * 2
        if (size > this.maxImageCacheBytes) return
        while (this.cachedImages.size && this.cachedImageBytes + size > this.maxImageCacheBytes) {
            const oldest = this.cachedImages.keys().next().value!
            this.cachedImageBytes -= this.cachedImages.get(oldest)!.length * 2
            this.cachedImages.delete(oldest)
        }
        this.cachedImages.set(cacheKey, image)
        this.cachedImageBytes += size
    }

    public static clearResponseCache = () => {
        this.cachedResponses.clear()
    }

    public static clearResponseCacheKey = (endpoint: string) => {
        this.cachedResponses.forEach((value, key) => {
            if (key.startsWith(endpoint)) {
                this.cachedResponses.delete(key)
            }
        })
    }

    public static readCache = async <T>(key: string) => {
        const path = `${Dirs.CacheDir}/${key}.json`

        const exists = await fs.exists(path)
        if (!exists) return null

        try {
            const data = await fs.readFile(path, "utf8")
            return JSON.parse(data) as T
        } catch {
            return null
        }
    }

    public static writeCache = async (key: string, value: unknown) => {
        const path = `${Dirs.CacheDir}/${key}.json`
        await fs.writeFile(path, JSON.stringify(value), "utf8")
    }

    public static sortedTagCounts = async (tagsInput: string[] | "all", session: Session) => {
        if (!tagsInput.length) return []
        let tags = tagsInput === "all" ? [] : tagsInput
        let tagCountMap = await this.tagCountsCache(session)
        if (!tags.length) tags = Object.keys(tagCountMap)
        const result = tags.map((tag) => tagCountMap[tag]).filter(Boolean)
        return result.sort((a, b) => b.count > a.count ? 1 : -1)
    }

    public static tagCountsCache = async (session: Session) => {
        const scope = session.username || ""
        const pending = this.tagCountRequests.get(scope)
        if (pending) return pending

        const request = async () => {
            const cache = await this.readCache<TagCountCache>("tagCounts").catch(() => null)

            if (cache?.scope === scope && cache.expires > Date.now() && Object.keys(cache.tags || {}).length) {
                return cache.tags
            }
            const counts = await functions.http.get("/api/tag/counts", {tags: [], compress: true}, session)
            const tags = Object.fromEntries(counts.map((tag) => [tag.tag, tag]))

            if (counts.length) {
                const expires = Date.now() + this.cacheExpiryTime
                await this.writeCache("tagCounts", {scope, expires, tags}).catch(() => null)
            }
            return tags
        }
        const promise = request()
        this.tagCountRequests.set(scope, promise)
        try {
            return await promise
        } finally {
            this.tagCountRequests.delete(scope)
        }
    }

    public static aliasCache = async (session: Session) => {
        const cache = await this.readCache<Alias[]>("aliases")
        if (cache) {
            return cache
        } else {
            let aliasMap = await functions.http.get("/api/tag/aliases", {aliases: []}, session)
            this.writeCache("aliases", aliasMap)
            return aliasMap
        }
    }

    public static emojisCache = async (session: Session) => {
        const cache = await this.readCache<{[key: string]: string}>("emojis")
        if (cache && Object.keys(cache).length) {
            return cache
        } else {
            let emojis = await functions.http.get("/api/misc/emojis", null, session)
            this.writeCache("emojis", emojis)
            return emojis
        }
    }
}
