package com.example;

import com.google.inject.Inject;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.Graphics2D;
import net.runelite.client.ui.overlay.OverlayPanel;
import net.runelite.client.ui.overlay.OverlayPosition;
import net.runelite.client.ui.overlay.OverlayPriority;
import net.runelite.client.ui.overlay.components.LineComponent;
import net.runelite.client.ui.overlay.components.TitleComponent;

public class DemonicBingoOverlay extends OverlayPanel {
    private static final Color TITLE = new Color(0xD83040);
    private static final Color RED   = new Color(0xE14747);
    private static final Color GREEN = new Color(0x45C97B);

    private volatile BingoState state;

    @Inject public DemonicBingoOverlay() {
        setPosition(OverlayPosition.TOP_RIGHT);
        setPriority(OverlayPriority.LOW);
    }

    public void update(BingoState s, String profile) {
        this.state = s;
    }

    @Override public Dimension render(Graphics2D g) {
        BingoState s = state;
        if (s == null) return null;

        panelComponent.getChildren().clear();
        panelComponent.getChildren().add(TitleComponent.builder()
            .text("Demonic Bingo").color(TITLE).build());

        for (String team : new String[] { "RED", "GREEN" }) {
            int total = scoreFor(s, team);
            String dE = fmtDistance(distance(s, team, "EASY"));
            String dM = fmtDistance(distance(s, team, "MEDIUM"));
            Color c = team.equals("RED") ? RED : GREEN;
            panelComponent.getChildren().add(LineComponent.builder()
                .left(team + " " + total + "pts")
                .leftColor(c)
                .right("E:" + dE + " M:" + dM)
                .rightColor(Color.WHITE)
                .build());
        }
        return super.render(g);
    }

    private static int scoreFor(BingoState s, String team) {
        if (s.scores == null) return 0;
        for (BingoState.Score sc : s.scores) {
            if (team.equals(sc.team)) return sc.total;
        }
        return 0;
    }

    /** -1 means "no board", otherwise min(cells remaining over all rows/cols). */
    private static int distance(BingoState s, String team, String tier) {
        if (s.boards == null) return -1;
        BingoState.Board b = null;
        for (BingoState.Board x : s.boards) {
            if (team.equals(x.team) && tier.equals(x.tier)) { b = x; break; }
        }
        if (b == null || b.cells == null) return -1;
        int sz = b.size;
        if (sz <= 0) return -1;
        int best = Integer.MAX_VALUE;
        for (int r = 0; r < sz; r++) {
            int miss = 0;
            for (int c = 0; c < sz; c++) {
                if (!"COMPLETED".equals(b.cells.get(r * sz + c).state)) miss++;
            }
            if (miss < best) best = miss;
        }
        for (int c = 0; c < sz; c++) {
            int miss = 0;
            for (int r = 0; r < sz; r++) {
                if (!"COMPLETED".equals(b.cells.get(r * sz + c).state)) miss++;
            }
            if (miss < best) best = miss;
        }
        return best;
    }

    private static String fmtDistance(int d) {
        if (d < 0) return "-";
        if (d == 0) return "0!";
        return Integer.toString(d);
    }
}
