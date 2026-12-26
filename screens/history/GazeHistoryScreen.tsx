/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useState, useRef, useEffect} from "react"
import {View, Text, Image, StatusBar, FlatList, ListRenderItem, RefreshControl,
NativeSyntheticEvent, NativeScrollEvent} from "react-native"
import {useNavigation} from "@react-navigation/native"
import {useAutoHideScroll} from "../../components/app/useAutoHideScroll"
import PressableHaptic from "../../ui/PressableHaptic"
import {useThemeSelector, useLayoutSelector, useSearchSelector, useSessionSelector, useCacheActions,
useSearchActions, useFlagActions} from "../../store"
import TitleBar from "../../components/app/TitleBar"
import SearchBar from "../../components/app/SearchBar"
import TabBar from "../../components/app/TabBar"
import PageButtons from "../../components/search/PageButtons"
import AnimatedHeaderWrapper from "../../components/app/AnimatedHeaderWrapper"
import {createStylesheet} from "./styles/HistoryScreen.styles"
import {SearchHistory} from "../../types/Types"
import permissions from "../../structures/Permissions"
import {nextNavigationOffset} from "../../components/search/useNavigationPagination"
import functions from "../../functions/Functions"

const noresults = require("../../assets/images/noresults.png")
const login = require("../../assets/images/login.png")
const premiumrequired = require("../../assets/images/premiumrequired.png")

const GazeHistoryScreen: React.FunctionComponent = () => {
    const {i18n, theme, colors} = useThemeSelector()
    const {session} = useSessionSelector()
    const {headerHeight, tabBarHeight} = useLayoutSelector()
    const {scroll, searchHistorySort, sortReverse} = useSearchSelector()
    const {setSearch: setPostsSearch, setSearchTags: setPostsSearchTags, setScrolling} = useSearchActions()
    const {setSearchScrollFlag} = useFlagActions()
    const {setNavigationPosts} = useCacheActions()
    const styles = createStylesheet(colors)
    const [tabVisible, setTabVisible] = useState(true)
    const {handleScroll} = useAutoHideScroll(setTabVisible)
    const [page, setPage] = useState(1)
    const [refreshKey, setRefreshKey] = useState(0)
    const [text, setText] = useState("")
    const [search, setSearch] = useState("")
    const [searchTags, setSearchTags] = useState<string[]>([])
    const [showBackToTop, setShowBackToTop] = useState(false)
    const navigation = useNavigation()

    const pressAction = () => {
        setPostsSearchTags([`gaze:${session.username}`])
        setPostsSearch(`gaze:${session.username}`)
        navigation.navigate("Posts", undefined, {pop: true})
        setSearchScrollFlag(true)
    }

    const headerJSX = () => {
        return (
            <View style={styles.container}>
                <PressableHaptic style={styles.titleContainer} onPress={pressAction}>
                    <Text style={styles.title}>{i18n.history.gaze}</Text>
                </PressableHaptic>
            </View>
        )
    }

    return (
        <View style={{flex: 1, backgroundColor: colors.background}}>
            <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"}/>
            <AnimatedHeaderWrapper visible={tabVisible}>
            <TitleBar/>
            <SearchBar managedProps={{text, setText, searchTags, setSearchTags, setSearch}}/>
            </AnimatedHeaderWrapper>
            {headerJSX()}
        </View>
    )
}

export default GazeHistoryScreen