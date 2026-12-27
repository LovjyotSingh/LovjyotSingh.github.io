# Lovjyot Singh — Software Engineer

[Portfolio](https://lovjyotsingh.github.io/) · [Resume](./Lovjyot_Singh_Resume.pdf)

An interactive introduction to [Surge](https://github.com/LovjyotSingh/Surge), [Hooklens](https://github.com/LovjyotSingh/Hooklens), [SyncFlow](https://github.com/LovjyotSingh/SyncFlow), [Gridline](https://github.com/LovjyotSingh/Gridline), [OfferForge AI](https://github.com/LovjyotSingh/OfferForge-AI) and [Payloom](https://github.com/LovjyotSingh/Payloom).

## Interactive portfolio

Click the retro computer, then use the arrows to switch projects. Press Enter to open the selected demo and Escape to close it. Drag the model or use Shift and the arrow keys to change the angle. The gallery and list give direct access to the same demos.

- [Surge walkthrough and load test](https://lovjyotsingh.github.io/#surge-demo)
- [Hooklens webhook inspector](https://lovjyotsingh.github.io/#hooklens-demo)
- [SyncFlow offline editing](https://lovjyotsingh.github.io/#syncflow-demo)
- [Gridline spreadsheet](https://lovjyotsingh.github.io/#gridline-demo)
- [OfferForge sample grading](https://lovjyotsingh.github.io/#offerforge-demo)
- [Payloom wallet top-up](https://lovjyotsingh.github.io/#payloom-demo)

## Development

Serve the root folder over HTTP. GitHub Pages publishes the main branch without a build step.

- index.html, site.css and site.js handle the site, theme, navigation and demo windows.
- studio.js projects a live canvas onto 31 Blender views. assets/studio/projection.json stores the projected screen corners. The center image loads first. Other views load on interaction.
- buyers.js illustrates the Surge load test inside the demo. Each dot represents one of 10,000 simulated buyers competing for 500 seats.
- demos.js and demos.css support the inline examples. Hooklens permits framing on the published site, so a local preview provides a direct link.
- The Geist fonts in assets/ include their SIL Open Font Licenses.

## License

© 2026 Lovjyot Singh. All rights reserved.

This is my own work, published so that recruiters and reviewers can read it. It is not open source. You may not copy, reuse, modify or redistribute this code or its design, in whole or in part, without my written permission. To ask, contact me through [lovjyotsingh.github.io](https://lovjyotsingh.github.io).

Copies made without permission will be reported to GitHub with a DMCA takedown notice. GitHub removes infringing copies and can suspend accounts that infringe repeatedly.

GitHub's Terms of Service let anyone view and fork this public repository on GitHub. Any other use needs my permission. Full terms: [LICENSE](LICENSE).
