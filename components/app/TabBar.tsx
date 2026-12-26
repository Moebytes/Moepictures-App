/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useRef, useEffect, useEffectEvent} from "react"
import {View, Text, Pressable, Animated, LayoutChangeEvent, Platform, FlatList, ScrollView} from "react-native"
import {CommonActions, useNavigation, useNavigationState} from "@react-navigation/native"
import {useSafeAreaInsets} from "react-native-safe-area-context"
import {StackParamList} from "../../App"
import {SvgProps} from "react-native-svg"
import {useThemeSelector, useLayoutSelector, useLayoutActions, useSearchSelector} from "../../store"
import {createStylesheet} from "./styles/TabBar.styles"
import PostsIcon from "../../assets/svg/posts.svg"
import CommentsIcon from "../../assets/svg/comments.svg"
import NotesIcon from "../../assets/svg/notes.svg"
import TagsIcon from "../../assets/svg/tags.svg"
import GroupsIcon from "../../assets/svg/groups.svg"
import HistoryIcon from "../../assets/svg/history-thin.svg"
import ProfileIcon from "../../assets/svg/profile.svg"
import BackToTop from "../post/BackToTop"
import clone from "fast-clone"

interface Props {
    relative?: boolean
    visible?: boolean
    ref?: React.RefObject<FlatList | ScrollView | null>
    backToTop?: boolean
    showBackToTop?: boolean
    isLoading?: boolean
}

type NoParamScreens = {
    [K in keyof StackParamList]: StackParamList[K] extends undefined ? K : never
}[keyof StackParamList]

const TabBar: React.FunctionComponent<Props> = (props) => {
    const {i18n, colors} = useThemeSelector()
    const {tablet, tabBarHeight} = useLayoutSelector()
    const {setTabBarHeight} = useLayoutActions()
    const {scrolling} = useSearchSelector()
    const styles = createStylesheet(colors, tablet)
    const navigation = useNavigation()
    const insets = useSafeAreaInsets()
    const translateY = useRef(new Animated.Value(0)).current
    const backToTopHeight = useRef(new Animated.Value(0)).current
    const pendingBackToTop = useRef(false)
    const appliedBackToTop = useRef(false)
    const ref = useRef<View>(null)

    let iconSize = 43

    const activeRoute = useNavigationState(
        (state) => state.routes[state.index].name
    )

    const recalculateHeight = useEffectEvent(() => {
        requestAnimationFrame(() => {
            ref.current?.measure((x, y, width, height) => {
                if (!height) return
                let offset = Platform.OS === "android" ? 175 : 0
                let newHeight = height + offset
                if (tabBarHeight !== newHeight) setTabBarHeight(newHeight)
            })
        })
    })

    useEffect(() => {
        recalculateHeight()
    }, [activeRoute])

    useEffect(() => {
        pendingBackToTop.current = Boolean(props.showBackToTop)
        if (scrolling) return
        if (appliedBackToTop.current === pendingBackToTop.current) return

        appliedBackToTop.current = pendingBackToTop.current

        Animated.timing(backToTopHeight, {
            toValue: appliedBackToTop.current ? 30 : 0,
            duration: 200,
            useNativeDriver: false
        }).start(({finished}) => {
            if (finished) recalculateHeight()
        })
    }, [props.showBackToTop, scrolling])

    useEffect(() => {
        const visible = props.visible ?? true
        Animated.timing(translateY, {
            toValue: visible ? 0 : tabBarHeight,
            duration: 300,
            useNativeDriver: true
        }).start()
    }, [props.visible])

    const openTab = (screen: NoParamScreens) => {
        if (screen === "Posts") {
            const state = navigation.getState()!

            const routes = clone(state.routes)
            let lastRoute = routes[routes.length - 1]

            if (routes.map((r) => r.name).includes("Post")) {
                if (lastRoute.name !== "Post") {
                    const route = routes.reverse().find((r) => r.name === "Post")
                    const params = route?.params as {postID: string}
                    return navigation.navigate("Post", {postID: params.postID}, {pop: true})
                }
            }
        }
        navigation.dispatch(CommonActions.navigate(screen, undefined, {pop: true}))
    }

    const generateTabsJSX = () => {
        let jsx = [] as React.ReactElement[]

        let tabMap: {screen: NoParamScreens, icon: React.ComponentType<SvgProps>, name: string}[] = [
            {screen: "Posts", icon: PostsIcon, name: i18n.sort.posts},
            {screen: "Comments", icon: CommentsIcon, name: i18n.navbar.comments},
            {screen: "Notes", icon: NotesIcon, name: i18n.navbar.notes},
            {screen: "Tags", icon: TagsIcon, name: i18n.navbar.tags},
            {screen: "Groups", icon: GroupsIcon, name: i18n.sort.groups},
            //{screen: "History", icon: HistoryIcon, name: i18n.sidebar.history},
            {screen: "Profile", icon: ProfileIcon, name: i18n.navbar.profile}
        ]
        for (const tab of tabMap) {
            const Icon = tab.icon
            let active = activeRoute === tab.screen
            if (activeRoute === "Post" && tab.screen === "Posts") active = true
            if (activeRoute === "Tag" && tab.screen === "Tags") active = true
            if (activeRoute === "Group" && tab.screen === "Groups") active = true
            if ((activeRoute === "Terms" || activeRoute === "Privacy" || activeRoute === "Contact"
                || activeRoute === "Copyright" || activeRoute === "Help" || activeRoute === "User"
                || activeRoute === "History" || activeRoute === "GazeHistory"
                || activeRoute === "Favgroups" || activeRoute === "Favgroup")
                && tab.screen === "Profile") active = true
            if ((activeRoute === "PostHistory" || activeRoute === "TagHistory"
                || activeRoute === "GroupHistory")
                && tab.screen === "History") active = true

            jsx.push(
                <Pressable style={styles.iconContainer} key={tab.screen}
                    onPress={() => openTab(tab.screen)}>
                    <Icon width={iconSize} height={iconSize} 
                    color={colors.iconColor}/>
                    <Text style={active ? styles.activeText : styles.text}>{tab.name}</Text>
                </Pressable>
            )
        }

        return jsx
    }

    const onLayout = (event: LayoutChangeEvent) => {
        let offset = Platform.OS === "android" ? 175 : 0
        const height = event.nativeEvent.layout.height + offset
        if (tabBarHeight !== height) setTabBarHeight(height)
    }

    let offset = Platform.OS === "android" ? 10 : 0
    let height = props.relative ? 30 :
        props.isLoading ? 0 : backToTopHeight

    return (
        <Animated.View ref={ref} onLayout={onLayout} style={{...styles.container, 
            paddingBottom: insets.bottom + offset,
            position: props.relative ? "relative" : "absolute",
            transform: [{translateY}]}}>
            {props.backToTop && (
                <Animated.View style={{width: "100%", overflow: "hidden", height}}>
                    <BackToTop ref={props.ref!}/>
                </Animated.View>)}
            <View style={styles.innerContainer}>
                {generateTabsJSX()}
            </View>
        </Animated.View>
    )
}

export default TabBar