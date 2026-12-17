# Adam explainer

The source is [Kingma and Ba, arXiv v9](https://arxiv.org/pdf/1412.6980v9). The page is built around one sentence: Adam takes full steps when the recent slopes agree and small steps when they flip.

| Figure                     | Source                            | What to check                                                                                                                                                                                                               |
| -------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Step through four cases    | Algorithm 1, Section 2.1          | `averages()` runs the real update with the paper's shares 0.9 and 0.999 on four invented slopes. Agreeing slopes give a full step, flipping slopes about a twentieth, slopes three times as large the same full step.       |
| Train both                 | The course model                  | `race()` trains two copies with the engine. At 0.02 Adam ends far lower (pinned in the unit test). At 0.2 Adam's run is unstable and its numbers differ between machines, so `verdict()` words the result from the numbers. |
| Add slopes (maths, gently) | Section 3                         | A running average that keeps 0.9 and starts at zero has filled `1 - 0.9^n` after `n` equal slopes: 10% after one, 41% after five.                                                                                           |
| The stepper (maths, full)  | Algorithm 1, hand-picked settings | Verify +2 moves the bead from 5 to about 4.9, −2 to about 5.1 and zero leaves it still.                                                                                                                                     |
