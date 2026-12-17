# InstructGPT explainer

Primary source is [Ouyang et al., arXiv v1, 4 March 2022](https://arxiv.org/pdf/2203.02155v1), checked 17 December 2026.

| Figure       | Where              | What the reader does                                                                                            | Source                   |
| ------------ | ------------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `ig-route`   | The idea           | Steps through five beats: a rambling reply, a shown answer, a ranking, a scorer's marks, a reply that fits.     | Figure 2, invented scene |
| `ig-pair`    | See it work        | Moves the gap between the scorer's marks for two ranked answers and sees how much the scorer is charged.        | Equation 1               |
| `ig-results` | What they found    | Reads two preference rates as split bars.                                                                       | Section 4.1              |
| `ig-drift`   | The maths, gently  | Moves a leash from loose to tight (invented values). In full, the same figure is the stepper for the objective. | Section 3.5, Equation 2  |
| `ig-loss`    | The maths, in full | Takes the pair cost apart in ten steps.                                                                         | Equation 1               |

The cat replies, the scorer's marks and the leash values are invented. Costs, chances and objective values are calculated in `model.ts`, which also holds the two published results. The direct comparisons are reported in the text of Section 4.1, while the paper's Figure 1 uses a common supervised baseline.
