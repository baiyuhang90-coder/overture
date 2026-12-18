package com.baiyuhang.overture

import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings

/**
 * First-run help. The app asks for no runtime permission at all: the light needs none.
 * What Android does not let an app grant itself is (1) becoming the live wallpaper — the system
 * always shows its own confirm — and (2) the brand-specific "auto start / background" switches
 * on Xiaomi, Huawei, OPPO, vivo… For those we open the exact page in one tap.
 */
object Guide {

    fun isOurWallpaper(ctx: Context): Boolean = try {
        WallpaperManager.getInstance(ctx).wallpaperInfo?.packageName == ctx.packageName
    } catch (_: Exception) { false }

    fun setWallpaper(ctx: Context) {
        val i = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER)
            .putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, ComponentName(ctx, OvertureWallpaper::class.java))
        if (!tryStart(ctx, i)) tryStart(ctx, Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER))
    }

    /** the brand's own background switch, or null where stock Android needs nothing */
    class Step(val brand: String, val what: String, val intents: List<Intent>)

    fun brandStep(ctx: Context): Step? {
        val pkg = ctx.packageName
        val m = (Build.MANUFACTURER + " " + Build.BRAND).lowercase()
        fun cn(p: String, c: String) = Intent().setComponent(ComponentName(p, c))
        return when {
            listOf("xiaomi", "redmi", "poco").any { it in m } -> Step("小米", "允许自启动", listOf(
                cn("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"),
                Intent("miui.intent.action.APP_PERM_EDITOR")
                    .setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
                    .putExtra("extra_pkgname", pkg)))
            "honor" in m -> Step("荣耀", "允许自启动和后台活动", listOf(
                cn("com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
                cn("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity")))
            "huawei" in m -> Step("华为", "允许自启动和后台活动", listOf(
                cn("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
                cn("com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity")))
            listOf("oppo", "realme", "oneplus").any { it in m } -> Step("OPPO / 一加 / realme", "允许自启动", listOf(
                cn("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"),
                cn("com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"),
                cn("com.oplus.safecenter", "com.oplus.safecenter.permission.startup.StartupAppListActivity"),
                cn("com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity")))
            listOf("vivo", "iqoo").any { it in m } -> Step("vivo / iQOO", "允许后台启动", listOf(
                cn("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"),
                cn("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager")))
            "meizu" in m -> Step("魅族", "允许后台运行", listOf(
                Intent("com.meizu.safe.security.SHOW_APPSEC").addCategory(Intent.CATEGORY_DEFAULT).putExtra("packageName", pkg)))
            else -> null   // Pixel, Samsung, Sony, Motorola, Nothing…: a live wallpaper needs nothing more
        }
    }

    fun openBrandStep(ctx: Context, s: Step) {
        for (i in s.intents) if (tryStart(ctx, i)) return
        // the brand moved its page: fall back to this app's own settings page
        tryStart(ctx, Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.packageName)))
    }

    private fun tryStart(ctx: Context, i: Intent): Boolean = try {
        if (ctx !is android.app.Activity) i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ctx.startActivity(i); true
    } catch (_: Exception) { false }
}
