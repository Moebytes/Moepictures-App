/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useState} from "react"
import {View, Text, StatusBar} from "react-native"
import {useNavigation} from "@react-navigation/native"
import Toast from "react-native-toast-message"
import PressableHaptic from "../../ui/PressableHaptic"
import store, {useThemeSelector, useSessionSelector, useSearchActions, useFlagActions} from "../../store"
import TitleBar from "../../components/app/TitleBar"
import SearchBar from "../../components/app/SearchBar"
import SearchSuggestions from "../../components/tooltip/SearchSuggestions"
import AnimatedHeaderWrapper from "../../components/app/AnimatedHeaderWrapper"
import GridControls from "../../components/search/GridControls"
import GazeGrid from "../../components/history/GazeGrid"
import SyncIcon from "../../assets/svg/sync.svg"
import {createStylesheet} from "./styles/HistoryScreen.styles"
import functions from "../../functions/Functions"
import permissions from "../../structures/Permissions"

const GazeHistoryScreen: React.FunctionComponent = () => {
    const {i18n, theme, colors} = useThemeSelector()
    const {session} = useSessionSelector()
    const {setSearch: setPostsSearch, setSearchTags: setPostsSearchTags, 
        setSearchFlag, setText: setPostsText} = useSearchActions()
    const {setSearchScrollFlag} = useFlagActions()
    const styles = createStylesheet(colors)
    const [tabVisible, setTabVisible] = useState(true)
    const [text, setText] = useState("")
    const [search, setSearch] = useState("")
    const [searchTags, setSearchTags] = useState<string[]>([])
    const [syncing, setSyncing] = useState(false)
    const navigation = useNavigation()

    const pressAction = () => {
        const query = `gaze:${session.username}`
        setPostsText("")
        setPostsSearchTags([query])
        setPostsSearch(query)
        setSearchFlag(true)
        navigation.navigate("Posts", undefined, {pop: true})
        setSearchScrollFlag(true)
    }

    const syncGazeHistory = async () => {
        if (syncing) return
        if (!session.username) {
            return Toast.show({text1: i18n.toast.loginRequired})
        }
        if (!session.emailVerified) {
            return Toast.show({text1: i18n.toast.verificationRequired})
        }
        if (!permissions.isPremium(session)) {
            return Toast.show({text1: i18n.toast.premiumRequired})
        }
        setSyncing(true)
        try {
            await functions.gaze.syncGazeHistory(store.getState, true)
            Toast.show({text1: i18n.toast.gazeSynced})
        } catch {
            Toast.show({text1: i18n.toast.error})
        } finally {
            setSyncing(false)
        }
    }

    const syncButton = (
        <PressableHaptic style={styles.syncButton} disabled={syncing} onPress={syncGazeHistory}>{({pressed}) => (
            <>
            <Text style={[styles.syncText, pressed && {color: colors.white}]}>{i18n.buttons.sync}</Text>
            <SyncIcon width={17} height={17} color={pressed ? colors.white : colors.black}/>
            </>
        )}
        </PressableHaptic>
    )

    const headerJSX = (
        <View style={styles.gazeHeader}>
            <PressableHaptic onPress={pressAction}>
                <Text style={styles.title}>{i18n.history.gaze}</Text>
            </PressableHaptic>
            <View style={styles.gazeControls}>
                <GridControls/>
                {syncButton}
            </View>
        </View>
    )

    return (
        <View style={{flex: 1, backgroundColor: colors.background}}>
            <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"}/>
            <AnimatedHeaderWrapper visible={tabVisible}>
                <TitleBar/>
                <SearchBar managedProps={{text, setText, searchTags, setSearchTags, setSearch}}/>
            </AnimatedHeaderWrapper>
            <SearchSuggestions text={text} addSuggestion={(suggestion) => {
                setSearchTags((tags) => [...tags, suggestion.tag])
                setText("")
            }}/>
            <GazeGrid query={search} header={headerJSX} tabVisible={tabVisible} setTabVisible={setTabVisible}/>
        </View>
    )
}

export default GazeHistoryScreen