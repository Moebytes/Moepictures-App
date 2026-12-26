/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {forwardRef, useImperativeHandle, useRef} from "react"
import withGridWrapper, {GridWrapperProps, GridWrapperRef} from "./withGridWrapper"
import FilterImage, {ImageRef} from "./FilterImage"
import functions from "../../functions/Functions"
import path from "path"

const GridImage = forwardRef<GridWrapperRef, GridWrapperProps>((props, parentRef) => {
    const imageRef = useRef<ImageRef>(null)

    useImperativeHandle(parentRef, () => ({
        getDownload: async () => {
            let url = functions.link.getImageLink(props.post.images[0], false)
            let filename = decodeURIComponent(path.basename(functions.util.pruneURLParams(url)))

            if (imageRef.current && props.filtersOn) {
                const base64 = imageRef.current.toDataURL()
                filename = path.basename(filename, path.extname(filename)) + ".png"
                url = await functions.file.saveBase64Image(base64, filename)
            }
            return {url, filename}
        }
    }))

    return (
        <FilterImage ref={imageRef} img={props.img} size={props.size} onLoad={props.onLoad} fit={props.fit}/>
    )
})

export default withGridWrapper(GridImage)