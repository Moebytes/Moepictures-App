/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {Alert, Linking, NativeModules, Platform} from "react-native"
import asyncStorage from "@react-native-async-storage/async-storage"
import {siteURL} from "../ui/site"
import {GetEndpoint, PostEndpoint} from "../types/Types"

interface AppleProof {
    token: string
    keyID: string
    assertion: boolean
}

interface AttestRequest {
    challenge: () => Promise<GetEndpoint<"/api/attestation/challenge">["response"]>
    verify: (body: PostEndpoint<"/api/attestation/verify">["params"]) => Promise<Response>
}

export default class AttestFunctions {
    private static pending: Promise<void> | null = null

    private static verifySession = async (request: AttestRequest) => {
        const data = await request.challenge()
        if (data.verified) return
        const {challenge, projectNumber} = data
        if (!challenge) throw new Error("Missing verification challenge")

        if (Platform.OS === "android") {
            if (!projectNumber) throw new Error("Missing Play Integrity project number")
            const token = await NativeModules.PlayIntegrity.attest(projectNumber, challenge)
            const result = await request.verify({platform: "android", challenge, token})
            if (!result.ok) throw new Error("Play Integrity verification failed")
            return
        }

        const keyID = await asyncStorage.getItem("appAttestKeyID")
        let proof: AppleProof
        try {
            proof = await NativeModules.AppAttest.attest(challenge, keyID ?? "")
        } catch (error) {
            if (!keyID || (error as {code?: string}).code !== "INVALID_KEY") throw error
            proof = await NativeModules.AppAttest.attest(challenge, "")
        }
        const result = await request.verify({platform: "ios", challenge, ...proof})
        if (result.status === 409 && proof.assertion) {
            await asyncStorage.removeItem("appAttestKeyID")
            await this.verifySession(request)
            return
        }
        if (!result.ok) throw new Error(`App Attest ${proof.assertion ? "assertion" : "registration"} failed`)
        if (!proof.assertion) await asyncStorage.setItem("appAttestKeyID", proof.keyID)
    }

    public static verify = (request: AttestRequest) => {
        this.pending ??= this.verifySession(request).catch(async (error) => {
            const retry = await new Promise<boolean>((resolve) => {
                Alert.alert("Challenge verification failed", "Challenge verification failed, check your connection.", [
                    {text: "Open website", onPress: () => resolve(false)},
                    {text: "Retry", onPress: () => resolve(true)}
                ], {cancelable: false})
            })
            if (retry) return this.verifySession(request)
            await Linking.openURL(siteURL)
            throw error
        }).then(() => {
            this.pending = null
        }, (error) => {
            setTimeout(() => {
                this.pending = null
            }, 15000)
            throw error
        })
        return this.pending
    }
}