/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useState, useRef, useEffect} from "react"
import {View, Text, Image, StatusBar, FlatList, ListRenderItem, RefreshControl,
NativeSyntheticEvent, NativeScrollEvent} from "react-native"
import {useAutoHideScroll} from "../../components/app/useAutoHideScroll"
import {useThemeSelector, useLayoutSelector, useSearchSelector, useSessionSelector, useSearchActions} from "../../store"
import {useSearchTagsInfiniteQuery, useSearchTagsPageQuery} from "../../api"
import TitleBar from "../../components/app/TitleBar"
import SearchBar from "../../components/app/SearchBar"
import SearchSuggestions from "../../components/tooltip/SearchSuggestions"
import TabBar from "../../components/app/TabBar"
import TagRow from "../../components/search/TagRow"
import PageButtons from "../../components/search/PageButtons"
import AnimatedHeaderWrapper from "../../components/app/AnimatedHeaderWrapper"
import {createStylesheet} from "./styles/CommentsScreen.styles"
import {TagSearch} from "../../types/Types"
import functions from "../../functions/Functions"

const noresults = require("../../assets/images/noresults.png")

const TagsScreen: React.FunctionComponent = () => {
    const {i18n, theme, colors} = useThemeSelector()
    const {session} = useSessionSelector()
    const {headerHeight, tabBarHeight} = useLayoutSelector()
    const {scroll, ratingType, tagSort, tagType, sortReverse} = useSearchSelector()
    const {setScrolling} = useSearchActions()
    const styles = createStylesheet(colors)
    const [tabVisible, setTabVisible] = useState(true)
    const {handleScroll} = useAutoHideScroll(setTabVisible)
    const [page, setPage] = useState(1)
    const [refreshKey, setRefreshKey] = useState(0)
    const [text, setText] = useState("")
    const [search, setSearch] = useState("")
    const [searchTags, setSearchTags] = useState<string[]>([])
    const [showBackToTop, setShowBackToTop] = useState(false)
    const ref = useRef<FlatList>(null)

    useEffect(() => {
        ref.current?.scrollToOffset({offset: 0, animated: true})
    }, [page])

    const pageSize = 50

    const infiniteQuery = useSearchTagsInfiniteQuery(
        {query: search, sort: functions.valid.parseSort(tagSort, sortReverse), type: tagType, refreshKey},
        {skip: !scroll}
    )

    const pageQuery = useSearchTagsPageQuery(
        {query: search, sort: functions.valid.parseSort(tagSort, sortReverse), type: tagType,
            offset: (page - 1) * pageSize, limit: pageSize, refreshKey},
        {skip: scroll}
    )

    const filterTags = (tags: TagSearch[]) => {
        let filtered = [] as TagSearch[]
        for (const tag of tags) {
            if (!session.username) if (tag.r18) continue
            if (!functions.post.isR18(ratingType)) if (tag.r18) continue
            filtered.push(tag)
        }
        return filtered
    }

    const tags = scroll
        ? filterTags((infiniteQuery.data?.pages.flat() ?? []))
        : filterTags((pageQuery.data ?? []))


    const isLoading = scroll
        ? infiniteQuery.isLoading
        : pageQuery.isLoading

    const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        functions.render.backToTopScroll(event, setShowBackToTop) 
        handleScroll(event)    
    }

    const renderItem: ListRenderItem<TagSearch> = ({item}) => {
        return <TagRow tag={item}/>
    }

    const renderEmpty = () => {
        if (isLoading) return null
        return (
            <View style={{flex: 1, justifyContent: "center", alignItems: "center", marginTop: 50}}>
                <Image source={noresults} style={{width: 350, height: 350, resizeMode: "contain"}}/>
            </View>
        )
    }

    const loadMore = () => {
        if (infiniteQuery.hasNextPage && !infiniteQuery.isFetchingNextPage) {
            infiniteQuery.fetchNextPage()
        }
    }

    const totalItems = Number(pageQuery.data?.[0]?.tagCount ?? 0)
    const totalPages = Math.ceil(totalItems / pageSize)

    const headerJSX = () => {
        if (isLoading) return null

        return (
        <View style={styles.container}>
            <View style={styles.titleContainer}>
                <Text style={styles.title}>{i18n.navbar.tags}</Text>
            </View>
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
            <SearchSuggestions text={text} addSuggestion={(suggestion) => {
                setSearchTags((tags) => [...tags, suggestion.tag])
                setText("")
            }}/>
            <FlatList
                ref={ref}
                style={{flex: 1}}
                contentContainerStyle={{
                    backgroundColor: colors.background,
                    marginTop: headerHeight,
                    paddingBottom: tabBarHeight
                }}
                data={tags} 
                renderItem={renderItem}
                keyExtractor={(item) => item.tagID.toString()}
                numColumns={1}

                refreshControl={
                    <RefreshControl
                        refreshing={isLoading}
                        onRefresh={() => setRefreshKey((prev) => prev + 1)}
                        tintColor={colors.iconColor}
                        colors={[colors.iconColor]}
                        progressViewOffset={headerHeight}
                    />}

                onEndReached={scroll ? loadMore : undefined}
                onEndReachedThreshold={scroll ? 0.1 : undefined}
                ListHeaderComponent={headerJSX()}
                ListFooterComponent={!scroll ? <PageButtons page={page} 
                    setPage={setPage} totalPages={totalPages}/> : undefined}
                ListFooterComponentStyle={!scroll ? styles.footer : undefined}
                ListEmptyComponent={renderEmpty}

                onScroll={onScroll}
                onScrollBeginDrag={() => setScrolling(true)}
                onScrollEndDrag={() => setScrolling(false)}
                scrollEventThrottle={16}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
            />
            <TabBar visible={tabVisible} backToTop={true} ref={ref} 
                showBackToTop={showBackToTop} isLoading={isLoading}/>
        </View>
    )
}

export default TagsScreen