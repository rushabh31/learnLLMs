# Subwords and BPE

The explainer uses Sennrich, Haddow and Birch's arXiv v5. Its pay-off: break rare words into common pieces and a new word is no longer a blank.

`bpe-case` is the storyboard: five beats on a counted toy corpus, with the joins computed by the real rule in `model.ts`. `bpe-read` replays the same joins on "catnap". `bpe-results` reproduces the WDict and BPE-J90k measurements in Table 2 (BLEU appears in full only). `bpe-budget` and `bpe-tally` belong to the two maths sections and compute from the same corpus.

The paper's Algorithm 1 counts all adjacent occurrences and replaces left to right without overlap. The toy makes tie-breaking deterministic by preserving encounter order. It has no translation model or byte fallback. The end-of-word symbol is `·` in the model, as in Section 3.2, and is always drawn as a grey dot.

| Calculation                                               | Where to try it                                                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Weighted occurrence tally and non-overlapping replacement | Choose c + a or a + t in the advanced tally. Join c + a and look again, then test a + a on “aaa”. |
| Weighted corpus length                                    | Move "Joins made" from zero to three in the gentle section.                                       |
| How a word's frequency changes the joins                  | At Closer, move "Copies of cap" under the storyboard.                                             |
