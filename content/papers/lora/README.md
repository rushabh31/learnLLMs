# LoRA explainer

Pay-off: freeze the big model and train a small plug-in beside it. The new skill fits in a small file and the original model stays intact.

| Figure         | Depth   | What it shows                                                                                                      |
| -------------- | ------- | ------------------------------------------------------------------------------------------------------------------ |
| `lora-path`    | Idea    | Five-beat storyboard (drawn, invented guesses). Closer adds Off / On / Folded in, In full the sums for each beat.  |
| `lora-ship`    | Idea    | The real course model. A copy gets a plug-in trained on ship stories in the browser; the plug-in can be taken out. |
| `lora-rank`    | Idea    | Counts for a 64 by 64 table and two strips. They tie at rank 32.                                                   |
| `lora-results` | Idea    | GPT-3 numbers from Table 4: numbers trained and score. Closer adds the second test.                                |
| `lora-worked`  | Closer  | The plug-in on two numbers. Set the second number to 2 and the correction vanishes.                                |
| `lora-merge`   | In full | The same output with the plug-in beside the table and folded into it.                                              |

The calculations, the published numbers and the training run are in `model.ts`, shared with `tests/unit/paper-lora.test.ts`. How far a training run gets differs a little between machines, so no prose or test quotes its percentages; the captions read them live.

When checking by hand: train the plug-in and switch it in and out, play all five beats in both themes, and open the storyboard at In full on a phone on its side, where the extra controls move under the caption.
