const fs = require('fs');
const path = require('path');

const manifestPath = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let xml = fs.readFileSync(manifestPath, 'utf8');
  const perms = [
    '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
    '<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />'
  ];
  for (const p of perms) {
    if (!xml.includes(p)) {
      xml = xml.replace('</manifest>', `    ${p}\n</manifest>`);
    }
  }
  if (!xml.includes('android.speech.RecognitionService')) {
    const queriesBlock = `    <queries>
        <intent>
            <action android:name="android.speech.RecognitionService" />
        </intent>
        <intent>
            <action android:name="android.intent.action.TTS_SERVICE" />
        </intent>
    </queries>\n`;
    xml = xml.replace('</manifest>', `${queriesBlock}</manifest>`);
  }
  fs.writeFileSync(manifestPath, xml, 'utf8');
  console.log('Updated AndroidManifest.xml with audio permissions and speech queries.');
}

// Replace default launcher icons with our custom ABC icon
const iconSrc = path.join(__dirname, '..', 'www', 'icon-512.png');
const resDir = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res');
if (fs.existsSync(iconSrc) && fs.existsSync(resDir)) {
  const anydpi = path.join(resDir, 'mipmap-anydpi-v26');
  if (fs.existsSync(anydpi)) {
    fs.rmSync(anydpi, { recursive: true, force: true });
  }
  const mipmaps = ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'];
  for (const m of mipmaps) {
    const dir = path.join(resDir, m);
    if (fs.existsSync(dir)) {
      fs.copyFileSync(iconSrc, path.join(dir, 'ic_launcher.png'));
      fs.copyFileSync(iconSrc, path.join(dir, 'ic_launcher_round.png'));
      fs.copyFileSync(iconSrc, path.join(dir, 'ic_launcher_foreground.png'));
    }
  }
  console.log('Applied custom ABC app icons to Android mipmap folders.');
}

