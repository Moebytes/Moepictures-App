/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React from "react"
import ScalableHaptic from "../../ui/ScalableHaptic"
import {useThemeSelector, useSearchSelector, useSearchActions,
useSearchDialogSelector, useSearchDialogActions} from "../../store"
import PagesIcon from "../../assets/svg/pages.svg"
import ScrollIcon from "../../assets/svg/scroll.svg"
import SquareIcon from "../../assets/svg/square.svg"
import SizeIcon from "../../assets/svg/size.svg"

const GridControls = () => {
    const {colors} = useThemeSelector()
    const {scroll, tiling} = useSearchSelector()
    const {setScroll, setTiling} = useSearchActions()
    const {showSizeDialog} = useSearchDialogSelector()
    const {setShowSizeDialog} = useSearchDialogActions()
    
    const iconSize = 22

    return (
        <>
        <ScalableHaptic icon={scroll ? ScrollIcon : PagesIcon} size={iconSize} color={colors.iconColor}
            onPress={() => setScroll(!scroll)}/>
        <ScalableHaptic icon={SquareIcon} size={iconSize} color={colors.iconColor}
            onPress={() => setTiling(tiling === "row" ? "square" : tiling === "square" ? "column" : "row")}/>
        <ScalableHaptic icon={SizeIcon} size={iconSize} color={colors.iconColor}
            onPress={() => setShowSizeDialog(!showSizeDialog)}/>
        </>
    )
}

export default GridControls