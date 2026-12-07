import javax.inject.Inject

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// versionCode = CI run number, versionName = 1.0.<build>.
val buildNumber = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1

// The game is built by npm (CI runs it first); Gradle only packs game/dist as assets/www.
abstract class SyncWeb @Inject constructor(private val fs: FileSystemOperations) : DefaultTask() {
    @get:InputFiles
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val dist: ConfigurableFileCollection

    @get:OutputDirectory
    abstract val assetsRoot: DirectoryProperty

    @TaskAction
    fun sync() {
        val index = dist.files.singleOrNull()?.resolve("index.html")
        if (index == null || !index.exists()) {
            throw GradleException("game/dist/index.html is missing: run `npm ci && npm run build` in game/ first.")
        }
        fs.sync {
            from(dist)
            into(assetsRoot.dir("www"))
        }
    }
}

val syncWeb by tasks.registering(SyncWeb::class) {
    dist.from(layout.projectDirectory.dir("../game/dist"))
}

androidComponents {
    onVariants { variant ->
        variant.sources.assets?.addGeneratedSourceDirectory(syncWeb, SyncWeb::assetsRoot)
    }
}

android {
    namespace = "app.tamarin"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.tamarin"
        minSdk = 26
        targetSdk = 35
        versionCode = buildNumber
        versionName = "1.0.$buildNumber"
    }

    signingConfigs {
        // Fixed release key, injected by CI from the `release` environment's secrets. Never committed.
        val keystore = System.getenv("TAMARIN_KEYSTORE")
        if (keystore != null && file(keystore).exists()) {
            create("release") {
                storeFile = file(keystore)
                storePassword = System.getenv("TAMARIN_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("TAMARIN_KEY_ALIAS") ?: "tamarin"
                keyPassword = System.getenv("TAMARIN_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }

    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint { abortOnError = false }
}

dependencies {
    // Runtime only: SuiteUpdates keeps its state in mutableStateOf. No compose compiler, no compose UI.
    implementation(platform("androidx.compose:compose-bom:2025.04.01"))
    implementation("androidx.compose.runtime:runtime")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.webkit:webkit:1.13.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.1")
}
