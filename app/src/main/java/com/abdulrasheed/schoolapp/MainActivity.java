package com.abdulrasheed.schoolapp;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.WindowManager;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {
    private static final int REQ_FILE = 1;
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private ValueCallback<Uri[]> fileCb;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(Color.parseColor("#0B1F4B"));
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* ignore */ }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(i, "Choose file"), REQ_FILE);
                } catch (Exception e) {
                    fileCb = null;
                    return false;
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        web.loadUrl("https://" + HOST + "/assets/www/index.html");
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.onAppResume && window.onAppResume()", null);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }

    @Override
    protected void onActivityResult(int rq, int rs, Intent d) {
        super.onActivityResult(rq, rs, d);
        if (rq == REQ_FILE && fileCb != null) {
            Uri[] r = null;
            if (rs == RESULT_OK && d != null && d.getData() != null) r = new Uri[]{d.getData()};
            fileCb.onReceiveValue(r);
            fileCb = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }

    private void toast(final String m) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this, m, Toast.LENGTH_LONG).show());
    }

    private Uri cacheFile(String b64, String name) throws Exception {
        File dir = new File(getCacheDir(), "shared");
        dir.mkdirs();
        File f = new File(dir, name.replaceAll("[^A-Za-z0-9._-]", "_"));
        FileOutputStream os = new FileOutputStream(f);
        os.write(Base64.decode(b64, Base64.DEFAULT));
        os.close();
        return FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", f);
    }

    private class Bridge {
        @JavascriptInterface
        public boolean isApp() { return true; }

        @JavascriptInterface
        public boolean autoReady() { return AutoSendService.isEnabled(MainActivity.this); }

        @JavascriptInterface
        public void armAuto(long ms) { AutoSendService.arm(ms); }

        @JavascriptInterface
        public void disarm() { AutoSendService.disarm(); }

        @JavascriptInterface
        public String lastResult() { return AutoSendService.takeResult(); }

        @JavascriptInterface
        public void keepScreenOn(final boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface
        public void openAccessibility() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)); }
                catch (Exception e) { toast("Open Settings > Accessibility"); }
            });
        }

        @JavascriptInterface
        public void openAppInfo() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
                } catch (Exception e) { toast("Open Settings > Apps > SchoolApp"); }
            });
        }

        @JavascriptInterface
        public void saveFile(String b64, String name, String mime) {
            try {
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                cv.put(MediaStore.Downloads.MIME_TYPE, mime);
                cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/SchoolApp");
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                OutputStream os = getContentResolver().openOutputStream(u);
                os.write(Base64.decode(b64, Base64.DEFAULT));
                os.close();
                toast("Saved in Downloads/SchoolApp: " + name);
            } catch (Exception e) {
                toast("Could not save file: " + e.getMessage());
            }
        }

        @JavascriptInterface
        public void openFile(String b64, String name, String mime) {
            try {
                final Uri u = cacheFile(b64, name);
                final Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(u, mime);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> {
                    try { startActivity(Intent.createChooser(i, "Open with")); }
                    catch (Exception e) { toast("No app found to open this file"); }
                });
            } catch (Exception e) {
                toast("Could not open file: " + e.getMessage());
            }
        }

        @JavascriptInterface
        public void openWhatsApp(final String number, final String text) {
            runOnUiThread(() -> {
                Uri u = Uri.parse("https://wa.me/" + number + "?text=" + Uri.encode(text));
                for (String pkg : new String[]{"com.whatsapp", "com.whatsapp.w4b", null}) {
                    try {
                        Intent i = new Intent(Intent.ACTION_VIEW, u);
                        if (pkg != null) i.setPackage(pkg);
                        startActivity(i);
                        return;
                    } catch (ActivityNotFoundException e) { /* try next */ }
                }
                toast("WhatsApp is not installed");
            });
        }

        @JavascriptInterface
        public void sendPdf(String b64, String name, final String number, final String text) {
            try {
                final Uri u = cacheFile(b64, name);
                runOnUiThread(() -> {
                    for (String pkg : new String[]{"com.whatsapp", "com.whatsapp.w4b", null}) {
                        try {
                            Intent i = new Intent(Intent.ACTION_SEND);
                            i.setType("application/pdf");
                            i.putExtra(Intent.EXTRA_STREAM, u);
                            i.putExtra(Intent.EXTRA_TEXT, text);
                            if (number != null && number.length() > 5) i.putExtra("jid", number + "@s.whatsapp.net");
                            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            if (pkg != null) { i.setPackage(pkg); startActivity(i); }
                            else startActivity(Intent.createChooser(i, "Send result PDF"));
                            return;
                        } catch (ActivityNotFoundException e) { /* try next */ }
                    }
                    toast("WhatsApp is not installed");
                });
            } catch (Exception e) {
                toast("Could not prepare PDF: " + e.getMessage());
            }
        }
    }
}
