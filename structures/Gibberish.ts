/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import gibberishModel from "../assets/json/gibberish-model.json"

const characterCounter = (str: string) => {
    let count = 0
    let lastChar = str.charAt(0)
    for (let i = 1; i < str.length; i++) {
        let currentChar = str.charAt(i)
        if (lastChar === currentChar) {
            count++
            if (count > 3) break
            lastChar = currentChar
        } else {
            count = 0
            lastChar = currentChar
        }
    }
    return count > 3 ? true : false
}

const acceptedChars = "abcdefghijklmnopqrstuvwxyz "
const positions: {[key: string]: number} = {}
acceptedChars.split("").forEach((char, index) => {
    positions[char] = index
})

const averageTransitionProbability = (line: string, logProbMatrix: number[][]) => {
    const chars = line.toLowerCase().split("").filter((char) => acceptedChars.includes(char))
    let logProb = 1
    for (let i = 1; i < chars.length; i++) {
        logProb += logProbMatrix[positions[chars[i - 1]]][positions[chars[i]]]
    }
    return Math.exp(logProb / Math.max(chars.length - 1, 1))
}

const detectGibberish = (line: string) => {
    const val1 = averageTransitionProbability(line, gibberishModel.matrix) <= gibberishModel.threshold
    const val2 = characterCounter(line)
    return [val1, val2].filter(Boolean).length
}

export default detectGibberish