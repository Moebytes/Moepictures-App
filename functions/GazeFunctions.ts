/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import asyncStorage from "@react-native-async-storage/async-storage"
import functions from "./Functions"
import permissions from "../structures/Permissions"
import type {StoreState} from "../store"
import {Session} from "../types/Types"

interface GazeSyncState {
    history: string[]
    updatedAt: number
    lastSync: number
}

export default class GazeFunctions {
    public static syncInterval = 5 * 60 * 1000
    private static queue = Promise.resolve()
    private static listeners = new Set<(username: string) => void>()

    private static enqueue = <T>(action: () => Promise<T>) => {
        const result = this.queue.then(action)
        this.queue = result.then(() => {}, () => {})
        return result
    }

    private static readSyncState = async (key: string): Promise<GazeSyncState> => {
        const saved = await asyncStorage.getItem(key)
        const stored = saved ? JSON.parse(saved) : null
        if (stored && !Array.isArray(stored)) {
            const {history, updatedAt, lastSync, needsInitialSync} = stored
            return {history, updatedAt, lastSync: lastSync ?? (needsInitialSync ? 0 : updatedAt)}
        }
        return {history: stored ?? [], updatedAt: stored?.length ? 1 : 0, lastSync: 0}
    }

    private static writeSyncState = async (key: string, state: GazeSyncState) => {
        await asyncStorage.setItem(key, JSON.stringify(state))
    }

    public static subscribe = (listener: (username: string) => void) => {
        this.listeners.add(listener)
        return () => {this.listeners.delete(listener)}
    }

    public static getGazeHistory = async (session: Session) => {
        if (!session.username || !permissions.isPremium(session)) return []
        const key = `gazeHistory:${session.username}`
        const syncState = await this.enqueue(() => this.readSyncState(key))
        return syncState.history
    }

    public static saveGazeHistory = async (postIDs: string[], session: Session) => {
        if (!session.username || !permissions.isPremium(session) || !postIDs.length) return
        const key = `gazeHistory:${session.username}`

        return this.enqueue(async () => {
            const state = await this.readSyncState(key)
            const [postID, ...rest] = postIDs
            const history = functions.util.appendAndLimit(postID, [...rest, ...state.history], 2000)
            const updatedAt = Math.max(Date.now(), state.updatedAt + 1)
            await this.writeSyncState(key, {...state, history, updatedAt})
            this.listeners.forEach((listener) => listener(session.username))
        })
    }

    public static syncGazeHistory = async (getState: () => StoreState, force?: boolean) => {
        const {session} = getState().session
        if (!session.username || !session.emailVerified || !permissions.isPremium(session)) return
        const key = `gazeHistory:${session.username}`
        const current = () => getState().session.session.username === session.username

        const applySync = (synced: {history?: string[], updatedAt: number}) => this.enqueue(async () => {
            const state = await this.readSyncState(key)
            let {history, updatedAt} = state
            if (synced.history && synced.updatedAt > updatedAt) {
                history = synced.history.map(String).slice(0, 2000)
                updatedAt = synced.updatedAt
            } else if (!state.lastSync && synced.history) {
                history = functions.util.removeDuplicates([...history, ...synced.history.map(String)]).slice(0, 2000)
            }
            await this.writeSyncState(key, {history, updatedAt, lastSync: Date.now()})
            if (history !== state.history) this.listeners.forEach((listener) => listener(session.username))
            return {history, updatedAt}
        })

        const state = await this.enqueue(() => this.readSyncState(key))
        if (!current()) return
        const latest = await functions.http.put("/api/user/syncgaze", {updatedAt: state.lastSync ? state.updatedAt : 0}, session)
        if (!current()) return

        const {history, updatedAt} = await applySync(latest)
        if (!current() || updatedAt <= latest.updatedAt) return
        if (!force && /(?:^|\s)gaze:/i.test(getState().search.search)) return
        const synced = await functions.http.put("/api/user/syncgaze", {history, updatedAt}, session)
        if (current() && synced.history) await applySync(synced)
    }
}