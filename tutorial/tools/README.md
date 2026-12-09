# How the tutorial is made

Everything in `tutorial/` except this folder is generated. Do not edit `index.html`, `img/` or `files/` by hand.

```bash
bash tutorial/tools/run.sh          # screenshots, slides, handouts, page
bash tutorial/tools/run.sh noshots  # documents only, from the screenshots already taken
```

| File | What it does |
|---|---|
| `run.sh` | Runs all steps. The work folder (`TUT_WORK`, default `/tmp/shikamol-tutorial`) holds a debug copy of the app, 7DA2, screenshots and the answer keys. |
| `lib.js` | Opens the app in headless Chromium; helpers to find atoms on the screen and to save a screenshot with the positions of the elements to mark. |
| `shots.js` | The walk through the app with 7DA2 (`node shots.js ja|en`): chain colours, a click on C:Arg18, the menu, a measurement, the cysteine search … |
| `slides.js` | The slides (`pptxgenjs`). All the wording is here, in both languages (`T(ja, en)`). With `page` as second argument it records the same content for `page.js`. |
| `crop.py` | Cuts the screenshots for the slides (JPEG) and the page (WebP, `../img/`). |
| `handout.js` | The A4 handout (quick reference, reverse lookup, exercise sheet) and the answer key. The answer key goes to the work folder only: the repository is public. |
| `page.js` | Writes `../index.html` from the recorded slides. |

To change the wording, edit `slides.js` or `handout.js` and run `noshots`. After a change of ShikaMol's screen, run everything
and look at the result: `shots.js` finds elements by id, so a renamed id stops it, and the numbers quoted in the texts
(22 interactions, 3.08 Å, three cysteines) are written in the scripts, not read from the app.
