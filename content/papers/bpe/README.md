# Subwords and BPE

The explainer uses Sennrich, Haddow and Birch's arXiv v5. The typesetter illustration and its three-join reader use a counted toy corpus. The length extension computes results from that same corpus. The chart reproduces the WDict and BPE-J90k measurements in Table 2.

The paper's Algorithm 1 counts all adjacent occurrences and replaces left to right without overlap. The toy makes tie-breaking deterministic by preserving encounter order. It has no translation model or byte fallback.

Back is disabled at the first stage. Next and Play are disabled at the last stage. When a focused action reaches a boundary, focus moves to Next at the first stage or Restart at the last stage.

Word and metric choices switch their foreground and background together. The selected button keeps its highlight on hover so the label stays readable in dark mode.
