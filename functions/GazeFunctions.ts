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
    sending?: string[]
}

export default class GazeFunctions {
    public static syncInterval = 5 * 60 * 1000
    private static syncQueue = Promise.resolve()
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
        return Array.isArray(stored?.pending) ? stored : {history: [], pending: []}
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
            const views = postIDs.map(String)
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

        const sync = this.syncQueue.then(async () => {
            if (!current()) return
            const upload = force || !/(?:^|\s)gaze:/i.test(getState().search.search)
            const history = upload ? await this.enqueue(async () => {
                const state = await this.readSyncState(key)
                const history = this.merge(state.pending, state.sending ?? [])
                if (history.length) await this.writeSyncState(key, {...state, pending: [], sending: history})
                return history
            }) : []
            if (!current()) return
            const synced = await functions.http.put("/api/user/syncgaze", {history}, session)

            await this.enqueue(async () => {
                if (!current()) return
                const state = await this.readSyncState(key)
                const pending = upload ? state.pending : this.merge(state.pending, state.sending ?? [])
                const history = this.merge(pending, synced.history.map(String))
                await this.writeSyncState(key, {history, pending})
                if (history.length !== state.history.length || history.some((id, i) => id !== state.history[i])) {
                    this.listeners.forEach((listener) => listener(session.username))
                }
            })
        })
        this.syncQueue = sync.catch(() => {})
        return sync
    }
}