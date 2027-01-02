package com.sixdeep.game;

import android.app.Activity;
import android.content.*;
import android.content.res.AssetManager;
import android.hardware.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.view.inputmethod.InputMethodManager;
import android.webkit.*;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.*;

/** A thin shell: shows the game in a WebView, feeds it the controller, and keeps it up to date from the public repository. */
public class MainActivity extends Activity implements SensorEventListener {
  static final String HOST = "sixdeep.game.local", TAG = "SixDeep";
  WebView web; SharedPreferences prefs; File webDir; String base; volatile String ready = "";
  // controller state, written on the UI thread and read by the game's thread
  final Object lock = new Object(); int down, tapped; float lt, rt, lx, ly, rx, ry; boolean pad; int padId = -1; float gx, gy; long gt; SensorManager sm; boolean gyroOn;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); prefs = getSharedPreferences("shell", 0); getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); fastest(); webDir = new File(getFilesDir(), "web"); pickVersion();
    web = new WebView(this); web.setBackgroundColor(0xff0a0d0f); WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); s.setUseWideViewPort(true); s.setCacheMode(WebSettings.LOAD_NO_CACHE);
    web.addJavascriptInterface(new Bridge(), "Droid"); web.setWebViewClient(new Client()); web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setVerticalScrollBarEnabled(false); web.setHorizontalScrollBarEnabled(false); web.setFocusableInTouchMode(true); setContentView(web); immerse(); web.requestFocus();
    web.loadUrl("https://" + HOST + "/index.html"); new Thread(new Runnable() { public void run() { try { update(); } catch (Exception e) { android.util.Log.i(TAG, "no update: " + e); } } }).start();
  }
  void fastest() { try { Display d = getWindowManager().getDefaultDisplay(); Display.Mode c = d.getMode(), best = c; for (Display.Mode m : d.getSupportedModes()) if (m.getPhysicalWidth() == c.getPhysicalWidth() && m.getPhysicalHeight() == c.getPhysicalHeight() && m.getRefreshRate() > best.getRefreshRate()) best = m; WindowManager.LayoutParams p = getWindow().getAttributes(); p.preferredDisplayModeId = best.getModeId(); getWindow().setAttributes(p); } catch (Exception e) { } }
  void immerse() { getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY); }
  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immerse(); else synchronized (lock) { down = 0; lt = rt = lx = ly = rx = ry = 0; } }
  @Override protected void onPause() { super.onPause(); js("window.app&&app.away&&app.away()"); web.onPause(); if (sm != null) sm.unregisterListener(this); }
  @Override protected void onResume() { super.onResume(); web.onResume(); immerse(); js("window.app&&app.backAgain&&app.backAgain()"); if (gyroOn) gyro(true); }
  @Override protected void onDestroy() { super.onDestroy(); if (web != null) web.destroy(); }
  @Override public void onBackPressed() { js("window.app&&app.input.kp.add('Escape')"); }
  void js(final String c) { runOnUiThread(new Runnable() { public void run() { if (web != null) web.evaluateJavascript(c, null); } }); }

  // ---------- controller ----------
  static int bit(int k) { switch (k) { case KeyEvent.KEYCODE_BUTTON_A: return 0; case KeyEvent.KEYCODE_BUTTON_B: return 1; case KeyEvent.KEYCODE_BUTTON_X: return 2; case KeyEvent.KEYCODE_BUTTON_Y: return 3; case KeyEvent.KEYCODE_BUTTON_L1: return 4; case KeyEvent.KEYCODE_BUTTON_R1: return 5; case KeyEvent.KEYCODE_BUTTON_L2: return 6; case KeyEvent.KEYCODE_BUTTON_R2: return 7; case KeyEvent.KEYCODE_BUTTON_SELECT: return 8; case KeyEvent.KEYCODE_BUTTON_START: return 9; case KeyEvent.KEYCODE_BUTTON_THUMBL: return 10; case KeyEvent.KEYCODE_BUTTON_THUMBR: return 11; case KeyEvent.KEYCODE_DPAD_UP: return 12; case KeyEvent.KEYCODE_DPAD_DOWN: return 13; case KeyEvent.KEYCODE_DPAD_LEFT: return 14; case KeyEvent.KEYCODE_DPAD_RIGHT: return 15; case KeyEvent.KEYCODE_BUTTON_MODE: return 16; } return -1; }
  static boolean isPad(InputDevice d, int src) { if ((src & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD || (src & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK) return true; return d != null && (d.getSources() & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD; }
  // each controller on its own too, for two players on one screen
  static class Pad { int down, tapped, hats; float lt, rt, lx, ly, rx, ry; void key(int b, boolean on) { if (on) { if ((down & 1 << b) == 0) tapped |= 1 << b; down |= 1 << b; } else down &= ~(1 << b); } void hat(int b, boolean on) { boolean was = (hats & 1 << b) != 0; if (on == was) return; if (on) hats |= 1 << b; else hats &= ~(1 << b); key(b, on); } }
  final java.util.LinkedHashMap<Integer, Pad> each = new java.util.LinkedHashMap<Integer, Pad>(); Pad of(int id) { Pad p = each.get(id); if (p == null) each.put(id, p = new Pad()); return p; }
  @Override public boolean dispatchKeyEvent(KeyEvent e) {
    int b = bit(e.getKeyCode()); InputDevice d = e.getDevice(); boolean p = isPad(d, e.getSource()); if (b >= 0 && (p || b < 12 || b == 16)) { synchronized (lock) { pad = true; padId = e.getDeviceId(); if (p && e.getAction() != KeyEvent.ACTION_MULTIPLE) of(padId).key(b, e.getAction() == KeyEvent.ACTION_DOWN); if (e.getAction() == KeyEvent.ACTION_DOWN) { if ((down & 1 << b) == 0) tapped |= 1 << b; down |= 1 << b; } else if (e.getAction() == KeyEvent.ACTION_UP) down &= ~(1 << b); } return true; }
    if (e.getKeyCode() == KeyEvent.KEYCODE_BACK && p) return true; // the B button, sent a second time by some handhelds
    return super.dispatchKeyEvent(e);
  }
  static float ax(MotionEvent e, int a) { float v = e.getAxisValue(a); InputDevice d = e.getDevice(); InputDevice.MotionRange r = d == null ? null : d.getMotionRange(a, e.getSource()); return r != null && Math.abs(v) <= r.getFlat() * .5f ? 0 : v; }
  @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
    if ((e.getSource() & InputDevice.SOURCE_JOYSTICK) != InputDevice.SOURCE_JOYSTICK || e.getAction() != MotionEvent.ACTION_MOVE) return super.dispatchGenericMotionEvent(e);
    synchronized (lock) { pad = true; padId = e.getDeviceId(); lx = ax(e, MotionEvent.AXIS_X); ly = ax(e, MotionEvent.AXIS_Y); rx = ax(e, MotionEvent.AXIS_Z); ry = ax(e, MotionEvent.AXIS_RZ); lt = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE)); rt = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS)); hat(14, e.getAxisValue(MotionEvent.AXIS_HAT_X) < -.5f); hat(15, e.getAxisValue(MotionEvent.AXIS_HAT_X) > .5f); hat(12, e.getAxisValue(MotionEvent.AXIS_HAT_Y) < -.5f); hat(13, e.getAxisValue(MotionEvent.AXIS_HAT_Y) > .5f); Pad q = of(padId); q.lx = lx; q.ly = ly; q.rx = rx; q.ry = ry; q.lt = lt; q.rt = rt; q.hat(14, e.getAxisValue(MotionEvent.AXIS_HAT_X) < -.5f); q.hat(15, e.getAxisValue(MotionEvent.AXIS_HAT_X) > .5f); q.hat(12, e.getAxisValue(MotionEvent.AXIS_HAT_Y) < -.5f); q.hat(13, e.getAxisValue(MotionEvent.AXIS_HAT_Y) > .5f); }
    return true;
  }
  int hats; void hat(int b, boolean on) { boolean was = (hats & 1 << b) != 0; if (on == was) return; if (on) { hats |= 1 << b; down |= 1 << b; tapped |= 1 << b; } else { hats &= ~(1 << b); down &= ~(1 << b); } }

  // ---------- gyro ----------
  void gyro(boolean on) { gyroOn = on; if (sm == null) sm = (SensorManager) getSystemService(SENSOR_SERVICE); sm.unregisterListener(this); if (on) { Sensor g = sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE); gt = 0; if (g != null) sm.registerListener(this, g, 5000); } }
  @Override public void onAccuracyChanged(Sensor s, int a) { }
  @Override public void onSensorChanged(SensorEvent e) { if (gt != 0) { float d = Math.min(.05f, (e.timestamp - gt) * 1e-9f), x = e.values[0], y = e.values[1], sx, sy; switch (getWindowManager().getDefaultDisplay().getRotation()) { case Surface.ROTATION_90: sx = -y; sy = x; break; case Surface.ROTATION_180: sx = -x; sy = -y; break; case Surface.ROTATION_270: sx = y; sy = -x; break; default: sx = x; sy = y; } synchronized (lock) { gx += sy * d; gy += sx * d; } } gt = e.timestamp; }

  // ---------- what the game can ask for ----------
  class Bridge {
    @JavascriptInterface public String pad() { synchronized (lock) { int b = down | tapped; tapped = 0; String r = (pad ? 1 : 0) + "," + b + "," + lt + "," + rt + "," + lx + "," + ly + "," + rx + "," + ry + "," + gx + "," + gy; gx = gy = 0; return r; } }
    @JavascriptInterface public String pads() { synchronized (lock) { StringBuilder r = new StringBuilder(); for (java.util.Iterator<java.util.Map.Entry<Integer, Pad>> i = each.entrySet().iterator(); i.hasNext(); ) { java.util.Map.Entry<Integer, Pad> t = i.next(); if (InputDevice.getDevice(t.getKey()) == null) { i.remove(); continue; } Pad p = t.getValue(); r.append(t.getKey()).append(',').append(p.down | p.tapped).append(',').append(p.lt).append(',').append(p.rt).append(',').append(p.lx).append(',').append(p.ly).append(',').append(p.rx).append(',').append(p.ry).append(';'); p.tapped = 0; } return r.toString(); } }
    @JavascriptInterface public void rumble(double s, double w, int ms) { rumbleAt(padId, s, w, ms); }
    @JavascriptInterface public void rumbleAt(int id, double s, double w, int ms) { try { int a = (int) Math.max(1, Math.min(255, Math.max(s, w * .6) * 255)); ms = Math.max(12, Math.min(600, ms)); InputDevice d = InputDevice.getDevice(id); Vibrator v = d == null ? null : d.getVibrator(); if (v == null || !v.hasVibrator()) v = (Vibrator) getSystemService(VIBRATOR_SERVICE); if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(ms, v.hasAmplitudeControl() ? a : VibrationEffect.DEFAULT_AMPLITUDE)); } catch (Exception e) { } }
    @JavascriptInterface public void gyro(final boolean on) { runOnUiThread(new Runnable() { public void run() { MainActivity.this.gyro(on); } }); }
    @JavascriptInterface public String load() { for (String n : new String[] { "save.json", "save.bak" }) try { String t = new String(read(new FileInputStream(new File(getFilesDir(), n))), "UTF-8"); new JSONObject(t); return t; } catch (Exception e) { } return ""; }
    @JavascriptInterface public synchronized void save(String t) { try { File f = new File(getFilesDir(), "save.json"), n = new File(getFilesDir(), "save.tmp"), o = new File(getFilesDir(), "save.bak"); write(n, t.getBytes("UTF-8")); if (f.exists()) f.renameTo(o); n.renameTo(f); } catch (Exception e) { android.util.Log.w(TAG, "save", e); } }
    @JavascriptInterface public void keyboard(final boolean on) { runOnUiThread(new Runnable() { public void run() { web.requestFocus(); InputMethodManager m = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE); if (on) m.showSoftInput(web, 0); else m.hideSoftInputFromWindow(web.getWindowToken(), 0); immerse(); } }); }
    @JavascriptInterface public void ready(String v) { prefs.edit().putInt("tries", 0).apply(); }
    @JavascriptInterface public String update() { return ready; }
    @JavascriptInterface public void releases() { final String r = releasesUrl(); if (r.length() > 0) runOnUiThread(new Runnable() { public void run() { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(r))); } catch (Exception e) { } } }); }
    @JavascriptInterface public void kit(String list) { startKit(list); }
    @JavascriptInterface public String kitState() { return kitGot + "," + kitAll + "," + (kitOn ? "busy" : new File(kitDir(), "done").exists() ? "yes" : "no") + "," + kitErr; }
    @JavascriptInterface public void kitDrop() { kitRun++; kitOn = false; kitErr = ""; wipe(kitDir()); }
    @JavascriptInterface public void restart() { runOnUiThread(new Runnable() { public void run() { ready = ""; pickVersion(); web.clearCache(true); web.loadUrl("https://" + HOST + "/index.html?v=" + System.currentTimeMillis()); } }); }
  }

  // ---------- the optional voice download: only files from our own repository, each with the size and fingerprint the game expects ----------
  volatile long kitGot, kitAll; volatile boolean kitOn; volatile String kitErr = ""; volatile int kitRun;
  File kitDir() { return new File(getFilesDir(), "kit"); }
  synchronized void startKit(final String list) {
    if (kitOn) return; kitOn = true; kitErr = ""; kitGot = 0; final int run = ++kitRun; new Thread(new Runnable() { public void run() {
      try {
        String[] L = list.split("\n"); long all = 0; for (String l : L) { String[] q = l.split(" "); if (q.length != 3 || !q[0].matches("[a-z0-9\\-.]{1,40}") || q[0].contains("..") || !q[1].matches("[0-9]{1,9}") || !q[2].matches("[0-9a-f]{64}")) throw new IOException("bad list"); all += Long.parseLong(q[1]); } if (L.length > 20 || all > 200000000L) throw new IOException("bad list"); kitAll = all; long was = 0; String src = source().replaceFirst("game/$", "voicekit/"); File d = kitDir(); d.mkdirs(); new File(d, "done").delete(); if (d.getUsableSpace() < all + 20000000L) throw new IOException("not enough free space");
        for (String l : L) { String[] q = l.split(" "); File f = new File(d, q[0]); long size = Long.parseLong(q[1]); if (!(f.length() == size && shaOf(f).equals(q[2]))) { File t = new File(d, q[0] + ".part"); pull(src + q[0], t, size, was, run); if (!shaOf(t).equals(q[2])) { t.delete(); throw new IOException("a file arrived damaged"); } f.delete(); if (!t.renameTo(f)) throw new IOException("rename"); } was += size; kitGot = was; }
        if (run == kitRun) write(new File(d, "done"), list.getBytes("UTF-8"));
      } catch (Exception e) { if (run == kitRun) kitErr = String.valueOf(e.getMessage()); } if (run == kitRun) kitOn = false; } }).start();
  }
  void pull(String u, File to, long size, long was, int run) throws IOException {
    HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection(); c.setConnectTimeout(8000); c.setReadTimeout(20000); c.setUseCaches(false); try { if (c.getResponseCode() != 200) throw new IOException("the server said " + c.getResponseCode()); InputStream i = c.getInputStream(); FileOutputStream o = new FileOutputStream(to); try { byte[] b = new byte[65536]; int n; long g = 0; while ((n = i.read(b)) > 0) { if (run != kitRun) throw new IOException("stopped"); g += n; if (g > size) throw new IOException("a file has the wrong size"); o.write(b, 0, n); kitGot = was + g; } o.getFD().sync(); } finally { o.close(); i.close(); } } finally { c.disconnect(); }
  }
  static String shaOf(File f) throws Exception { MessageDigest m = MessageDigest.getInstance("SHA-256"); InputStream i = new FileInputStream(f); try { byte[] b = new byte[65536]; int n; while ((n = i.read(b)) > 0) m.update(b, 0, n); } finally { i.close(); } StringBuilder s = new StringBuilder(); for (byte x : m.digest()) s.append(String.format("%02x", x)); return s.toString(); }

  // ---------- files: the downloaded version if there is a good one, the built in one otherwise ----------
  static byte[] read(InputStream i) throws IOException { try { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; while ((n = i.read(b)) > 0) o.write(b, 0, n); return o.toByteArray(); } finally { i.close(); } }
  static void write(File f, byte[] b) throws IOException { f.getParentFile().mkdirs(); FileOutputStream o = new FileOutputStream(f); try { o.write(b); o.getFD().sync(); } finally { o.close(); } }
  JSONObject bundled() throws Exception { return new JSONObject(new String(read(getAssets().open("www/version.json")), "UTF-8")); }
  static int cmp(String a, String b) { String[] x = a.split("\\."), y = b.split("\\."); for (int i = 0; i < Math.max(x.length, y.length); i++) { int p = i < x.length ? Integer.parseInt(x[i]) : 0, q = i < y.length ? Integer.parseInt(y[i]) : 0; if (p != q) return p < q ? -1 : 1; } return 0; }
  void pickVersion() {
    base = null; try { String v = prefs.getString("version", ""); int t = prefs.getInt("tries", 0); if (v.length() == 0) return; File d = new File(webDir, v); if (cmp(v, bundled().getString("version")) <= 0 || !new File(d, "version.json").exists()) { prefs.edit().remove("version").apply(); wipe(webDir); return; } if (t >= 3) { prefs.edit().remove("version").putInt("tries", 0).putString("bad", v).apply(); return; } prefs.edit().putInt("tries", t + 1).commit(); base = v; } catch (Exception e) { base = null; }
  }
  static void wipe(File f) { File[] l = f.listFiles(); if (l != null) for (File c : l) wipe(c); f.delete(); }
  static boolean safe(String p) { return p.matches("[A-Za-z0-9_\\-./]+") && !p.contains("..") && !p.startsWith("/"); }
  InputStream open(String p) throws IOException { if (p.startsWith("kit/")) return new FileInputStream(new File(kitDir(), p.substring(4))); if (base != null) { File f = new File(new File(webDir, base), p); if (f.exists()) return new FileInputStream(f); } return getAssets().open("www/" + p, AssetManager.ACCESS_STREAMING); }
  static String mime(String p) { String x = p.substring(p.lastIndexOf('.') + 1); switch (x) { case "html": return "text/html"; case "js": return "text/javascript"; case "css": return "text/css"; case "json": return "application/json"; case "jpg": return "image/jpeg"; case "png": return "image/png"; case "webp": return "image/webp"; case "woff2": return "font/woff2"; case "mp3": return "audio/mpeg"; } return "application/octet-stream"; }
  class Client extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
      Uri u = r.getUrl(); Map<String, String> h = new HashMap<String, String>(); h.put("Cache-Control", "no-store"); if (HOST.equals(u.getHost())) { String p = u.getPath() == null ? "" : u.getPath().replaceFirst("^/+", ""); if (p.length() == 0) p = "index.html"; try { if (!safe(p)) throw new IOException(p); String m = mime(p); return new WebResourceResponse(m, m.startsWith("text/") || m.endsWith("json") ? "utf-8" : null, 200, "OK", h, open(p)); } catch (IOException e) { } }
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0])); // the page itself never goes online
    }
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
    @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
  }

  // ---------- updates ----------
  String source() throws Exception { String u = new JSONObject(new String(read(getAssets().open("source.json")), "UTF-8")).optString("web", ""); if (!u.startsWith("https://")) throw new IOException("no source"); return u; }
  String releasesUrl() { try { return new JSONObject(new String(read(getAssets().open("source.json")), "UTF-8")).optString("releases", ""); } catch (Exception e) { return ""; } }
  static byte[] fetch(String u) throws IOException { HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection(); c.setConnectTimeout(8000); c.setReadTimeout(20000); c.setUseCaches(false); try { if (c.getResponseCode() != 200) throw new IOException(c.getResponseCode() + " " + u); return read(c.getInputStream()); } finally { c.disconnect(); } }
  static String sha(byte[] b) throws Exception { StringBuilder s = new StringBuilder(); for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) s.append(String.format("%02x", x)); return s.toString(); }
  // for the bar on the main menu
  void loading(String v, int n, int all) { js("window.app&&app.loading&&app.loading('" + v + "'," + n + "," + all + ")"); }
  void update() throws Exception {
    String src = source(); byte[] raw = fetch(src + "version.json?t=" + System.currentTimeMillis() / 60000); JSONObject n = new JSONObject(new String(raw, "UTF-8")), have = bundled(); String v = n.getString("version"), cur = base != null ? base : have.getString("version"); if (!v.matches("[0-9]+(\\.[0-9]+)*") || cmp(v, cur) <= 0 || v.equals(prefs.getString("bad", ""))) return;
    if (n.optInt("shell", 1) > have.optInt("shell", 1)) { ready = "app:" + v; js("window.app&&app.updated&&app.updated('" + ready + "')"); return; }
    if (v.equals(prefs.getString("version", ""))) return; File d = new File(webDir, v + ".part"); JSONObject f = n.getJSONObject("files"), old = have.getJSONObject("files"); java.util.List<String> need = new java.util.ArrayList<String>();
    for (Iterator<String> i = f.keys(); i.hasNext(); ) { String p = i.next(), h = f.getString(p); if (!safe(p)) throw new IOException("path " + p); File t = new File(d, p); if (!h.equals(old.optString(p)) && !(t.exists() && h.equals(sha(read(new FileInputStream(t)))))) need.add(p); }
    try { int got = 0; loading(v, 0, need.size()); for (String p : need) { byte[] b = fetch(src + p); if (!f.getString(p).equals(sha(b))) throw new IOException("does not match: " + p); write(new File(d, p), b); loading(v, ++got, need.size()); } } catch (Exception e) { js("window.app&&app.loading&&app.loading(null)"); throw e; }
    write(new File(d, "version.json"), raw); File done = new File(webDir, v); wipe(done); if (!d.renameTo(done)) throw new IOException("rename"); prefs.edit().putString("version", v).putInt("tries", 0).commit(); File[] l = webDir.listFiles(); if (l != null) for (File o : l) if (!o.getName().equals(v) && !o.getName().equals(base)) wipe(o); ready = v; js("window.app&&app.updated&&app.updated('" + v + "')");
  }
}
