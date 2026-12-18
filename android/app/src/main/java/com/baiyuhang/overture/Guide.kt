package com.baiyuhang.overture

import android.app.Activity
import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings

/**
 * Everything the phone has to allow before the wallpaper can run steadily, as a list of steps.
 * Android never lets an app switch these on by itself; each step opens the exact system dialog or page,
 * and where the system can tell us, we check that it really was allowed.
 */
object Guide {

    class Step(
        val key: String,
        val title: String,
        val note: String,
        /** null = the system cannot tell us; a visit counts as done */
        val isDone: ((Context) -> Boolean)?,
        val intents: (Context) -> List<Intent>,
    )

    val brandName: String by lazy {
        val m = (Build.MANUFACTURER + " " + Build.BRAND).lowercase()
        when {
            listOf("xiaomi", "redmi", "poco").any { it in m } -> "xiaomi"
            "honor" in m -> "honor"
            "huawei" in m -> "huawei"
            listOf("oppo", "realme", "oneplus").any { it in m } -> "oppo"
            listOf("vivo", "iqoo").any { it in m } -> "vivo"
            "meizu" in m -> "meizu"
            "samsung" in m -> "samsung"
            else -> "other"
        }
    }

    fun isOurWallpaper(ctx: Context): Boolean = try {
        WallpaperManager.getInstance(ctx).wallpaperInfo?.packageName == ctx.packageName
    } catch (_: Exception) { false }

    private fun cn(p: String, c: String) = Intent().setComponent(ComponentName(p, c))
    private fun appDetails(ctx: Context) = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.packageName))

    fun steps(ctx: Context): List<Step> {
        val list = ArrayList<Step>()

        // 1 · keep running in the background (a real system dialog: 允许 / 拒绝)
        list += Step("battery", "允许后台运行", if (BuildConfig.FLAVOR == "direct") "系统会弹窗，请选「允许」" else "在列表里找到「屏息」，选「不优化」",
            isDone = { c -> (c.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(c.packageName) },
            intents = { c ->
                val settings = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
                if (BuildConfig.FLAVOR == "direct")
                    listOf(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + c.packageName)), settings)
                else listOf(settings) })

        // 2 · the brand's own auto-start switch
        when (brandName) {
            "xiaomi" -> list += Step("autostart", "允许自启动", "找到「屏息」，打开开关",
                null, { listOf(cn("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity")) })
            "honor" -> list += Step("autostart", "允许自启动和后台活动", "找到「屏息」，改为手动管理并全部打开",
                null, { listOf(cn("com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
                    cn("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity")) })
            "huawei" -> list += Step("autostart", "允许自启动和后台活动", "找到「屏息」，改为手动管理并全部打开",
                null, { listOf(cn("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
                    cn("com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity")) })
            "oppo" -> list += Step("autostart", "允许自启动", "找到「屏息」，打开开关",
                null, { listOf(cn("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"),
                    cn("com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"),
                    cn("com.oplus.safecenter", "com.oplus.safecenter.permission.startup.StartupAppListActivity"),
                    cn("com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity")) })
            "vivo" -> list += Step("autostart", "允许后台启动", "找到「屏息」，打开开关",
                null, { listOf(cn("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"),
                    cn("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager")) })
            "meizu" -> list += Step("autostart", "允许后台运行", "打开「后台运行」",
                null, { c -> listOf(Intent("com.meizu.safe.security.SHOW_APPSEC").addCategory(Intent.CATEGORY_DEFAULT).putExtra("packageName", c.packageName)) })
        }

        // 3 · Xiaomi keeps its own per-app switches, including the live wallpaper one
        if (brandName == "xiaomi") list += Step("miperm", "开启应用权限", "打开「动态壁纸服务」「锁屏显示」「后台弹出界面」",
            null, { c -> listOf(Intent("miui.intent.action.APP_PERM_EDITOR")
                .setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
                .putExtra("extra_pkgname", c.packageName),
                Intent("miui.intent.action.APP_PERM_EDITOR").putExtra("extra_pkgname", c.packageName)) })

        // 4 · the wallpaper itself (the system always asks to confirm)
        list += Step("wallpaper", "设为桌面和锁屏壁纸", "在预览里点「应用」，选「桌面和锁屏」",
            isDone = { c -> isOurWallpaper(c) },
            intents = { c -> listOf(
                Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER)
                    .putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, ComponentName(c, OvertureWallpaper::class.java)),
                Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER),
                Intent.createChooser(Intent(Intent.ACTION_SET_WALLPAPER), "设置壁纸")) })
        return list
    }

    /** last resort for any step: this app's own settings page */
    fun fallback(ctx: Context) = appDetails(ctx)

    fun start(a: Activity, i: Intent): Boolean = try { a.startActivity(i); true } catch (_: Exception) { false }
}
