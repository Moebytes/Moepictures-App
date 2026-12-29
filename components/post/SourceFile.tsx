/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useState} from "react"
import {Pressable, Text, View} from "react-native"
import {errorCodes, isErrorWithCode} from "@react-native-documents/picker"
import Toast from "react-native-toast-message"
import {useMiscDialogActions, useSessionSelector, useThemeSelector} from "../../store"
import {createStylesheet} from "./styles/Commentary.styles"
import PSDIcon from "../../assets/svg/psd.svg"
import {PostFull} from "../../types/Types"
import functions from "../../functions/Functions"
import {siteURL} from "../../ui/site"

interface Props {
    post?: PostFull
}

const SourceFile: React.FunctionComponent<Props> = (props) => {
    const {i18n, colors} = useThemeSelector()
    const {session} = useSessionSelector()
    const {setShowSavePrompt} = useMiscDialogActions()
    const [downloading, setDownloading] = useState(false)
    const styles = createStylesheet(colors)

    let iconSize = 23

    const attachment = props.post?.attachments?.[0]
    if (!attachment) return null

    const download = async () => {
        if (downloading || !props.post) return
        setDownloading(true)
        try {
            const downloadLink = functions.util.parseURLParams(`${siteURL}/api/post/sourcefile`, {
                postID: props.post.postID, filekey: attachment.filekey})
            const headers: {[key: string]: string} = {"x-csrf-token": session.csrfToken}
            if (functions.http.sessionCookie) headers.cookie = functions.http.sessionCookie
            await functions.file.saveToFiles(downloadLink, attachment.name, headers)
            setShowSavePrompt(true)
        } catch (error) {
            if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) return
            Toast.show({text1: i18n.toast.error})
        } finally {
            setDownloading(false)
        }
    }

    return (
        <View style={styles.container}>
            <View style={[styles.headerContainer, {gap: 7}]}>
                <Text style={styles.headerText}>{i18n.labels.sourceFile}</Text>
                <View style={[styles.iconContainer, {marginTop: 2}]}>
                    <PSDIcon width={iconSize} height={iconSize} color={colors.iconColor}/>
                </View>
            </View>
            <Pressable style={styles.textContainer} onPress={download} disabled={downloading}>
                <Text style={styles.text}>
                    <Text style={{color: colors.iconColor}}>{i18n.buttons.download} {attachment.name}</Text>
                    {" "}({functions.util.readableFileSize(attachment.size)})
                </Text>
            </Pressable>
        </View>
    )
}

export default SourceFile