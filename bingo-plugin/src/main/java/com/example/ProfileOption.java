package com.example;

public enum ProfileOption {
    P1("P1 — Player 1"),
    P2("P2 — Player 2"),
    P3("P3 — Player 3"),
    P4("P4 — Player 4");

    private final String label;
    ProfileOption(String label) { this.label = label; }
    @Override public String toString() { return label; }
}
