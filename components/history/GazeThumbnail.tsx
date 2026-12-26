/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React from "react"
import {Keyboard, Pressable, useWindowDimensions} from "react-native"
import {useNavigation} from "@react-navigation/native"
import {useThemeSelector, useLayoutSelector, useSearchSelector, useSessionSelector} from "../../store"
import {createStylesheet} from "../image/styles/GroupImage.styles"
import FilterImage from "../image/FilterImage"
import {PostFull} from "../../types/Types"
import functions from "../../functions/Functions"

interface Props {
    post: PostFull
    tileSize?: {width: number, height: number}
    onPress: () => void
}

const GazeThumbnail: React.FunctionComponent<Props> = (props) => {
    const {colors} = useThemeSelector()
    const {tablet, keyboardOpen} = useLayoutSelector()
    const {sizeType, tiling} = useSearchSelector()
    const {session} = useSessionSelector()
    const {width} = useWindowDimensions()
    const navigation = useNavigation()
    const styles = createStylesheet(colors)
    const image = props.post.images[0]
    const img = functions.link.getThumbnailLink(image, "medium", session)
    const {imageSize, columns} = functions.image.getImageSize(sizeType, tiling, tablet, width)

    const ratio = tiling === "square" ? 1 : image.width / image.height
    const border = styles.container.borderWidth * 2
    const tileWidth = Math.min(width / columns - border, imageSize, imageSize * ratio)

    const size = props.tileSize ? {
        width: props.tileSize.width - border,
        height: Math.max(1, props.tileSize.height - border)
    } : {width: tileWidth, height: tileWidth / ratio}

    const onPress = () => {
        if (keyboardOpen || Keyboard.isVisible()) return Keyboard.dismiss()
        props.onPress()
        functions.navigateToPost(props.post.postID, navigation)
    }

    return (
        <Pressable onPress={onPress} style={({pressed}) => [styles.container,
            {alignSelf: "center", marginVertical: tiling === "row" ? 5 : 0}, 
            pressed && {borderColor: colors.borderColor}]}>
            <FilterImage img={img} size={size} fit={tiling === "square" ? "cover" : "contain"}/>
        </Pressable>
    )
}

export default GazeThumbnail