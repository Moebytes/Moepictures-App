package com.moebytes.moepictures

import android.util.Base64
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import com.google.android.play.core.integrity.IntegrityManagerFactory
import com.google.android.play.core.integrity.StandardIntegrityManager.PrepareIntegrityTokenRequest
import com.google.android.play.core.integrity.StandardIntegrityManager.StandardIntegrityTokenRequest
import java.security.MessageDigest

private const val NAME = "PlayIntegrity"

class PlayIntegrityPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext) =
    if (name == NAME) PlayIntegrity(reactContext) else null

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    mapOf(NAME to ReactModuleInfo(NAME, PlayIntegrity::class.java.name, false, false, false, false))
  }
}

class PlayIntegrity(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = NAME

  @ReactMethod
  fun attest(projectNumber: String, challenge: String, promise: Promise) {
    val number = projectNumber.toLongOrNull()
    if (number == null) {
      promise.reject("CONFIG", "Invalid project number")
      return
    }
    val digest = MessageDigest.getInstance("SHA-256").digest(challenge.toByteArray())
    val hash = Base64.encodeToString(digest, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
    val manager = IntegrityManagerFactory.createStandard(reactApplicationContext)
    manager.prepareIntegrityToken(
      PrepareIntegrityTokenRequest.builder().setCloudProjectNumber(number).build()
    ).onSuccessTask { provider ->
      provider.request(StandardIntegrityTokenRequest.builder().setRequestHash(hash).build())
    }.addOnSuccessListener { response ->
      promise.resolve(response.token())
    }.addOnFailureListener { error ->
      promise.reject("PLAY_INTEGRITY", error)
    }
  }
}