// Patch MainActivity.java with native bilingual TextToSpeech + SpeechRecognizer bridge
const mainActPath = path.join(
  __dirname, '..', 'android', 'app', 'src', 'main', 'java',
  'com', 'aienglishtutor', 'workbook', 'MainActivity.java'
);
if (fs.existsSync(mainActPath)) {
  const mainActCode = `package com.aienglishtutor.workbook;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Queue;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity implements TextToSpeech.OnInitListener {
    private static final int REQ_RECORD_AUDIO = 1001;
    private static final int REQ_STT_DIALOG = 1002;

    private TextToSpeech tts;
    private boolean ttsReady = false;
    private float currentRate = 0.9f;
    private final Queue<TtsItem> ttsQueue = new ArrayDeque<>();
    private SpeechRecognizer speechRecognizer;

    private static class TtsItem {
        final String lang;
        final String text;
        TtsItem(String lang, String text) {
            this.lang = lang;
            this.text = text;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        tts = new TextToSpeech(this, this);

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");
        }

        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(
                this,
                new String[]{ Manifest.permission.RECORD_AUDIO },
                REQ_RECORD_AUDIO
            );
        }
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS && tts != null) {
            ttsReady = true;
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override
                public void onStart(String utteranceId) {}

                @Override
                public void onDone(String utteranceId) {
                    runOnUiThread(MainActivity.this::playNextTts);
                }

                @Override
                public void onError(String utteranceId) {
                    runOnUiThread(MainActivity.this::playNextTts);
                }
            });
            runOnUiThread(this::playNextTts);
        }
    }

    private void playNextTts() {
        if (!ttsReady || tts == null) return;
        TtsItem item = ttsQueue.poll();
        if (item == null) return;
        try {
            if ("ko-KR".equalsIgnoreCase(item.lang)) {
                tts.setLanguage(Locale.KOREAN);
                tts.setSpeechRate(Math.min(1.1f, currentRate + 0.08f));
            } else {
                tts.setLanguage(Locale.US);
                tts.setSpeechRate(currentRate);
            }
            tts.speak(item.text, TextToSpeech.QUEUE_FLUSH, null, "utt_" + System.nanoTime());
        } catch (Exception e) {
            playNextTts();
        }
    }

    private void sendJs(String fnName, String arg) {
        runOnUiThread(() -> {
            if (getBridge() == null || getBridge().getWebView() == null) return;
            String quoted = JSONObject.quote(arg == null ? "" : arg);
            String js = "if (window." + fnName + ") window." + fnName + "(" + quoted + ");";
            getBridge().getWebView().evaluateJavascript(js, null);
        });
    }

    private void startRecognizerDialog(String langTag) {
        try {
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, langTag);
            intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "영어나 한국어로 말해 보세요!");
            startActivityForResult(intent, REQ_STT_DIALOG);
        } catch (Exception e) {
            sendJs("__onNativeSttError", "unavailable");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_STT_DIALOG) {
            if (resultCode == Activity.RESULT_OK && data != null) {
                ArrayList<String> results = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (results != null && !results.isEmpty()) {
                    sendJs("__onNativeSttResult", results.get(0));
                    return;
                }
            }
            sendJs("__onNativeSttState", "false");
        }
    }

    private class AndroidBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public void speakSegments(String jsonArrayStr, float rate) {
            runOnUiThread(() -> {
                try {
                    currentRate = Math.max(0.5f, Math.min(1.5f, rate));
                    ttsQueue.clear();
                    if (tts != null) tts.stop();
                    JSONArray arr = new JSONArray(jsonArrayStr);
                    for (int i = 0; i < arr.length(); i++) {
                        JSONObject obj = arr.getJSONObject(i);
                        String lang = obj.optString("lang", "en-US");
                        String text = obj.optString("text", "").trim();
                        if (!text.isEmpty()) {
                            ttsQueue.offer(new TtsItem(lang, text));
                        }
                    }
                    playNextTts();
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void stopSpeak() {
            runOnUiThread(() -> {
                ttsQueue.clear();
                if (tts != null) tts.stop();
            });
        }

        @JavascriptInterface
        public void startListening(String langTag) {
            runOnUiThread(() -> {
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                        != PackageManager.PERMISSION_GRANTED) {
                    ActivityCompat.requestPermissions(
                        MainActivity.this,
                        new String[]{ Manifest.permission.RECORD_AUDIO },
                        REQ_RECORD_AUDIO
                    );
                    sendJs("__onNativeSttError", "permission");
                    return;
                }

                String safeLang = (langTag == null || langTag.isEmpty()) ? "en-US" : langTag;
                if (!SpeechRecognizer.isRecognitionAvailable(MainActivity.this)) {
                    startRecognizerDialog(safeLang);
                    return;
                }

                try {
                    if (speechRecognizer != null) {
                        speechRecognizer.destroy();
                    }
                    speechRecognizer = SpeechRecognizer.createSpeechRecognizer(MainActivity.this);
                    speechRecognizer.setRecognitionListener(new RecognitionListener() {
                        @Override public void onReadyForSpeech(Bundle params) { sendJs("__onNativeSttState", "true"); }
                        @Override public void onBeginningOfSpeech() {}
                        @Override public void onRmsChanged(float rmsdB) {}
                        @Override public void onBufferReceived(byte[] buffer) {}
                        @Override public void onEndOfSpeech() { sendJs("__onNativeSttState", "false"); }

                        @Override
                        public void onError(int error) {
                            sendJs("__onNativeSttState", "false");
                            if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                                sendJs("__onNativeSttError", "permission");
                            } else if (error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT) {
                                sendJs("__onNativeSttError", "network");
                            } else if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                                sendJs("__onNativeSttError", "no_match");
                            } else {
                                startRecognizerDialog(safeLang);
                            }
                        }

                        @Override
                        public void onResults(Bundle results) {
                            ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                            if (matches != null && !matches.isEmpty()) {
                                sendJs("__onNativeSttResult", matches.get(0));
                            } else {
                                sendJs("__onNativeSttError", "no_match");
                            }
                        }

                        @Override public void onPartialResults(Bundle partialResults) {}
                        @Override public void onEvent(int eventType, Bundle params) {}
                    });

                    Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, safeLang);
                    intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
                    speechRecognizer.startListening(intent);
                } catch (Exception e) {
                    startRecognizerDialog(safeLang);
                }
            });
        }

        @JavascriptInterface
        public void stopListening() {
            runOnUiThread(() -> {
                try {
                    if (speechRecognizer != null) speechRecognizer.stopListening();
                } catch (Exception ignored) {}
                sendJs("__onNativeSttState", "false");
            });
        }
    }

    @Override
    public void onDestroy() {
        if (speechRecognizer != null) {
            speechRecognizer.destroy();
            speechRecognizer = null;
        }
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
        }
        super.onDestroy();
    }
}
`;
  fs.writeFileSync(mainActPath, mainActCode, 'utf8');
  console.log('Updated MainActivity.java with native bilingual TTS + STT bridge.');
} else {
  console.log('WARNING: MainActivity.java not found at', mainActPath);
}
