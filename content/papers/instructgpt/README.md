# InstructGPT explainer

Primary source is [Ouyang et al., arXiv v1, 4 March 2022](https://arxiv.org/pdf/2203.02155v1), checked 16 December 2026.

| Figure                              | Reproducible operation                                                                                                                                                                | Source                       |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Follow one instruction              | Swap ranked answer cards, then verify each pair appears once with the better-ranked answer first.                                                                                     | Figure 2 and Section 3.5     |
| Turn a ranking into a training cost | Subtract scores, grow odds, add odds units, divide, reverse growth and reverse sign. Steps 7–10 count pairs and average their costs.                                                  | Equation 1                   |
| Who did the comparison use?         | Switch benchmarks on the same percent ruler. In full measures the distance between the reported estimates in percentage points.                                                       | Sections 1 and 4.1, Figure 1 |
| Balance reward and drift            | Divide chances, reverse growth, weight the logs, add, find the penalty, then weight and add rewards and subtract the penalty. The last four steps unpack and add the old-text branch. | Equation 2                   |

The cat answers, scores and two-token-choice objective are invented. A reader’s ranking stays in the figure. Scores and objective values are calculated in `numbers.ts`. Published results are stored separately there. The direct baseline comparisons are reported in the text, while Figure 1 uses a common supervised baseline.

Addition draws adjacent strips for positive totals and places signed contributions on opposite sides of zero. Equal writer and reference chances leave the drift track empty at zero. The reverse-growth step labels both answer ratios, and either writer objective is available at every depth. The results bracket marks 71–85% on the preference ruler.

The reverse-growth table retains five significant digits in small chances so that the displayed inputs reproduce the worked logarithms.

## Watch figure

Swap reply slips to see their ranking wins move between replies. The scorer reads a fresh reply in a separate stage. The final strip demonstrates an illustrative change in the writer’s chance with its old chance held as a reference mark. In full the fictitious scorer supplies a gap for the same comparison calculation used in the loss figure.

The walkthrough controls keep their hit areas fixed on hover so resizing with the pointer over the toolbar still allows the next click.
