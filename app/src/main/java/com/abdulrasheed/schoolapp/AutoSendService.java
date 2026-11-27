package com.abdulrasheed.schoolapp;

import android.accessibilityservice.AccessibilityService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import java.util.List;

/**
 * Presses WhatsApp's Send button ONLY while SchoolApp has armed it for one result
 * (Send to ALL parents). At any other time it does nothing.
 */
public class AutoSendService extends AccessibilityService {
    static final Handler H = new Handler(Looper.getMainLooper());
    static volatile AutoSendService inst;
    static volatile long armedUntil = 0;
    static volatile boolean done = true;
    static volatile String lastResult = "";

    private static final String[] PKGS = {"com.whatsapp", "com.whatsapp.w4b"};
    private static final String[] SEND_IDS = {":id/send", ":id/send_btn", ":id/send_container", ":id/send_button"};
    private static final String[] SEND_WORDS = {"send", "بھیجیں", "ارسال", "भेजें"};
    private static final String[] NOT_ON_WA = {"isn't on WhatsApp", "is not on WhatsApp", "not on WhatsApp"};

    private static final Runnable CHECK = () -> { if (inst != null) inst.tryClick(); };
    private static final Runnable TIMEOUT = () -> finish(false);

    public static boolean isEnabled(Context c) {
        String s = Settings.Secure.getString(c.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (s == null) return false;
        ComponentName me = new ComponentName(c, AutoSendService.class);
        for (String x : s.split(":")) {
            if (x.equalsIgnoreCase(me.flattenToString()) || x.equalsIgnoreCase(me.flattenToShortString())) return true;
        }
        return false;
    }

    public static void arm(long ms) {
        H.removeCallbacks(TIMEOUT);
        H.removeCallbacks(CHECK);
        lastResult = "";
        done = false;
        armedUntil = SystemClock.uptimeMillis() + ms;
        H.postDelayed(TIMEOUT, ms);
    }

    public static void disarm() {
        done = true;
        armedUntil = 0;
        H.removeCallbacks(TIMEOUT);
        H.removeCallbacks(CHECK);
    }

    public static String takeResult() {
        String r = lastResult;
        lastResult = "";
        return r;
    }

    private static void finish(boolean ok) {
        if (done) return;
        done = true;
        armedUntil = 0;
        lastResult = ok ? "ok" : "fail";
        H.removeCallbacks(TIMEOUT);
        H.removeCallbacks(CHECK);
        H.postDelayed(AutoSendService::bringBack, ok ? 1800 : 400);
    }

    private static void bringBack() {
        Context c = inst;
        if (c == null) return;
        try {
            Intent i = new Intent(c, MainActivity.class);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            c.startActivity(i);
        } catch (Exception e) { /* ignore */ }
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        inst = this;
    }

    @Override
    public boolean onUnbind(Intent intent) {
        inst = null;
        return super.onUnbind(intent);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        if (done || SystemClock.uptimeMillis() > armedUntil) return;
        H.removeCallbacks(CHECK);
        H.postDelayed(CHECK, 700);
    }

    @Override
    public void onInterrupt() { }

    private void tryClick() {
        if (done || SystemClock.uptimeMillis() > armedUntil) return;
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) { H.postDelayed(CHECK, 700); return; }
        CharSequence pkg = root.getPackageName();
        if (pkg == null || !pkg.toString().startsWith("com.whatsapp")) { H.postDelayed(CHECK, 700); return; }

        for (String t : NOT_ON_WA) {
            List<AccessibilityNodeInfo> l = root.findAccessibilityNodeInfosByText(t);
            List<AccessibilityNodeInfo> ok = root.findAccessibilityNodeInfosByViewId("android:id/button1");
            if (l != null && !l.isEmpty() && ok != null && !ok.isEmpty()) {
                ok.get(0).performAction(AccessibilityNodeInfo.ACTION_CLICK);
                finish(false);
                return;
            }
        }

        AccessibilityNodeInfo send = findSend(root);
        if (send != null) {
            AccessibilityNodeInfo n = send;
            int up = 0;
            while (n != null && !n.isClickable() && up < 4) { n = n.getParent(); up++; }
            if (n != null && n.isClickable() && n.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
                finish(true);
                return;
            }
        }
        H.postDelayed(CHECK, 900);
    }

    private AccessibilityNodeInfo findSend(AccessibilityNodeInfo root) {
        for (String p : PKGS) {
            for (String id : SEND_IDS) {
                List<AccessibilityNodeInfo> l = root.findAccessibilityNodeInfosByViewId(p + id);
                if (l != null) for (AccessibilityNodeInfo n : l) if (n.isVisibleToUser() && n.isEnabled()) return n;
            }
        }
        List<AccessibilityNodeInfo> btn = root.findAccessibilityNodeInfosByViewId("android:id/button1");
        if (btn != null) for (AccessibilityNodeInfo n : btn) {
            CharSequence t = n.getText();
            if (t != null && isSendWord(t.toString())) return n;
        }
        return byDescription(root, 0);
    }

    private AccessibilityNodeInfo byDescription(AccessibilityNodeInfo n, int depth) {
        if (n == null || depth > 40) return null;
        CharSequence d = n.getContentDescription();
        if (d != null && isSendWord(d.toString()) && n.isVisibleToUser() && n.isEnabled()) return n;
        for (int i = 0; i < n.getChildCount(); i++) {
            AccessibilityNodeInfo r = byDescription(n.getChild(i), depth + 1);
            if (r != null) return r;
        }
        return null;
    }

    private static boolean isSendWord(String s) {
        String t = s.trim().toLowerCase();
        for (String w : SEND_WORDS) if (t.equals(w.toLowerCase())) return true;
        return false;
    }
}
