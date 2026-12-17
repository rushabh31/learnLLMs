# Product

<!-- impeccable:product-schema 1 -->

Source: the owner's handoff document (15 Dec 2026) and the request that started this repository. Nothing here was invented; open points are marked.

## Platform

web

## Stack

Vite and TypeScript, no UI framework. Content lives in YAML files, one directory per lesson. The owner asked for TypeScript, YAML-driven content and a production-grade setup; the specific tools were delegated.

## Users

Complete beginners who want to understand how large language models work. They arrive curious, often on a phone (including a folding phone, folded and unfolded), and have no maths or programming background. They read a lesson in about five minutes and learn by touching things.

## Product Purpose

"decodeLLMs" is a course of 16 short lessons that takes anyone from zero to a working picture of a modern AI assistant: next-word guessing, tokens, vectors, attention, the transformer block, sampling, learning, pretraining, scale, fine-tuning, chat training, preference training, reasoning, images, and the full recipe behind today's models. Success is a learner who finishes and can explain, in their own words, what happens when an assistant answers.

Beside the course there are research papers, explained: one paper per page, in the same voice, with figures to touch and every claim pointing to the place in the paper where it is made.

## Positioning

One sentence, "The cat sat on the \_\_\_", is carried from the first lesson to the last, and a real transformer with 3,643 numbers runs and trains in the learner's browser. Visuals read real values from that model wherever possible, and anything that is a simplified drawing is labelled as an illustration.

## Operating Context

Read alone, in short sittings, on whatever device is at hand. Progress is kept on the device only. The site is static and has no accounts and no server.

## Capabilities and Constraints

- 30 lessons in 9 parts on two tracks (Foundations, 16 lessons; Scientist, 14), 126 interactive visuals, three depths to read at (Idea, Closer, In full), one check question per lesson, a final quiz.
- The model: 1 block, 2 attention heads, vector size 16, hidden layer 32, 8-token context, 43-token vocabulary, 3,643 numbers, trained on 344 sentences. It can be trained live, fine-tuned and given a LoRA plug-in in the browser.
- Lessons 11 to 16, and parts of the Scientist track, lean on illustrations because those stages need a far larger model.
- Content must be easy to add, update and delete through YAML files, with one directory per lesson.
- No accounts, no tracking, no external scripts beyond fonts.
- Undecided: where the site is hosted.

## Brand Commitments

- Name: decodeLLMs (domain decodellms.*; the tagline is "LLMs from scratch").
- Voice: plain words first; maths is available but folded away ("The maths, gently").
- Visual commitment from the owner: soft pastel colours with a calm, peaceful feel; the result should read as the work of a skilled human designer.
- One colour meaning is fixed across the course: the highlight means "being looked at or chosen".
- Named reference for the teaching style (not the look): The Illustrated Transformer by Jay Alammar.

## Evidence on Hand

- The full text of all 16 lessons and all 46 visuals, carried over from the previous version of the site.
- The trained weights of the model.
- No testimonials, usage numbers or press. Do not invent any.

## Product Principles

1. One running example from start to end. New material builds on the cat sentence.
2. Every idea gets something to touch, and real numbers beat made-up ones.
3. Honest labels: "Real model" and "Illustration" are never confused.
4. Facts about real models are checked against their published sources before they are written.
5. The learner's attention is the scarce resource: nothing on the page competes with the lesson.

## Accessibility & Inclusion

Must work at 390px wide, on an unfolded phone (about 760 by 640) and on a laptop, in light and dark. Text contrast of at least 4.5:1, keyboard access to every control, reduced-motion respected. Atkinson Hyperlegible is used for reading text because it was designed for legibility.
