package com.example;

import lombok.Data;
import java.util.List;

@Data public class BingoState {
    public List<Profile> profiles;
    public List<Score> scores;
    public List<Board> boards;
    public List<PoolTier> pool;
    public List<LogEntry> log;
    public FirstCompleter firstCompleter;
    public List<Task> tasks;

    @Data public static class Profile  { public String id, team, displayName; }
    @Data public static class Score    { public String team; public int easyPoints, mediumPoints, total; }
    @Data public static class Cell     { public int taskId; public String state; }
    @Data public static class Board    { public int roundId, size, rerollsUsed, disablesUsed; public String tier, team; public List<Cell> cells; }
    @Data public static class PoolEntry { public int taskId, index; public String redState, greenState; }
    @Data public static class Divider   { public int red, green; }
    @Data public static class PoolTier  { public String tier; public List<PoolEntry> entries; public Divider divider; }
    @Data public static class LogEntry  { public long id; public String ts, actorKind, actorProfileId, source, type, message; }
    @Data public static class FirstCompleter { public String team, profileId, taskName; public int taskId; }
    @Data public static class Task     { public int id; public String name, tier, area; }
}
