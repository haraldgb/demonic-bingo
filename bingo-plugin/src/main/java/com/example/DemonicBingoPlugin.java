package com.example;

import com.google.inject.Provides;
import javax.inject.Inject;
import java.io.IOException;
import java.util.concurrent.Future;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import lombok.extern.slf4j.Slf4j;
import net.runelite.api.Client;
import net.runelite.api.GameState;
import net.runelite.api.events.GameTick;
import net.runelite.client.callback.ClientThread;
import net.runelite.client.config.ConfigManager;
import net.runelite.client.events.ConfigChanged;
import net.runelite.client.eventbus.Subscribe;
import net.runelite.client.plugins.Plugin;
import net.runelite.client.plugins.PluginDescriptor;
import net.runelite.client.ui.overlay.OverlayManager;

@Slf4j
@PluginDescriptor(name = "Demonic Bingo")
public class DemonicBingoPlugin extends Plugin {
    @Inject private Client client;
    @Inject private ClientThread clientThread;
    @Inject private DemonicBingoConfig config;
    @Inject private ConfigManager configManager;
    @Inject private OverlayManager overlayManager;
    @Inject private DemonicBingoOverlay overlay;
    @Inject private ScreenFlashOverlay flashOverlay;
    @Inject private BingoApiClient api;
    @Inject private ScheduledExecutorService executor;

    private final TaskVarbits varbits = new TaskVarbits();
    private volatile BingoState latestState;
    private Future<?> pollHandle;
    private Future<?> heartbeatHandle;

    @Override protected void startUp() {
        overlayManager.add(overlay);
        overlayManager.add(flashOverlay);
        pollHandle = executor.scheduleAtFixedRate(this::poll, 0, 1500, TimeUnit.MILLISECONDS);
        heartbeatHandle = executor.scheduleAtFixedRate(this::heartbeat, 5, 30, TimeUnit.SECONDS);
        log.info("Demonic Bingo started (profile={}, url={})", config.profileId().name(), config.serverUrl());
    }

    @Override protected void shutDown() {
        if (pollHandle != null) pollHandle.cancel(true);
        if (heartbeatHandle != null) heartbeatHandle.cancel(true);
        overlayManager.remove(overlay);
        overlayManager.remove(flashOverlay);
        latestState = null;
    }

    private void poll() {
        try {
            BingoState next = api.getState();
            BingoState prev = latestState;
            latestState = next;
            varbits.rebuild(next);
            overlay.update(next, config.profileId().name());
            flashOverlay.onStateUpdate(prev, next, config.profileId().name(), client);
        } catch (IOException e) {
            log.debug("poll failed", e);
        } catch (Exception e) {
            log.warn("poll unexpected", e);
        }
    }

    private void heartbeat() {
        clientThread.invoke(() -> {
            try {
                if (client.getGameState() != GameState.LOGGED_IN) return;
                int total = client.getTotalLevel();
                Integer combat = null;
                String rsn = null;
                if (client.getLocalPlayer() != null) {
                    combat = client.getLocalPlayer().getCombatLevel();
                    rsn = client.getLocalPlayer().getName();
                }
                final Integer totalF = total > 1 ? total - 1 : null;
                final Integer combatF = combat;
                final String rsnF = rsn;
                executor.execute(() -> api.reportHeartbeat(totalF, combatF, rsnF));
            } catch (Exception e) {
                log.debug("heartbeat capture failed", e);
            }
        });
    }

    @Subscribe
    public void onGameTick(GameTick tick) {
        final BingoState s = latestState;
        if (s == null) return;

        int[] ids = varbits.trackedTaskIds.get();
        if (ids.length == 0) return;

        // Cache varp reads per slot to avoid redundant client.getVarpValue calls.
        Integer[] cachedSlotValues = new Integer[TaskVarbits.TASK_VARPS.length];

        for (int taskId : ids) {
            int slot = TaskVarbits.varpSlot(taskId);
            if (slot < 0 || slot >= TaskVarbits.TASK_VARPS.length) continue;
            if (cachedSlotValues[slot] == null) {
                cachedSlotValues[slot] = client.getVarpValue(TaskVarbits.TASK_VARPS[slot]);
            }
            int bit = TaskVarbits.bitIndex(taskId);
            int currentBit = (cachedSlotValues[slot] >>> bit) & 1;
            Integer previous = varbits.lastBitForTask.put(taskId, currentBit);
            if (currentBit == 1 && (previous == null || previous == 0)) {
                final int taskIdFinal = taskId;
                executor.execute(() -> api.reportCompleted(taskIdFinal));
            }
        }
    }

    @Subscribe
    public void onConfigChanged(ConfigChanged e) {
        if (!"demonicBingo".equals(e.getGroup())) return;
        if (!"registerProfile".equals(e.getKey())) return;
        if (!"true".equals(e.getNewValue())) return;
        // consume the click: reset the toggle and run the action
        configManager.setConfiguration("demonicBingo", "registerProfile", false);
        executor.execute(this::registerProfile);
    }

    private void registerProfile() {
        clientThread.invoke(() -> {
            try {
                if (client.getGameState() != GameState.LOGGED_IN) {
                    log.info("registerProfile: not logged in, skipping");
                    return;
                }
                int total = client.getTotalLevel();
                Integer combat = client.getLocalPlayer() != null ? client.getLocalPlayer().getCombatLevel() : null;
                String rsn       = client.getLocalPlayer() != null ? client.getLocalPlayer().getName()        : null;
                final Integer totalF  = total > 1 ? total - 1 : null;
                final Integer combatF = combat;
                final String  rsnF    = rsn;

                // Snapshot currently-set varbits for tracked tasks.
                BingoState s = latestState;
                java.util.List<Integer> completedNow = new java.util.ArrayList<>();
                if (s != null && s.tasks != null) {
                    Integer[] cachedSlotValues = new Integer[TaskVarbits.TASK_VARPS.length];
                    for (BingoState.Task t : s.tasks) {
                        int slot = TaskVarbits.varpSlot(t.id);
                        if (slot < 0 || slot >= TaskVarbits.TASK_VARPS.length) continue;
                        if (cachedSlotValues[slot] == null) {
                            cachedSlotValues[slot] = client.getVarpValue(TaskVarbits.TASK_VARPS[slot]);
                        }
                        int bit = TaskVarbits.bitIndex(t.id);
                        if (((cachedSlotValues[slot] >>> bit) & 1) == 1) {
                            completedNow.add(t.id);
                        }
                    }
                }

                executor.execute(() -> {
                    api.reportHeartbeat(totalF, combatF, rsnF);
                    for (int taskId : completedNow) api.reportCompleted(taskId);
                    log.info("registerProfile: pushed heartbeat + {} completed tasks", completedNow.size());
                });
            } catch (Exception ex) {
                log.warn("registerProfile failed", ex);
            }
        });
    }

    @Provides DemonicBingoConfig provideConfig(ConfigManager cm) {
        return cm.getConfig(DemonicBingoConfig.class);
    }
}
