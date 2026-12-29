/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useState, useEffect, useEffectEvent, useRef} from "react"
import {View, Image, FlatList, RefreshControl,
NativeSyntheticEvent, NativeScrollEvent, useWindowDimensions} from "react-native"
import {useThemeSelector, useLayoutSelector, useSearchSelector, useFlagSelector,
useFlagActions, useSessionSelector, useSearchActions, useCacheActions,
useActiveSelector, useActiveActions} from "../../store"
import {createStylesheet} from "./styles/ImageGrid.styles"
import {nextNavigationOffset} from "./useNavigationPagination"
import PostGridList, {GridRenderItem} from "./PostGridList"
import GridImage from "../image/GridImage"
import PageButtons from "./PageButtons"
import {useAutoHideScroll} from "../app/useAutoHideScroll"
import {useSearchPostsInfiniteQuery, useSearchPostsPageQuery} from "../../api"
import {PostSearch} from "../../types/PostTypes"
import functions from "../../functions/Functions"

const noresults = require("../../assets/images/noresults.png")

interface Props {
    ref: React.RefObject<FlatList| null>
    setShowBackToTop: React.Dispatch<React.SetStateAction<boolean>>
    onScrollChange?: (visible: boolean) => void
    isLoading: React.RefObject<boolean>
}

