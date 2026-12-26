/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useState, useRef, useEffect} from "react"
import {View, Image, FlatList, RefreshControl, useWindowDimensions,
NativeSyntheticEvent, NativeScrollEvent} from "react-native"
import {useIsFocused} from "@react-navigation/native"
import store, {useThemeSelector, useLayoutSelector, useSearchSelector, useSessionSelector,
useSearchActions, useCacheActions} from "../../store"
import TabBar from "../app/TabBar"
import {useAutoHideScroll} from "../app/useAutoHideScroll"
import PageButtons from "../search/PageButtons"
import PostGridList, {GridRenderItem} from "../search/PostGridList"
import {createStylesheet} from "../search/styles/ImageGrid.styles"
import GazeThumbnail from "./GazeThumbnail"
import {PostFull} from "../../types/Types"
import permissions from "../../structures/Permissions"
import functions from "../../functions/Functions"

const noresults = require("../../assets/images/noresults.png")
const login = require("../../assets/images/login.png")
const premiumrequired = require("../../assets/images/premiumrequired.png")

interface Props {
    query: string
    header: React.ReactElement
    tabVisible: boolean
    setTabVisible: (visible: boolean) => void
}

const GazeGrid: React.FunctionComponent<Props> = (props) => {
    const {colors} = useThemeSelector()
    const {session} = useSessionSelector()
    const {tablet, headerHeight, tabBarHeight} = useLayoutSelector()
    const {scroll, tiling, sizeType, pageMultiplier, 
        ratingType, searchHistorySort, sortReverse} = useSearchSelector()
    const {setScrolling} = useSearchActions()
    const {setNavigationPosts} = useCacheActions()
    const {handleScroll} = useAutoHideScroll(props.setTabVisible)
    const {width} = useWindowDimensions()
    const focused = useIsFocused()
    const styles = createStylesheet(colors)
    const ref = useRef<FlatList>(null)
    const postCache = useRef(new Map<string, PostFull | null>())
    const randomOrder = useRef(new Map<string, number>())
    const [posts, setPosts] = useState<PostFull[]>([])
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(0)
    const [refreshKey, setRefreshKey] = useState(0)
    const [loading, setLoading] = useState(true)
    const [showBackToTop, setShowBackToTop] = useState(false)
    const {columns} = functions.image.getImageSize(sizeType, tiling, tablet, width)

    const query = props.query.trim().toLowerCase()
    const showLoading = loading && !posts.length
    const pageSize = (tablet ? 15 : 16) * (scroll ? 1 : pageMultiplier)

    useEffect(() => {
        if (!focused) return
        functions.gaze.syncGazeHistory(store.getState)
        return functions.gaze.subscribe((username) => {
            if (username === session.username) setRefreshKey((prev) => prev + 1)
        })
    }, [focused, session.username])

    useEffect(() => {
        randomOrder.current.clear()
    }, [searchHistorySort, refreshKey])

    useEffect(() => {
        setPage(1)
        setPosts([])
        ref.current?.scrollToOffset({offset: 0, animated: false})
    }, [query, scroll, pageSize, refreshKey, searchHistorySort, sortReverse])

    useEffect(() => {
        if (!scroll) ref.current?.scrollToOffset({offset: 0, animated: true})
    }, [page])

    useEffect(() => {
        if (!focused) return
        let cancelled = false
        const cache = postCache.current
        setLoading(true)

        const populateCache = async (targetIDs: string[]) => {
            const missing = targetIDs.filter((id) => !cache.has(id))
            for (let i = 0; i < missing.length; i += 100) {
                const postIDs = missing.slice(i, i + 100)
                const result = await functions.http.get("/api/posts", {postIDs}, session)
                if (cancelled) return
                for (const id of postIDs) {
                    cache.set(id, null)
                }
                for (const post of result) {
                    if (post.images?.length) cache.set(String(post.postID), post)
                }
            }
        }

        const loadHistory = async () => {
            let history = [...await functions.gaze.getGazeHistory(session)]
            if (cancelled) return
            if (searchHistorySort === "random") {
                const order = randomOrder.current
                for (const id of history) {
                    if (!order.has(id)) order.set(id, Math.random())
                }
                history.sort((a, b) => order.get(a)! - order.get(b)!)
            }
            if (sortReverse) history.reverse()

            if (query) {
                await populateCache(history)
                if (cancelled) return
                history = history.filter((id) => {
                    const post = cache.get(id)
                    return post?.title?.toLowerCase().includes(query) || 
                        post?.englishTitle?.toLowerCase().includes(query)
                })
            }

            const pages = Math.ceil(history.length / pageSize)
            setTotalPages(pages)
            if (page > Math.max(1, pages)) return setPage(Math.max(1, pages))
            if (!pages) return setPosts([])

            const postIDs = history.slice(scroll ? 0 : (page - 1) * pageSize, page * pageSize)
            await populateCache(postIDs)
            if (cancelled) return
            if (scroll && page < pages && !postIDs.slice(-pageSize).some((id) => cache.get(id))) return setPage(page + 1)
            setPosts(postIDs.flatMap((id) => cache.get(id) ?? []))
        }

        loadHistory().finally(() => {
            if (cancelled) return
            setLoading(false)
        })
        return () => {
            cancelled = true
        }
    }, [focused, query, page, pageSize, scroll, refreshKey, 
        ratingType, session, searchHistorySort, sortReverse])

    const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        functions.render.backToTopScroll(event, setShowBackToTop)
        handleScroll(event)
    }

    const renderItem: GridRenderItem<PostFull> = ({item, tileSize}) => {
        return <GazeThumbnail post={item} tileSize={tileSize} onPress={() => setNavigationPosts(posts)}/>
    }

    const renderEmpty = () => {
        if (loading) return null

        if (!session.username) {
            return (
                <View style={{alignItems: "center", marginTop: 50}}>
                    <Image source={login} style={{width: 350, height: 350, resizeMode: "contain"}}/>
                </View>
            )
        }

        if (!permissions.isPremium(session)) {
            return (
                <View style={{alignItems: "center", marginTop: 50}}>
                    <Image source={premiumrequired} style={{width: 350, height: 350, resizeMode: "contain"}}/>
                </View>
            )
        }

        return (
            <View style={{alignItems: "center", marginTop: 50}}>
                <Image source={noresults} style={{width: 350, height: 350, resizeMode: "contain"}}/>
            </View>
        )
    }

    const loadMore = () => {
        if (!loading && page < totalPages) setPage(page + 1)
    }

    return (
        <>
        <PostGridList
            ref={ref}
            style={styles.container}
            contentContainerStyle={{marginTop: headerHeight, paddingBottom: tabBarHeight}}
            data={posts}
            renderItem={renderItem}
            numColumns={columns}
            columnWrapperStyle={columns !== 1 ? styles.row : undefined}

            refreshControl={
                <RefreshControl 
                    refreshing={showLoading}
                    onRefresh={() => {
                        postCache.current.clear()
                        setRefreshKey((prev) => prev + 1)
                    }}
                    tintColor={colors.iconColor}
                    colors={[colors.iconColor]}
                    progressViewOffset={headerHeight}
                />}

            onEndReached={scroll ? loadMore : undefined}
            onEndReachedThreshold={0.1}
            ListHeaderComponent={showLoading ? null : props.header}
            ListFooterComponent={!showLoading && !scroll && totalPages > 1 ? <PageButtons page={page}
                setPage={setPage} totalPages={totalPages} hideEndArrow={true} marginTop={10}/> : null}
            ListFooterComponentStyle={styles.footer}
            ListEmptyComponent={renderEmpty}

            onScroll={onScroll}
            onScrollBeginDrag={() => setScrolling(true)}
            onScrollEndDrag={() => setScrolling(false)}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
        />
        <TabBar visible={props.tabVisible} backToTop={posts.length > 1} ref={ref}
            showBackToTop={showBackToTop} isLoading={loading}/>
        </>
    )
}

export default GazeGrid