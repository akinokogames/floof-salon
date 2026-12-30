package com.akinokogames.floofsalon;

import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import java.util.Arrays;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Players stroke the dog right up to the screen edge, which must not count as a Back swipe.
        // Android allows 200dp on each side, so it goes where the tail and body are.
        View game = getBridge().getWebView();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            float dp = getResources().getDisplayMetrics().density;
            game.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> {
                int w = r - l, top = (int) ((b - t) * 0.46f), end = top + (int) (200 * dp), side = (int) (48 * dp);
                v.setSystemGestureExclusionRects(Arrays.asList(new Rect(0, top, side, end), new Rect(w - side, top, w, end)));
            });
        }
    }
}
