/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useState, useEffect, useRef} from "react"
import {View, Pressable, Platform} from "react-native"
import {useNavigation} from "@react-navigation/native"
import {UITextView as Text} from "@bsky.app/react-native-uitextview"
import StarRating from "react-native-star-rating-widget"
import Toast from "react-native-toast-message"
import {useLayoutActions, useMiscDialogSelector, useSessionSelector, useThemeSelector} from "../../store"
import {useInvalidatePost} from "../../api"
import {createStylesheet} from "./styles/CutenessMeter.styles"
import DeleteStarIcon from "../../assets/svg/deletestar.svg"
import {PostFull, PostHistory} from "../../types/Types"
import functions from "../../functions/Functions"

interface Props {
    post?: PostFull | PostHistory
}

const CutenessMeter: React.FunctionComponent<Props> = (props) => {
    const {session} = useSessionSelector()
    const {i18n, colors} = useThemeSelector()
    const {showFullscreenImage} = useMiscDialogSelector()
    const {setPostDrawerSwipe} = useLayoutActions()
    const cutenessTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    const [cuteness, setCuteness] = useState(0)
    const [averageCuteness, setAverageCuteness] = useState((props.post as PostFull)?.cuteness || 0)
    const [isAverage, setIsAverage] = useState(false)
    const [loaded, setLoaded] = useState(false)
    const styles = createStylesheet(colors)
    const navigation = useNavigation()
    const invalidatePost = useInvalidatePost()

    const getCuteness = async () => {
        if (!props.post) return
        const cuteness = await functions.http.get("/api/cuteness", {postID: props.post.postID}, session).catch(() => null)
        if ("cuteness" in props.post) {
            setAverageCuteness(props.post.cuteness)
        } else {
            const post = await functions.http.get("/api/post", {postID: props.post.postID}, session)
            if (post) setAverageCuteness(post.cuteness)
        }
        if (cuteness?.cuteness) {
            setCuteness(Number(cuteness.cuteness))
            setIsAverage(false)
        } else {
            setIsAverage(true)
        }
        setLoaded(true)
    }

    const updateCuteness = async (rating: number) => {
        if (!rating || !props.post) return
        await functions.http.post("/api/cuteness/update", {cuteness: Math.round(rating), postID: props.post.postID}, session)
        invalidatePost(props.post.postID)
        setIsAverage(false)
    }

    const deleteRating = async () => {
        if (!props.post) return
        clearTimeout(cutenessTimer.current)
        await functions.http.delete("/api/cuteness/delete", {postID: props.post.postID}, session)
        invalidatePost(props.post.postID)
        setIsAverage(true)
    }

    useEffect(() => {
        getCuteness()
    }, [props.post, session])

    useEffect(() => {
        return () => clearTimeout(cutenessTimer.current)
    }, [props.post?.postID, session.username])

    const changeCuteness = (rating: number) => {
        if (showFullscreenImage) return
        if (!session.emailVerified) {
            return Toast.show({text1: i18n.toast.verificationRequired})
        }
        setCuteness(rating)
        clearTimeout(cutenessTimer.current)
        cutenessTimer.current = setTimeout(() => updateCuteness(rating), 500)
    }

    const ratingStart = () => {
        navigation.setOptions({gestureEnabled: false})
        setPostDrawerSwipe(false)
    }

    const ratingEnd = () => {
        navigation.setOptions({gestureEnabled: true})
        setPostDrawerSwipe(true)
    }

    let iconSize = 30

    if (!session.username || !loaded) return null

    return (
        <View style={styles.container}>
            <View style={styles.headerContainer}>
                <Text style={styles.headerText}>{i18n.sort.cuteness}</Text>
                <Pressable style={styles.iconContainer} onPress={() => deleteRating()}>
                    <DeleteStarIcon width={iconSize} height={iconSize} color={colors.iconColor}/>
                </Pressable>
            </View>
            <View style={styles.starContainer}>
                <StarRating 
                    rating={isAverage ? Number(averageCuteness) : cuteness}
                    onChange={changeCuteness} 
                    color={isAverage ? colors.cutenessAverageColor : colors.cutenessStarColor}
                    fullFraction={true}
                    multiplier={200}
                    snap={0.025}
                    starSize={Platform.OS === "android" ? 45 : 50}
                    strokeWidth={1}
                    hitSlopVertical={20}
                    animationConfig={{scale: 1}}
                    onRatingStart={ratingStart}
                    onRatingEnd={ratingEnd}
                />
                <Text style={styles.text}>{Math.round(isAverage ? Number(averageCuteness) : cuteness)}</Text>
            </View>
        </View>
    )
}

export default CutenessMeter