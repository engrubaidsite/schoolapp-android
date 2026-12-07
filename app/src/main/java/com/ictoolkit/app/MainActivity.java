package com.ictoolkit.app;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Hosts the I&C toolkit (assets/index.html) full-screen. Works offline; data stays on the phone. */
public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.parseColor("#0a2540"));
        getWindow().setNavigationBarColor(Color.parseColor("#0a2540"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0a2540"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // saves inputs & instrument list
        s.setAllowFileAccess(true);
        web.setWebViewClient(new WebViewClient());
        setContentView(web);
        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        // Android back button returns from a tool to the menu before closing the app
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
