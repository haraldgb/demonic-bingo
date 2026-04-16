package com.example;

import com.google.gson.Gson;
import com.google.inject.Inject;
import lombok.extern.slf4j.Slf4j;
import okhttp3.*;
import java.io.IOException;

@Slf4j public class BingoApiClient {
    private static final MediaType JSON = MediaType.get("application/json");
    private final OkHttpClient http;
    private final Gson gson = new Gson();
    private final DemonicBingoConfig config;

    @Inject public BingoApiClient(OkHttpClient http, DemonicBingoConfig config) {
        this.http = http;
        this.config = config;
    }

    public BingoState getState() throws IOException {
        Request req = new Request.Builder()
            .url(config.serverUrl() + "/api/state").get().build();
        try (Response r = http.newCall(req).execute()) {
            if (!r.isSuccessful()) throw new IOException("GET /api/state: HTTP " + r.code());
            return gson.fromJson(r.body().string(), BingoState.class);
        }
    }

    public void reportCompleted(int taskId) {
        String body = gson.toJson(new ProgressBody(config.profileId(), taskId, true, "PLUGIN"));
        Request req = new Request.Builder()
            .url(config.serverUrl() + "/api/progress")
            .post(RequestBody.create(JSON, body))
            .build();
        try (Response r = http.newCall(req).execute()) {
            if (!r.isSuccessful()) log.warn("reportCompleted({}) → HTTP {}", taskId, r.code());
        } catch (IOException e) {
            log.warn("reportCompleted({}) failed", taskId, e);
        }
    }

    private static final class ProgressBody {
        final String profileId; final int taskId; final boolean completed; final String source;
        ProgressBody(String p, int t, boolean c, String s) {
            this.profileId = p; this.taskId = t; this.completed = c; this.source = s;
        }
    }
}
