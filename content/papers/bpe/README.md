# Subwords and BPE

The explainer uses Sennrich, Haddow and Birch's arXiv v5. The typesetter illustration and its three-join reader use a counted toy corpus. The length extension computes results from that same corpus. The chart reproduces the WDict and BPE-J90k measurements in Table 2.

The paper's Algorithm 1 counts all adjacent occurrences and replaces left to right without overlap. The toy makes tie-breaking deterministic by preserving encounter order. It has no translation model or byte fallback.

Back is disabled at the first stage. Next and Play are disabled at the last stage. When a focused action reaches a boundary, focus moves to Next at the first stage or Restart at the last stage.

Word and metric choices switch their foreground and background together. The selected button keeps its highlight on hover so the label stays readable in dark mode.

The advanced tally shows the same tile-join animation as the reader. The two parts of a joined label move together inside the original tile. With reduced motion, the joined tile appears immediately.

| Calculation                                               | Where to try it                                                                                                                   |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Weighted occurrence tally and non-overlapping replacement | Choose c + a or a + t in the advanced tally. Join c + a and look again, then test a + a on “aaa”.                                 |
| Weighted corpus length and latest savings                 | Move the merge budget from zero to three. Count tiles in each aligned row, multiply by copies and add, keeping “catnap” separate. |
| Difference between measured scores                        | Switch the Table 2 groups. In full, compare the F1 subtraction in percentage points or the separate whole-test BLEU calculation.  |

## Watch figure

The main figure compares the next join and runner-up on the same scale. Changing copies of cap reruns the counts. Each applied rule joins the corpus pairs and is tried in order on the separate word caps. In full the race strips show the word contributions and the corpus tile reduction.