const ImageGrid: React.FunctionComponent<Props> = (props) => {
    const {colors} = useThemeSelector()
    const {firstLoad} = useActiveSelector()
    const {setFirstLoad} = useActiveActions()
    const {session, autosearchInterval} = useSessionSelector()
    const {tablet, headerHeight, tabBarHeight} = useLayoutSelector()
    const {startupReady, imageSearchFlag, randomSearchFlag} = useFlagSelector()
    const {setImageSearchFlag, setRandomSearchFlag} = useFlagActions()
    const {search, searchFlag, scroll, imageType, ratingType, styleType, showChildren, sortType,
    sortReverse, sizeType, tiling, pageMultiplier, autoScroll, autoSearch} = useSearchSelector()
    const {setNavigationPosts} = useCacheActions()
    const {setAutoScroll, setScrolling, setSearchFlag} = useSearchActions()
    const styles = createStylesheet(colors)
    const {handleScroll} = useAutoHideScroll(props.onScrollChange)
    const {width} = useWindowDimensions()
    const [page, setPage] = useState(1)
    const [refreshKey, setRefreshKey] = useState(0)
    const [randomGaze, setRandomGaze] = useState(false)
    const [randomPosts, setRandomPosts] = useState<PostSearch[]>([])
    const scrollOffsetRef = useRef(0)
    const autoSearchRef = useRef<NodeJS.Timeout | null>(null)
    const searchingRef = useRef(false)

    useEffect(() => {
        props.ref.current?.scrollToOffset({offset: 0, animated: true})
    }, [page])

    useEffect(() => {
        let frame: number

        const step = () => {
            props.ref.current?.scrollToOffset({
                offset: scrollOffsetRef.current + 1,
                animated: false
            })
            frame = requestAnimationFrame(step)
        }

        if (autoScroll) {
            frame = requestAnimationFrame(step)
        }

        return () => cancelAnimationFrame(frame)
    }, [autoScroll])

    const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        scrollOffsetRef.current = event.nativeEvent.contentOffset.y
        functions.render.backToTopScroll(event, props.setShowBackToTop)
        handleScroll(event)
    }

    const stopAutoScroll = () => {
        if (autoScroll) setAutoScroll(false)
    }

    let initial = tablet ? 15 : 16
    const pageSize = initial * pageMultiplier

    const gazeSearch = /(?:^|\s)gaze:/i.test(search)
    const sort = gazeSearch && randomGaze ? "random" : functions.valid.parseSort(sortType, sortReverse)
    const {columns} = functions.image.getImageSize(sizeType, tiling, tablet, width)

    const reverseSearch = imageSearchFlag !== null
    const randomSearch = !gazeSearch && randomPosts.length > 0

    const skip = !startupReady || searchFlag || reverseSearch || randomSearch
    const infiniteQuery = useSearchPostsInfiniteQuery(
        {query: search, type: imageType, rating: ratingType, style: styleType, sort, showChildren, refreshKey},
        {skip: skip || !scroll, refetchOnMountOrArgChange: gazeSearch}
    )

    const pageQuery = useSearchPostsPageQuery(
        {query: search, type: imageType, rating: ratingType, style: styleType, sort, showChildren,
        offset: (page - 1) * pageSize, limit: pageSize, refreshKey},
        {skip: skip || scroll, refetchOnMountOrArgChange: gazeSearch}
    )

    let posts = reverseSearch ? imageSearchFlag :
        randomSearch ? randomPosts :
        scroll ? (infiniteQuery.currentData?.pages.flat() ?? [])
        : (pageQuery.currentData ?? [])

    posts = functions.post.filterPosts(posts, ratingType, session)

    useEffect(() => {
        const timeout = setTimeout(() => setFirstLoad(true), 3000)
        return () => clearTimeout(timeout)
    }, [])

    const onImagePress = () => {
        if (posts.length) {
            setNavigationPosts(posts, reverseSearch || randomSearch ? null : {
                endpoint: "/api/search/posts",
                params: {query: search, type: imageType, rating: ratingType, style: styleType, sort, showChildren},
                offset: scroll ? nextNavigationOffset(infiniteQuery.data?.pageParams) : page * pageSize,
                limit: scroll ? 16 : pageSize
            })
        }
    }

    const renderItem: GridRenderItem<PostSearch> = ({item, tileSize}) => {
        return <GridImage post={item} tileSize={tileSize} onPress={onImagePress}/>
    }

    const isLoading = scroll
        ? infiniteQuery.isFetching && !infiniteQuery.currentData
        : pageQuery.isFetching && !pageQuery.currentData

    props.isLoading.current = isLoading
    
    const renderEmpty = () => {
        if (!firstLoad) return null
        if (isLoading) return null

        return (
            <View style={{flex: 1, justifyContent: "center", alignItems: "center", marginTop: 50}}>
                <Image source={noresults} style={{width: 350, height: 350, resizeMode: "contain"}}/>
            </View>
        )
    }

    const loadMore = () => {
        if (randomSearch) {
            if (!scroll) return
            return getRandomPosts()
        }

        if (infiniteQuery.hasNextPage && !infiniteQuery.isFetchingNextPage) {
            infiniteQuery.fetchNextPage()
        }
    }

    const onRefresh = () => {
        if (gazeSearch && sort === "random") setPage(1)
        setImageSearchFlag(null)
        setRandomPosts([])
        setRefreshKey((prev) => prev + 1)
    }

    useEffect(() => {
        setImageSearchFlag(null)
        setRandomPosts([])
        setRandomGaze(false)
        if (gazeSearch) {
            setPage(1)
            props.ref.current?.scrollToOffset({offset: 0, animated: false})
        }
        if (searchFlag) setSearchFlag(false)
    }, [search, sortType, sortReverse, searchFlag])

    const getRandomPosts = useEffectEvent(async (reset?: boolean) => {
        if (gazeSearch) {
            setRandomGaze(true)
            setPage(1)
            props.ref.current?.scrollToOffset({offset: 0, animated: false})
            setRefreshKey((prev) => prev + 1)
            return
        }
        const result = await functions.http.get("/api/search/posts", {query: search, type: imageType, 
            rating: ratingType, style: styleType, showChildren,
            sort: "random", limit: scroll ? 15 : pageSize}, session)
        setRandomPosts((prev) => reset || !scroll ? result : [...prev, ...result])
    })

    useEffect(() => {
        if (randomSearchFlag) {
            setImageSearchFlag(null)
            getRandomPosts(true)
            setRandomSearchFlag(false)
        }
    }, [randomSearchFlag])

    useEffect(() => {
        if (!randomSearch) return
        if (scroll) return
        getRandomPosts(true)
    }, [page])

    useEffect(() => {
        if (autoSearchRef.current) {
            clearInterval(autoSearchRef.current)
            autoSearchRef.current = null
        }
        if (!autoSearch || gazeSearch) return
        setImageSearchFlag(null)
        
        const search = async () => {
            if (searchingRef.current) return
            searchingRef.current = true
            await getRandomPosts(true)
            searchingRef.current = false
        }

        search()
        autoSearchRef.current = setInterval(search, autosearchInterval * 1000)
        return () => {
            if (autoSearchRef.current) {
                clearInterval(autoSearchRef.current)
                autoSearchRef.current = null
            }
        }
    }, [autoSearch, search, autosearchInterval])

    let totalItems = Number(pageQuery.data?.[0]?.postCount ?? 0)
    if (imageSearchFlag) totalItems = imageSearchFlag.length
    const totalPages = Math.ceil(totalItems / pageSize)

    return (
        <View style={styles.container}>
            <PostGridList
                ref={props.ref}
                style={{flex: 1}}
                
                contentContainerStyle={{
                    backgroundColor: colors.background,
                    marginTop: headerHeight,
                    paddingBottom: tabBarHeight
                }}
                data={posts} 
                renderItem={renderItem}
                keyExtractor={(item) => item.postID.toString()}
                numColumns={columns}
                columnWrapperStyle={columns !== 1 ? styles.row : undefined}

                refreshControl={
                    <RefreshControl
                        refreshing={isLoading}
                        onRefresh={onRefresh}
                        tintColor={colors.iconColor}
                        colors={[colors.iconColor]}
                        progressViewOffset={headerHeight}
                    />}

                onEndReached={scroll ? loadMore : undefined}
                onEndReachedThreshold={scroll ? 0.1 : undefined}
                ListFooterComponent={!scroll ? <PageButtons page={page} setPage={setPage}
                    totalPages={totalPages} marginTop={tiling === "square" ? 10 : 0}/> : undefined}
                ListFooterComponentStyle={!scroll ? styles.footer : undefined}
                ListEmptyComponent={renderEmpty}

                onScroll={onScroll}
                onTouchStart={stopAutoScroll}
                onScrollBeginDrag={() => setScrolling(true)}
                onScrollEndDrag={() => setScrolling(false)}
                onMomentumScrollBegin={stopAutoScroll}
                scrollEventThrottle={16}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
            />
        </View>
    )
}

export default ImageGrid