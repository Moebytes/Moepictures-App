/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useState, useRef, useEffect} from "react"
import {View, Text, Image, StatusBar, FlatList, ListRenderItem, RefreshControl,
NativeSyntheticEvent, NativeScrollEvent} from "react-native"
import {useAutoHideScroll} from "../../components/app/useAutoHideScroll"
import {useThemeSelector, useLayoutSelector, useSearchSelector, useSessionSelector, useCacheActions,
useFlagSelector, useFlagActions, useSearchActions} from "../../store"
import {useSearchCommentsInfiniteQuery, useSearchCommentsPageQuery} from "../../api"
import TitleBar from "../../components/app/TitleBar"
import SearchBar from "../../components/app/SearchBar"
import SearchSuggestions from "../../components/tooltip/SearchSuggestions"
import TabBar from "../../components/app/TabBar"
import CommentRow from "../../components/search/CommentRow"
import PageButtons from "../../components/search/PageButtons"
import AnimatedHeaderWrapper from "../../components/app/AnimatedHeaderWrapper"
import {createStylesheet} from "./styles/CommentsScreen.styles"
import {CommentSearch} from "../../types/Types"
import {nextNavigationOffset} from "../../components/search/useNavigationPagination"
import functions from "../../functions/Functions"

const noresults = require("../../assets/images/noresults.png")

const CommentsScreen: React.FunctionComponent = () => {
    const {i18n, theme, colors} = useThemeSelector()
    const {session} = useSessionSelector()
    const {headerHeight, tabBarHeight} = useLayoutSelector()
    const {scroll, ratingType, commentSort, sortReverse} = useSearchSelector()
    const {setScrolling} = useSearchActions()
    const {setNavigationPosts} = useCacheActions()
    const {commentFlag, commentSearchFlag} = useFlagSelector()
    const {setCommentFlag, setCommentSearchFlag} = useFlagActions()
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

    const pageSize = 16

    const infiniteQuery = useSearchCommentsInfiniteQuery(
        {query: search, sort: functions.valid.parseSort(commentSort, sortReverse), refreshKey},
        {skip: !scroll}
    )

    const pageQuery = useSearchCommentsPageQuery(
        {query: search, sort: functions.valid.parseSort(commentSort, sortReverse),
        offset: (page - 1) * pageSize, limit: pageSize, refreshKey},
        {skip: scroll}
    )

    let comments = scroll
        ? (infiniteQuery.data?.pages.flat() ?? [])
        : (pageQuery.data ?? [])

    comments = comments.filter((c) => functions.post.filterPost(c.post, ratingType, session))

    const isLoading = scroll
        ? infiniteQuery.isLoading
        : pageQuery.isLoading

    const refetch = scroll 
        ? infiniteQuery.refetch
        : pageQuery.refetch
    
    useEffect(() => {
        if (commentFlag) {
            refetch()
            setCommentFlag(false)
        }
    }, [commentFlag])

    useEffect(() => {
        if (commentSearchFlag) {
            setPage(1)
            setSearchTags([commentSearchFlag])
            setSearch(commentSearchFlag)
            setCommentSearchFlag(null)
        }
    }, [commentSearchFlag])
    
    const onPress = () => {
        const posts = comments.map((h) => h.post)
        if (posts.length) {
            setNavigationPosts(posts, {
                endpoint: "/api/search/comments",
                params: {query: search, sort: functions.valid.parseSort(commentSort, sortReverse)},
                offset: scroll ? nextNavigationOffset(infiniteQuery.data?.pageParams) : page * pageSize,
                limit: scroll ? 16 : pageSize
            })
        }
    }

    const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        functions.render.backToTopScroll(event, setShowBackToTop)
        handleScroll(event)
    }

    const renderItem: ListRenderItem<CommentSearch> = ({item}) => {
        return <CommentRow comment={item} onPress={onPress} refetch={refetch}/>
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

    const totalItems = Number(pageQuery.data?.[0]?.commentCount ?? 0)
    const totalPages = Math.ceil(totalItems / pageSize)

    const headerJSX = () => {
        if (isLoading) return null

        return (
        <View style={styles.container}>
            <View style={styles.titleContainer}>
                <Text style={styles.title}>{i18n.navbar.comments}</Text>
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
                data={comments} 
                renderItem={renderItem}
                keyExtractor={(item) => item.commentID.toString()}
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

export default CommentsScreen