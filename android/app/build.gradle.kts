plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.baiyuhang.overture"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.baiyuhang.hush"
        minSdk = 26
        targetSdk = 36
        versionCode = 12
        versionName = "1.1.1"
    }

    // release key comes from the CI secrets; without them only test builds are made
    val ks = System.getenv("HUSH_KEYSTORE")
    signingConfigs {
        if (ks != null) create("release") {
            storeFile = file(ks)
            storePassword = System.getenv("HUSH_KEYSTORE_PW")
            keyAlias = "hush"
            keyPassword = System.getenv("HUSH_KEYSTORE_PW")
        }
    }
    buildTypes {
        release {
            // shrink + obfuscate: the code is much harder to read and patch
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (ks != null) signingConfig = signingConfigs.getByName("release")
        }
    }

    // direct = APK for sideloading and Chinese stores (shows the system "allow background" dialog)
    // play   = Google Play (no battery-optimization permission: Play restricts it; opens the settings list instead)
    flavorDimensions += "store"
    productFlavors {
        create("direct") { dimension = "store" }
        create("play") { dimension = "store" }
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    // the plates are already JPEG: storing them again compressed only slows loading
    androidResources {
        noCompress += "jpg"
    }
}
