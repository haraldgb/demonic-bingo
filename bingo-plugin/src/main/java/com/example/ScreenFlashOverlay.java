package com.example;

import com.google.inject.Inject;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.Graphics2D;
import java.awt.Rectangle;
import net.runelite.api.ChatMessageType;
import net.runelite.api.Client;
import net.runelite.client.callback.ClientThread;
import net.runelite.client.ui.overlay.Overlay;
import net.runelite.client.ui.overlay.OverlayLayer;
import net.runelite.client.ui.overlay.OverlayPosition;

public class ScreenFlashOverlay extends Overlay {
    private static final long PULSE_MS = 600L;
    private static final long FLASH_MS = PULSE_MS * 2;
    private static final Color RED_FLASH   = new Color(220, 50, 50);
    private static final Color GREEN_FLASH = new Color(60, 200, 120);

    private final ClientThread clientThread;

    private volatile long flashStart = 0L;
    private volatile Color flashColor = Color.WHITE;
    private volatile Long lastCompleterKey = null;
    private volatile Client clientRef;

    @Inject public ScreenFlashOverlay(ClientThread clientThread) {
        this.clientThread = clientThread;
        setPosition(OverlayPosition.DYNAMIC);
        setLayer(OverlayLayer.ALWAYS_ON_TOP);
    }

    public void onStateUpdate(BingoState prev, BingoState next, String myProfile, Client client) {
        this.clientRef = client;
        if (next == null || next.firstCompleter == null) return;
        BingoState.FirstCompleter fc = next.firstCompleter;

        long key = ((long) fc.taskId << 8) ^ (fc.team == null ? 0 : fc.team.hashCode());
        if (lastCompleterKey != null && lastCompleterKey == key) return;
        lastCompleterKey = key;

        flashColor = "RED".equals(fc.team) ? RED_FLASH : GREEN_FLASH;
        flashStart = System.currentTimeMillis();

        if (client == null) return;

        String myTeam = null;
        if (next.profiles != null && myProfile != null) {
            for (BingoState.Profile p : next.profiles) {
                if (myProfile.equals(p.id)) { myTeam = p.team; break; }
            }
        }

        boolean imTheCompleter = myProfile != null && myProfile.equals(fc.profileId);
        boolean imTheTeammate  = myTeam != null && myTeam.equals(fc.team) && !imTheCompleter;

        String completerName = fc.profileId;
        if (next.profiles != null) {
            for (BingoState.Profile p : next.profiles) {
                if (fc.profileId != null && fc.profileId.equals(p.id)) { completerName = p.displayName; break; }
            }
        }
        final String nameForMsg = completerName;

        if (imTheCompleter) {
            final String msg = "[Demonic Bingo] You completed \"" + fc.taskName + "\" for team " + fc.team;
            clientThread.invoke(() -> client.addChatMessage(ChatMessageType.GAMEMESSAGE, "", msg, null));
        } else if (imTheTeammate) {
            final String msg = "[Demonic Bingo] " + nameForMsg + " completed \"" + fc.taskName + "\" for your team";
            clientThread.invoke(() -> client.addChatMessage(ChatMessageType.GAMEMESSAGE, "", msg, null));
        } else {
            final String msg = "[Demonic Bingo] " + nameForMsg + " completed \"" + fc.taskName + "\" for team " + fc.team;
            clientThread.invoke(() -> client.addChatMessage(ChatMessageType.GAMEMESSAGE, "", msg, null));
        }
    }

    @Override public Dimension render(Graphics2D g) {
        long start = flashStart;
        if (start == 0) return null;
        long elapsed = System.currentTimeMillis() - start;
        if (elapsed > FLASH_MS) return null;

        Client c = clientRef;
        Rectangle vp = (c != null && c.getCanvas() != null) ? c.getCanvas().getBounds() : new Rectangle(0, 0, 765, 503);

        // Two back-to-back triangular pulses: alpha 0.35 → 0 within each PULSE_MS.
        long within = elapsed % PULSE_MS;
        float alpha = Math.max(0f, 1f - (float) within / PULSE_MS) * 0.35f;

        g.setColor(new Color(
            flashColor.getRed()   / 255f,
            flashColor.getGreen() / 255f,
            flashColor.getBlue()  / 255f,
            alpha));
        g.fillRect(0, 0, vp.width, vp.height);
        return new Dimension(vp.width, vp.height);
    }
}
