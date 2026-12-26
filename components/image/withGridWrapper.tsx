/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useState, useEffect, useRef} from "react"
import {View, Pressable, Linking, useWindowDimensions, Keyboard, NativeSyntheticEvent, Share,
Platform, AppState, Dimensions} from "react-native"
import {useActionSheet} from "@expo/react-native-action-sheet"
import {useNavigation, useRoute, useIsFocused} from "@react-navigation/native"
import ContextMenu, {ContextMenuOnPressNativeEvent} from "react-native-context-menu-view"
import store, {useThemeSelector, useSessionSelector, useLayoutSelector, useFilterSelector,
useSearchSelector, useMiscDialogActions, useLayoutActions} from "../../store"
import {createStylesheet} from "./styles/GridImage.styles"
import functions from "../../functions/Functions"
import permissions from "../../structures/Permissions"
import {PostSearch} from "../../types/Types"
import {siteURL} from "../../ui/site"

const thumbnails = new Map<View, {postID: string, visible: boolean}>()
let appStateListener: ReturnType<typeof AppState.addEventListener> | undefined
let scheduled = false

export const handleGazeIntersect = () => {
    if (scheduled || !thumbnails.size) return
    scheduled = true

    setTimeout(() => {
        scheduled = false
        const {session: {session}, search: {search}} = store.getState()
        if (AppState.currentState !== "active" || /(?:^|\s)gaze:/i.test(search)) return
        if (!session.username || !permissions.isPremium(session)) return

        const {width: windowWidth, height: windowHeight} = Dimensions.get("window")
        const postIDs: string[] = []

        thumbnails.forEach((thumbnail, view) => {
            const rect = view.getBoundingClientRect()
            const width = Math.min(rect.right, windowWidth) - Math.max(rect.left, 0)
            const height = Math.min(rect.bottom, windowHeight) - Math.max(rect.top, 0)
            const visible = width > 0 && height > 0 && 
                width * height >= rect.width * rect.height * 0.01
            if (visible && !thumbnail.visible) postIDs.push(thumbnail.postID)
            thumbnail.visible = visible
        })

        if (postIDs.length) {
            functions.gaze.saveGazeHistory(postIDs.reverse(), session)
        }
    }, 50)
}

interface Props {
    tileSize?: {width: number, height: number}
    post: PostSearch
    onPress?: () => void
}

export interface GridWrapperProps {
    post: PostSearch
    img: string
    size: {width: number, height: number}
    fit: "cover" | "contain"
    filtersOn: boolean
    onLoad: () => void
}

export interface GridWrapperRef {
    getDownload: () => Promise<{url: string, filename: string}>
}

