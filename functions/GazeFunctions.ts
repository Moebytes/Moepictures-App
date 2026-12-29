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
    pending: string[]
    clear?: boolean
    lastSync?: number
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
        if (!Array.isArray(stored?.pending)) return {history: [], pending: []}
        if (stored.sending) {
            stored.pending = this.merge(stored.pending, stored.sending)
            delete stored.sending
        }
        return stored
    }

    private static merge = (first: string[], second: string[]) => {
        return Array.from(new Set([...first, ...second])).slice(0, 2000)
    }

    private static writeSyncState = async (key: string, state: GazeSyncState) => {
        await asyncStorage.setItem(key, JSON.stringify(state))
    }

    public static subscribe = (listener: (username: string) => void) => {
        this.listeners.add(listener)
        return () => {this.listeners.delete(listener)}
    }

    public static getGazeHistory = async (session: Session) => {
        if (!session.username) return []
        const key = `gazeHistory:${session.username}`
        const syncState = await this.enqueue(() => this.readSyncState(key))
        return syncState.history
    }

    public static saveGazeHistory = async (postIDs: string | string[], session: Session) => {
        if (!session.username || !postIDs.length) return
        const key = `gazeHistory:${session.username}`

        return this.enqueue(async () => {
            const state = await this.readSyncState(key)
            const views = Array.isArray(postIDs) ? postIDs.map(String) : [String(postIDs)]
            const history = this.merge(views, state.history)
            const pending = this.merge(views, state.pending)
            await this.writeSyncState(key, {...state, history, pending})
            this.listeners.forEach((listener) => listener(session.username))
        })
    }

    public static syncGazeHistory = async (getState: () => StoreState, force?: boolean) => {
        const {session} = getState().session
        if (!session.username || !session.emailVerified || !permissions.isPremium(session)) return
        const key = `gazeHistory:${session.username}`
        const current = () => getState().session.session.username === session.username

        return this.enqueue(async () => {
            const state = await this.readSyncState(key)
            const lastSync = Date.now()
            if (!current() || (!force && lastSync - (state.lastSync ?? 0) < this.syncInterval)) return
            const synced = await functions.http.put("/api/user/syncgaze", {history: state.pending, clear: state.clear}, session)
            if (!current()) return
            const history = synced.history.map(String)
            await this.writeSyncState(key, {history, pending: [], lastSync})
            if (state.clear || state.pending.length || history.length !== state.history.length ||
                history.some((id, i) => id !== state.history[i])) {
                this.listeners.forEach((listener) => listener(session.username))
            }
        })
    }
}