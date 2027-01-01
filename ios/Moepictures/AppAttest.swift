import CryptoKit
import DeviceCheck
import Foundation
import React

@objc(AppAttest)
final class AppAttest: NSObject {
  @objc static func requiresMainQueueSetup() -> Bool { false }

  @objc(attest:keyID:resolve:reject:)
  func attest(
    _ challenge: String,
    keyID: String,
    resolve: @escaping RCTPromiseResolveBlock,
    reject: @escaping RCTPromiseRejectBlock
  ) {
    let service = DCAppAttestService.shared
    guard service.isSupported else {
      reject("UNSUPPORTED", "App Attest is unavailable on this device.", nil)
      return
    }

    Task {
      let hash = Data(SHA256.hash(data: Data(challenge.utf8)))
      let assertion = !keyID.isEmpty
      var id = keyID
      do {
        let proof: Data
        if assertion {
          proof = try await service.generateAssertion(id, clientDataHash: hash)
        } else {
          id = try await service.generateKey()
          proof = try await service.attestKey(id, clientDataHash: hash)
        }
        resolve(["keyID": id, "assertion": assertion, "token": proof.base64EncodedString()])
      } catch {
        if assertion {
          let invalid = (error as? DCError)?.code == .invalidKey
          reject(invalid ? "INVALID_KEY" : "ASSERTION", "App Attest assertion failed.", error)
        } else if id.isEmpty {
          reject("GENERATE_KEY", "Cannot generate App Attest key.", error)
        } else {
          reject("ATTEST", "Cannot attest installation.", error)
        }
      }
    }
  }
}