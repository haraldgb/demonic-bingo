package com.example;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicReference;

public class TaskVarbits {
    /**
     * The 50 varps that pack task-completion bits across all LEAGUE_6 tasks.
     * Source: osrs-reldo/task-json-store task-types.json (LEAGUE_6.taskVarps).
     * Index i in this array is "varp slot i". Task sortId N lives at
     * varpSlot = N / 32, bitIndex = N % 32.
     */
    public static final int[] TASK_VARPS = {
        2616, 2617, 2618, 2619, 2620, 2621, 2622, 2623,
        2624, 2625, 2626, 2627, 2628, 2629, 2630, 2631,
        2808, 2809, 2810, 2811, 2812, 2813, 2814, 2815,
        2816, 2817, 2818, 2819, 2820, 2821, 2822, 2823,
        2824, 2825, 2826, 2827, 2828, 2829, 2830, 2831,
        2832, 2833, 2834, 2835,
        3339, 3340, 3341, 3342,
        4036, 4037
    };

    /** Last-seen bit value (0/1) per task sortId, for diffing on tick. */
    public final Map<Integer, Integer> lastBitForTask = new ConcurrentHashMap<>();

    /** Latest known set of task sortIds tracked by the server. */
    public final AtomicReference<int[]> trackedTaskIds = new AtomicReference<>(new int[0]);

    public void rebuild(BingoState state) {
        if (state == null || state.tasks == null) {
            trackedTaskIds.set(new int[0]);
            return;
        }
        int[] ids = new int[state.tasks.size()];
        for (int i = 0; i < state.tasks.size(); i++) ids[i] = state.tasks.get(i).id;
        trackedTaskIds.set(ids);
    }

    public static int varpSlot(int sortId) { return sortId / 32; }
    public static int bitIndex(int sortId) { return sortId % 32; }
}
