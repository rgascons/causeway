package io.github.rgascons.causeway;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.List;
import java.util.Map;

/** Shows the game, which is a web page inside the app, on the whole screen. */
public class GameActivity extends Activity {
    /**
     * Where the page believes it is. Google keeps this address free for pages inside apps. Browsers
     * do not load modules from plain files, and saves belong to an address: it can never change.
     */
    private static final String HOST = "appassets.androidplatform.net";

    private static final String START_PAGE = "https://" + HOST + "/index.html";

    /** The build puts the game in this folder of the app's assets. */
    private static final String GAME_FOLDER = "game";

    private static final Map<String, String> CONTENT_TYPES =
            Map.of(
                    "html", "text/html",
                    "css", "text/css",
                    "js", "text/javascript",
                    "woff2", "font/woff2");

    /** Presses Escape in the game. The result is false if the game had a use for it. */
    private static final String PRESS_ESCAPE =
            "dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))";

    private WebView webView;

    @Override
    protected void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        webView = createWebView();
        FrameLayout frame = new FrameLayout(this);
        frame.addView(webView);
        frame.setOnApplyWindowInsetsListener(GameActivity::keepClearOfCamera);
        setContentView(frame);
        useWholeScreen();
        webView.loadUrl(START_PAGE);
    }

    @SuppressLint("SetJavaScriptEnabled") // the only page it ever shows is our own
    private WebView createWebView() {
        WebView view = new WebView(this);
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true); // where the game saves
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100); // the layout has no room for the phone's larger text
        view.setBackgroundColor(getColor(R.color.background));
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        // holding a finger down is how you move, and must not buzz
        view.setHapticFeedbackEnabled(false);
        view.setOnLongClickListener(pressed -> true);
        view.setWebViewClient(new GameClient());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            // dragging from the edge of the screen moves the player, and does not go back
            view.addOnLayoutChangeListener(
                    (changed, left, top, right, bottom, oldLeft, oldTop, oldRight, oldBottom) ->
                            changed.setSystemGestureExclusionRects(
                                    List.of(new Rect(0, 0, right - left, bottom - top))));
        }
        return view;
    }

    /** Shrinks the page so that a camera in the screen covers none of it. */
    private static WindowInsets keepClearOfCamera(View frame, WindowInsets insets) {
        DisplayCutout cutout =
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? insets.getDisplayCutout() : null;
        if (cutout == null) {
            frame.setPadding(0, 0, 0, 0);
        } else {
            frame.setPadding(
                    cutout.getSafeInsetLeft(),
                    cutout.getSafeInsetTop(),
                    cutout.getSafeInsetRight(),
                    cutout.getSafeInsetBottom());
        }
        return insets;
    }

    /** Hides the bars of the phone. Swiping from an edge shows them for a moment. */
    @SuppressWarnings("deprecation") // older phones only know the old way
    private void useWholeScreen() {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams layout = getWindow().getAttributes();
            layout.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(layout);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController bars = getWindow().getInsetsController();
            bars.setSystemBarsBehavior(
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow()
                    .getDecorView()
                    .setSystemUiVisibility(
                            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            useWholeScreen(); // older phones bring the bars back when another window was open
        }
    }

    /** Going back is Escape: it pauses, or closes a screen. Where it does neither, the app closes. */
    @Override
    @SuppressWarnings("deprecation") // the new way needs Android 13
    public void onBackPressed() {
        webView.evaluateJavascript(
                PRESS_ESCAPE,
                isUnused -> {
                    if (!"false".equals(isUnused)) {
                        moveTaskToBack(true);
                    }
                });
    }

    /** The page notices that it is hidden, and the game pauses itself. */
    @Override
    protected void onPause() {
        webView.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
    }

    @Override
    protected void onDestroy() {
        webView.destroy();
        super.onDestroy();
    }

    /** Answers everything the page asks for from the app's assets. */
    private class GameClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(
                WebView view, WebResourceRequest request) {
            Uri address = request.getUrl();
            String path = address.getPath();
            if (!HOST.equals(address.getHost()) || path == null) {
                return notFound();
            }
            String extension = path.substring(path.lastIndexOf('.') + 1);
            try {
                return new WebResourceResponse(
                        CONTENT_TYPES.getOrDefault(extension, "application/octet-stream"),
                        "utf-8",
                        getAssets().open(GAME_FOLDER + path));
            } catch (IOException missing) {
                return notFound();
            }
        }

        private WebResourceResponse notFound() {
            return new WebResourceResponse(
                    "text/plain",
                    "utf-8",
                    404,
                    "Not Found",
                    Map.of(),
                    new ByteArrayInputStream(new byte[0]));
        }

        /** The phone may stop the page to free memory while the app is in the background. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate();
            return true;
        }
    }
}
