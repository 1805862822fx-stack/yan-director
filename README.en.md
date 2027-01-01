# YAN Director · 砚

**An offline-first directing workbench for short films.** Turn “the cut feels late” into a shot, a frame and a single change you can review with someone else. The interface, example dialogue and most guides are in Simplified Chinese.

[中文说明](README.md) · [Guided exercise](docs/PRODUCTION.md) · [Command line](docs/CLI.md) · [License boundaries](THIRD_PARTY.md)

![The offline landing page with a four-second A/B exercise](docs/home.png)

## Try it without an account

1. Download the repository ZIP and extract the entire folder. Open `start.html` locally in a modern desktop browser. GitHub's HTML preview shows source code.
2. Play A and B. Both use the same synthesized sound. In which take does the chair keep moving after the impact? Use **到撞击声** to pause at the sound cue, **同帧切到** to compare the same frame, and **揭晓时机** to see the timing.
3. Choose **试做制作核对**. Back up your project before loading **晚了四帧**. Find F005 and change the push-in from **短促推近** to **无**. Save and check the overview. The controls update production notes. They do not edit your source footage.
4. Choose **导出制片包** to download the handoff ZIP. To continue, import the `project.json` inside it. Reattach local media after reopening.

The standalone `index.html` works without the rest of the repository. It includes story templates, blocking diagrams, timing checks, review notes, subtitle drafts and handoff tools. Optional language model integration is configured separately. The offline exercise needs no model and makes no model calls.

## Working with others

Use [the standalone directing skill](skills/yan-director/SKILL.md) or copy a blank task from **创作者任务卡**. Ask a second reviewer what they noticed before sharing the intended reading. Keep the first observation, a competing explanation and one thing to change. Check the result at normal speed.

The [archival example](examples/hands/README.md) contains a silent four-second local Blender 5.0.1 previsualization and a prompt draft dated **13 December 2026**. The draft targets Seedance 2.5. The actual service, run and model version are unverified. No provider output or third-party soundtrack is included.

## Privacy, development and terms

Save an explicit JSON backup before upgrading. Older builds may discard new fields. A handoff ZIP contains dialogue, local asset labels, prompts, subtitles and notes even though it contains no source footage. Keep it private. [Data flow](docs/PRIVACY.md)

From the project root, run `python -B tools/verify_release.py` with Python 3.10+ and Node.js 18+. After editing the workbench source, rebuild with `python -B build.py`. No third-party packages are required for these checks.

Version 0.3.0-rc.2 is a release candidate. The software, original teaching examples, documentation and skill use the [MIT License](LICENSE). The files `examples/hands/motion.mp4` and `examples/hands/target-seedance25.txt` are included for exhibition with permission. **Those two files are excluded from the MIT grant.** No additional reuse license for those exhibits is granted here. See [provenance and terms](THIRD_PARTY.md).
