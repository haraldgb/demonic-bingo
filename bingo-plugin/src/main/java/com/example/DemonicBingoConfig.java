package com.example;

import net.runelite.client.config.Config;
import net.runelite.client.config.ConfigGroup;
import net.runelite.client.config.ConfigItem;

@ConfigGroup("demonicBingo")
public interface DemonicBingoConfig extends Config {
    @ConfigItem(
        keyName = "profileId", name = "Profile",
        description = "Which player profile this client reports for",
        position = 1
    )
    default ProfileOption profileId() { return ProfileOption.P1; }

    @ConfigItem(
        keyName = "serverUrl", name = "Server URL",
        description = "Base URL of the bingo server",
        position = 2
    )
    default String serverUrl() { return "http://localhost:8787"; }

    @ConfigItem(
        keyName = "registerProfile", name = "Register as profile",
        description = "Push current RSN, levels, and all completed tasks to the server for this profile. Overwrites.",
        position = 3
    )
    default boolean registerProfile() { return false; }
}
