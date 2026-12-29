/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useState, useEffect, useRef} from "react"
import {AppState, useWindowDimensions} from "react-native"
import Toast from "react-native-toast-message"
import store, {useThemeActions, useSessionSelector, useSessionActions, useSearchSelector,
useSearchActions, useThemeSelector, useLayoutActions, useCacheActions,
useFlagActions, useFlagSelector, useFilterSelector, useFilterActions} from "./store"
import asyncStorage from "@react-native-async-storage/async-storage"
import functions from "./functions/Functions"
import permissions from "./structures/Permissions"
import {Languages, PostRating, PostSize, PostSort, PostStyle, 
PostType, Themes, Tiling} from "./types/ParamTypes"
import {siteURL} from "./ui/site"

const AsyncStorage: React.FunctionComponent = () => {
    const {i18n, theme, language, appHue, appSaturation, appLightness} = useThemeSelector()
    const {setTheme, setLanguage, setAppHue, setAppSaturation, setAppLightness} = useThemeActions()
    const {sessionFlag, loginToastFlag} = useFlagSelector()
    const {setSessionFlag, setLoginToastFlag, setStartupReady} = useFlagActions()
    const {setTablet} = useLayoutActions()
    const {setSortedTags, setEmojis} = useCacheActions()
    const {session, showRelated, autosearchInterval, lowPerformance} = useSessionSelector()
    const {setSession, setUserImg, setShowRelated, setAutosearchInterval, setLowPerformance,
    setPrivateFavorites, setPrivateTagFavorites, setUpscaledImages, setShowR18} = useSessionActions()
    const {scroll, tiling, imageType, ratingType, styleType,
        showChildren, sizeType, sortType, sortReverse} = useSearchSelector()
    const {setScroll, setTiling, setImageType, setRatingType, setStyleType,
        setShowChildren, setSizeType, setSortType, setSortReverse} = useSearchActions()
    const {brightness, contrast, hue, saturation, 
        lightness, blur, sharpen, pixelate, splatter} = useFilterSelector()
    const {setBrightness, setContrast, setHue, setSaturation, 
        setLightness, setBlur, setSharpen, setPixelate, setSplatter} = useFilterActions()
    const {width, height} = useWindowDimensions()
    const [loaded, setLoaded] = useState(false)
    const themeSaveTimeout = useRef<NodeJS.Timeout| null>(null)

    useEffect(() => {
        const isTablet = Math.min(width, height) >= 600
        setTablet(isTablet)
    }, [width, height])

    useEffect(() => {
        if (!session.username || !session.emailVerified || !permissions.isPremium(session)) return
        const syncGaze = (force = false) => {
            if (AppState.currentState === "background") return
            functions.gaze.syncGazeHistory(store.getState, force).catch(console.error)
        }
        syncGaze(true)
        const timer = setInterval(syncGaze, 60 * 1000)
        const subscription = AppState.addEventListener("change", (state) => {
            if (state === "active") syncGaze()
        })
        return () => {
            clearInterval(timer)
            subscription.remove()
        }
    }, [session.username, session.emailVerified, session.premium, session.role, session.csrfToken])

    const initThemeSettings = async () => {
        if (!session.username) return

        if (session.themeSettings && Object.keys(session.themeSettings).length) {
            setTheme(session.themeSettings.theme as Themes)
            setAppHue(Number(session.themeSettings.hue))
            setAppSaturation(Number(session.themeSettings.saturation))
            setAppLightness(Number(session.themeSettings.lightness))
        }
    }

    const saveThemeSettings = async () => {
        if (!session.username || !session.emailVerified) return

        if (themeSaveTimeout.current) {
            clearTimeout(themeSaveTimeout.current)
        }

        themeSaveTimeout.current = setTimeout(async () => {
            await functions.http.post("/api/user/themesettings", 
                {theme, hue: appHue, saturation: appSaturation, 
                lightness: appLightness}, session)
        }, 1000)
    }

    useEffect(() => {
        initThemeSettings()
    }, [session])

    useEffect(() => {
        saveThemeSettings()
        return () => {
            if (themeSaveTimeout.current) {
                clearTimeout(themeSaveTimeout.current)
            }
        }
    }, [theme, appHue, appSaturation, appLightness, session])

    const setSessionCookie = async (showLoginToast = false) => {
        const response = await functions.http.fetch(siteURL)
        await functions.http.updateSessionCookie(response)
        const cookie = await functions.http.get("/api/user/session", null, session)
        if (showLoginToast && cookie.username) {
            if (cookie.deleted) {
                await functions.http.put("/api/user/undelete", null, cookie)
                Toast.show({text1: i18n.banner.accountRestored})
                setSessionFlag(true)
            } else {
                let msg = language === "ja" ? `${functions.util.toProperCase(cookie.username)}${i18n.toast.loggedIn}` : 
                    `${i18n.toast.loggedIn}${functions.util.toProperCase(cookie.username)}`
                Toast.show({text1: msg})
            }
        }
        if (cookie.username && cookie.emailVerified && !permissions.isPremium(cookie)) {
            await functions.http.post("/api/user/upscaledimages", {reset: true}, cookie).catch(() => null)
        }
        setSession(cookie)
    }

    const cacheEmojis = async () => {
        const emojis = await functions.cache.emojisCache(session)
        setEmojis(emojis)
    }

    const cacheSortedTags = async () => {
        const sorted = await functions.cache.sortedTagCounts("all", session)
        setSortedTags(sorted)
    }

    const updatePfp = () => {
        if (session.username) {
            let img = session.image ? functions.link.getFolderLink("pfp", session.image, session.imageHash) : 
                `${siteURL}/favicon.png`
            setUserImg(img)
        }
    }

    const syncSettings = () => {
        if (session.username) {
            setShowRelated(session.showRelated)
            setAutosearchInterval(Math.floor(session.autosearchInterval / 1000))
            setPrivateFavorites(!session.publicFavorites)
            setPrivateTagFavorites(!session.publicTagFavorites)
            setUpscaledImages(session.upscaledImages)
            setShowR18(session.showR18)
        }
    }

    const restoreSettings = async () => {
        let keys = [
            "theme",
            "appHue",
            "appSaturation",
            "appLightness",
            "language",
            "scroll",
            "tiling",
            "showRelated",
            "autosearchInterval",
            "lowPerformance",
            "imageType",
            "ratingType",
            "styleType",
            "showChildren",
            "sizeType",
            "sortType",
            "sortReverse",
            "brightness",
            "contrast",
            "hue",
            "saturation",
            "lightness",
            "blur",
            "sharpen",
            "pixelate",
            "splatter"
        ]

        const saved = await asyncStorage.getMany(keys)

        if (saved.theme) setTheme(saved.theme as Themes)
        if (saved.language) setLanguage(saved.language as Languages)
        if (saved.appHue) setAppHue(Number(saved.appHue))
        if (saved.appSaturation) setAppSaturation(Number(saved.appSaturation))
        if (saved.appLightness) setAppLightness(Number(saved.appLightness))
        if (saved.scroll) setScroll(saved.scroll === "true")
        if (saved.tiling) setTiling(saved.tiling as Tiling)
        if (saved.imageType) setImageType(saved.imageType as PostType)
        if (saved.ratingType) setRatingType(saved.ratingType as PostRating)
        if (saved.styleType) setStyleType(saved.styleType as PostStyle)
        if (saved.showChildren) setShowChildren(saved.showChildren  === "true")
        if (saved.sizeType) setSizeType(saved.sizeType as PostSize)
        if (saved.sortType) setSortType(saved.sortType as PostSort)
        if (saved.sortReverse) setSortReverse(saved.sortReverse === "sortReverse")
        if (saved.showRelated) setShowRelated(saved.showRelated === "true")
        if (saved.autosearchInterval) setAutosearchInterval(Number(saved.autosearchInterval))
        if (saved.lowPerformance) setLowPerformance(saved.lowPerformance === "true")
        if (saved.brightness) setBrightness(Number(saved.brightness))
        if (saved.contrast) setContrast(Number(saved.contrast))
        if (saved.hue) setHue(Number(saved.hue))
        if (saved.saturation) setSaturation(Number(saved.saturation))
        if (saved.lightness) setLightness(Number(saved.lightness))
        if (saved.blur) setBlur(Number(saved.blur))
        if (saved.sharpen) setSharpen(Number(saved.sharpen))
        if (saved.pixelate) setPixelate(Number(saved.pixelate))
        if (saved.splatter) setSplatter(Number(saved.splatter))

        setLoaded(true)
    }

    useEffect(() => {
        const startup = async () => {
            await Promise.allSettled([restoreSettings(), setSessionCookie()])
            setStartupReady(true)
        }
        startup()
    }, [])

    useEffect(() => {
        updatePfp()
        syncSettings()
    }, [session])

    useEffect(() => {
        if (sessionFlag) {
            setSessionCookie(loginToastFlag)
            setLoginToastFlag(false)
            setSessionFlag(false)
        }
    }, [sessionFlag])

    useEffect(() => {
        if (!loaded) return
        cacheEmojis()
        cacheSortedTags()
    }, [loaded])

    useEffect(() => {
        if (!loaded) return
        asyncStorage.setItem("theme", theme)
        asyncStorage.setItem("language", language)
        asyncStorage.setItem("appHue", String(appHue))
        asyncStorage.setItem("appSaturation", String(appSaturation))
        asyncStorage.setItem("appLightness", String(appLightness))
        asyncStorage.setItem("showRelated", String(showRelated))
        asyncStorage.setItem("autosearchInterval", String(autosearchInterval))
        asyncStorage.setItem("lowPerformance", String(lowPerformance))
    }, [theme, language, appHue, appSaturation, appLightness, 
        showRelated, autosearchInterval, lowPerformance])

    useEffect(() => {
        if (!loaded) return
        asyncStorage.setItem("scroll", String(scroll))
        asyncStorage.setItem("tiling", String(tiling))
        asyncStorage.setItem("imageType", String(imageType))
        asyncStorage.setItem("ratingType", String(ratingType))
        asyncStorage.setItem("styleType", String(styleType))
        asyncStorage.setItem("showChildren", String(showChildren))
        asyncStorage.setItem("sizeType", String(sizeType))
        asyncStorage.setItem("sortType", String(sortType))
        asyncStorage.setItem("sortReverse", String(sortReverse))
    }, [scroll, tiling, imageType, ratingType, styleType,
        showChildren, sizeType, sortType, sortReverse])

    
    useEffect(() => {
        if (!loaded) return
        asyncStorage.setItem("brightness", String(brightness))
        asyncStorage.setItem("contrast", String(contrast))
        asyncStorage.setItem("hue", String(hue))
        asyncStorage.setItem("saturation", String(saturation))
        asyncStorage.setItem("lightness", String(lightness))
        asyncStorage.setItem("blur", String(blur))
        asyncStorage.setItem("sharpen", String(sharpen))
        asyncStorage.setItem("pixelate", String(pixelate))
        asyncStorage.setItem("splatter", String(splatter))
    }, [brightness, contrast, hue, saturation, 
        lightness, blur, sharpen, pixelate, splatter])

    return null
}

export default AsyncStorage