const withGridWrapper = (WrappedComponent: React.ForwardRefExoticComponent<GridWrapperProps & 
    React.RefAttributes<GridWrapperRef>>) => {
    const GridWrapper: React.FunctionComponent<Props> = (props) => {
        const {i18n, theme, colors} = useThemeSelector()
        const {tablet, keyboardOpen, dialogOpen, sharingActive} = useLayoutSelector()
        const {setSharingActive} = useLayoutActions()
        const {sizeType, tiling, search} = useSearchSelector()
        const {setShowSavePrompt} = useMiscDialogActions()
        const {session} = useSessionSelector()
        const {width} = useWindowDimensions()
        const {brightness, contrast, hue, saturation,
            lightness, blur, sharpen, pixelate, splatter} = useFilterSelector()
        const [size, setSize] = useState({width: width / 2, height: width / 2})
        const styles = createStylesheet(colors)
        const [loadedImg, setLoadedImg] = useState("")
        const [loaded, setLoaded] = useState(false)
        const {showActionSheetWithOptions} = useActionSheet()
        const navigation = useNavigation()
        const route = useRoute()
        const focused = useIsFocused()
        const gridRef = useRef<View>(null)
        const gazeSearch = /(?:^|\s)gaze:/i.test(search)
        const childRef = useRef<GridWrapperRef>(null)

        const img = functions.link.getThumbnailLink(props.post.images[0], "medium", session)

        const filtersOn = functions.image.filtersOn({brightness, contrast, hue,
            saturation, lightness, blur, sharpen, pixelate, splatter})

        useEffect(() => {
            const view = gridRef.current
            if (!view || !focused || gazeSearch) return
            if (!loaded || !img || loadedImg !== img) return
            if (!thumbnails.size) appStateListener = AppState.addEventListener("change", handleGazeIntersect)
            thumbnails.set(view, {postID: props.post.postID, visible: false})
            handleGazeIntersect()
            return () => {
                thumbnails.delete(view)
                if (!thumbnails.size) appStateListener?.remove()
            }
        }, [focused, gazeSearch, session.username, props.post.postID, loaded, img, loadedImg])

        useEffect(() => {
            const updateSize = async () => {
                if (props.tileSize) {
                    setSize(props.tileSize)
                    setLoaded(true)
                    return
                }
                if (!img) return
                const {imageSize} = functions.image.getImageSize(sizeType, tiling, tablet, width)
                let size = await functions.image.dynamicResize({uri: img}, imageSize, width)

                if (tiling === "square") {
                    size = {width: imageSize, height: imageSize}
                }
                setSize(size)
                setLoaded(true)
            }
            setLoaded(false)
            updateSize()
        }, [img, tablet, sizeType, tiling, width, props.tileSize?.width, props.tileSize?.height])

        const onPress = () => {
            if (dialogOpen) return
            if (sharingActive) return
            if (keyboardOpen) return Keyboard.dismiss()
            functions.navigateToPost(props.post.postID, navigation)
            props.onPress?.()
        }

        const contextMenu = async (event: NativeSyntheticEvent<ContextMenuOnPressNativeEvent>) => {
            if (event.nativeEvent.name === i18n.contextMenu.openWebsite) {
                Linking.openURL(`${siteURL}/post/${props.post.postID}/${props.post.slug}`)
            } else if (event.nativeEvent.name === i18n.contextMenu.saveImage) {
                const child = childRef.current
                if (!child || !await functions.file.requestWritePermission()) return
                const {url, filename} = await child.getDownload()

                showActionSheetWithOptions({
                    title: i18n.contextMenu.saveLocation,
                    options: [i18n.contextMenu.photos, i18n.contextMenu.files, i18n.buttons.cancel],
                    cancelButtonIndex: 2,
                    tintColor: colors.iconColor,
                    cancelButtonTintColor: colors.iconColor,
                    userInterfaceStyle: theme
                }, async (selectedIndex) => {
                    if (selectedIndex === 0) {
                        await functions.file.saveToCameraRoll(url, filename)
                        setShowSavePrompt(true)
                    } else if (selectedIndex === 1) {
                        await functions.file.saveToFiles(url, filename)
                        setShowSavePrompt(true)
                    }
                })
            } else if (event.nativeEvent.name === i18n.contextMenu.share) {
                const url = `${siteURL}/post/${props.post.postID}/${props.post.slug}`

                let title = props.post.englishTitle || props.post.title || "Post"
                setSharingActive(true)
                try {
                    await Share.share({message: url, title})
                } finally {
                    setSharingActive(false)
                }
            }
        }

        let borderWidth = tiling === "square" ? 0.8 : 1.2
        if (filtersOn && route.name === "Post" && Platform.OS === "android") borderWidth = 0

        const borderColor = functions.post.borderColor(props.post, colors)
        const landscape = size.width > size.height
        const marginVertical = tiling !== "row" ? 0 :
            sizeType === "large" || sizeType === "massive" ? 10 : 5

        const imageSize = tiling === "column" ?
            {width: size.width - borderWidth * 2, height: size.height - borderWidth * 2} : landscape ?
            {width: size.width - borderWidth * 2, height: size.height} :
            {width: size.width, height: size.height - borderWidth * 2}

        return (
            <ContextMenu disableShadow borderRadius={0} previewBackgroundColor="transparent"
                actions={[
                    {title: i18n.contextMenu.openWebsite, icon: "link"},
                    {title: i18n.contextMenu.saveImage, icon: "download"},
                    {title: i18n.contextMenu.share, icon: "share"}
                ]}
                onPress={contextMenu}>
                <Pressable ref={gridRef} onLayout={handleGazeIntersect} style={[styles.container, size,
                    {marginVertical, borderColor, opacity: loaded ? 1 : 0, borderWidth: loaded ? borderWidth : 0}]}
                    onLongPress={() => null} onPress={onPress}>

                    {!loaded && <View style={{position: "absolute", width: "100%", height: "100%"}}/>}

                    <WrappedComponent ref={childRef} post={props.post} img={img} size={imageSize}
                        filtersOn={filtersOn} onLoad={() => setLoadedImg(img)}
                        fit={tiling === "square" ? "cover" : "contain"}/>
                </Pressable>
            </ContextMenu>
        )
    }

    return GridWrapper
}

export default withGridWrapper