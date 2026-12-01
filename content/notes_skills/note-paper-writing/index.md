+++
title = 'Note on Academic Writing'
author = 'Di Yu'
date = 2026-11-29
draft = false
+++

AI can improve writing quality, but a better human draft still leads to a better paper after AI polishing. It is therefore still important to know how to write a paper well. In this note, I share my experience in academic writing and my view of what makes a research paper "well written". I hope it helps you increase the impact of your research.

"Well written" means "easy to follow" and "helpful". To write such a paper, you need to know who your audience is, and then do your best to minimize the effort these readers need to understand the paper while maximizing what they learn from it. A well-written paper builds a logical flow from well-known, general matters to novel, specific ones: it introduces what the community is interested in, and explains clearly and convincingly how your work contributes to it. Many beginners fail at this because they focus exclusively on "what we did". This can bore or frustrate readers. Most readers care more about "so what?" or "why does it matter?", yet they cannot find the answers in the manuscript, at least not with reasonable effort. The following five tips address this problem.

## 1. Write in a logical order

In the results section, present each finding in the order *motivation → methods → results → discussion*. For example:

> To evaluate the robustness of single-mode emission in a DFB laser (motivation), we measure its optical spectrum at various pump currents (methods). As shown in Fig. 1a, the measured spectra consistently exhibit a single peak for pump currents from 50 mA to 400 mA (results). This contrasts with conventional DBR lasers, which can enter the multimode regime at certain pump currents, and demonstrates that single-mode emission in the DFB laser is robust against changes in the pump condition (discussion).

## 2. Follow the conventional structure and manage the level of detail

A typical research paper in my field (integrated laser development) has five sections in the main text: abstract, introduction, design, results, and discussion.

**Abstract.** A well-written abstract is structured as follows:

1. **Problem** (1–2 sentences): move from the general background to the specific problem.
2. **Contribution** (1 sentence): state how we solve the problem, usually beginning with "Here we..." or "In this work, we...". This is the single most important sentence in a paper.
3. **Methods and key results** (2–4 sentences).
4. **Discussion** (0–1 sentence): explain the impact of the work.

The abstract deserves several rounds of revision before you write the rest of the paper, because it serves as the guideline for organizing the whole main text.

**Introduction.** Divide the introduction into two parts: the last paragraph (Part II) and the paragraphs before it (Part I). Part I "decompresses" the problem statement in the abstract, and here you need references to support the way you raise the problem. Part II summarizes the paper, focusing on the contribution, methods, and results; you can describe the methods and results in more detail here than in the abstract. Because this part summarizes what you did and found, rather than the motivation and significance, avoid citing references here.

**Design and results.** How to write the design section varies from case to case, and the results section is covered in the first tip, so I will not go into them here.

**Discussion.** The discussion is the third place where you summarize the paper, after the abstract and the last paragraph of the introduction. However, it should contain only discussion, not methods or results. This means you should avoid quoting specific numbers here and keep the discussion at a relatively high level.

## 3. Put motivation and significance in the same sentence

When you describe what you did or found, state the motivation of the method or the significance of the result in the same sentence. For example, instead of "We measured a laser output power of 60 mW.", you could write "We measured a laser output power of 60 mW, the highest value reported for lasers of this type." Similarly, rather than "We characterize the laser using self-heterodyne detection.", a better sentence is "To quantify the laser coherence, we characterize the frequency noise spectrum of the laser using self-heterodyne detection." Notice the flow from general to specific in this sentence: the frequency noise spectrum is a specific representation of laser coherence, and self-heterodyne detection is a practical way to measure this spectrum.

## 4. Connect sentences naturally

Here, "naturally" means "as readers expect". For example, after reading "Conventional DBR lasers are susceptible to mode hops that undermine their continuous, stable operation.", readers expect the next sentence to state either (1) a solution the authors propose or (2) the practical impact of this issue. If no such sentence follows, readers will be confused about why the authors wrote that sentence at this point. To avoid this confusion and keep the text coherent, write the sentence readers expect. If that sentence does not fit your narrative, then the sentence "Conventional DBR lasers ..." is potentially misleading and should be revised accordingly.

## 5. Choose your words precisely

Be meticulous about wording. For example, "simulation of an optical waveguide" is imprecise; write something like "simulation of the TE₀ mode profile in a waveguide" instead. Likewise, the caption of a measurement-setup diagram should read "(a) Schematic of the measurement setup" rather than just "(a) Measurement setup". After all, you cannot put a setup in a figure; you can only draw a schematic of it. Captions should also state how the results were obtained: "(a) Dispersion relation of the waveguide" should be "(a) Simulated/Measured/Calculated dispersion relation of the waveguide".
