plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.baiyuhang.overture"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.baiyuhang.overture"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "0.5"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }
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
