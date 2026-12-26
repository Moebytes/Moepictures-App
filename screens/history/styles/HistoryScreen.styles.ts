/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {StyleSheet} from "react-native"
import {ThemeColors} from "../../../ui/colors"
import {fonts} from "../../../ui/fonts"

export const createStylesheet = (colors: ThemeColors) => {
    return StyleSheet.create({
        container: {
            display: "flex",
            flexDirection: "column",
            width: "100%",
            paddingVertical: 10,
            paddingHorizontal: 20,
            backgroundColor: colors.background,
            gap: 15,
            flex: 1
        },
        titleContainer: {
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            width: "100%",
            marginBottom: 5
        },
        title: {
            color: colors.iconColor,
            textAlign: "center",
            fontFamily: fonts.tsunagiGothicBlack,
            fontSize: 26,
            lineHeight: 30
        },
        gazeHeader: {
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 13,
            paddingHorizontal: 20,
            paddingVertical: 10
        },
        gazeControls: {
            flexDirection: "row",
            alignItems: "center",
            gap: 13
        },
        syncButton: {
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 7,
            paddingVertical: 5,
            backgroundColor: colors.buttonColorGlass,
            borderRadius: 10,
            gap: 5
        },
        syncText: {
            fontFamily: fonts.tsunagiGothicBlack,
            fontSize: 17,
            lineHeight: 22,
            color: colors.black
        },
        footer: {
            marginBottom: 10
        }
    })
}