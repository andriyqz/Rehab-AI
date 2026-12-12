plugins {
    id("com.android.application")
}

val siteUrl = providers.gradleProperty("siteUrl").get().trimEnd('/')
val appVersion = providers.gradleProperty("appVersion").get().toInt()
val keystorePath = providers.environmentVariable("KEYSTORE_FILE").orNull

android {
    namespace = "com.airehab.app"
    compileSdk = 36
    buildToolsVersion = "36.0.0"

    defaultConfig {
        applicationId = "com.airehab.app"
        minSdk = 26
        targetSdk = 36
        versionCode = appVersion
        versionName = appVersion.toString()

        // The site learns from the address which APK it is opened in (frontend/src/lib/androidApp.ts).
        resValue("string", "launch_url", "$siteUrl/?android=$appVersion")
        resValue("string", "site_url", siteUrl)
        // Our half of the link between the app and the site. The other half is
        // frontend/public/.well-known/assetlinks.json; together they remove the address bar.
        resValue(
            "string",
            "asset_statements",
            """[{\"relation\":[\"delegate_permission/common.handle_all_urls\"],""" +
                """\"target\":{\"namespace\":\"web\",\"site\":\"$siteUrl\"}}]""",
        )
    }

    buildFeatures {
        resValues = true
    }

    signingConfigs {
        create("release") {
            if (keystorePath != null) {
                storeFile = file(keystorePath)
                storeType = "PKCS12"
                storePassword = providers.environmentVariable("KEYSTORE_PASSWORD").get()
                keyAlias = "airehab"
                keyPassword = storePassword
            }
        }
    }

    buildTypes {
        debug {
            // Installs next to the real app instead of replacing it.
            applicationIdSuffix = ".debug"
        }
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
    }
}

dependencies {
    // Google's library for an app that shows one site full screen (Trusted Web Activity).
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0")
}
