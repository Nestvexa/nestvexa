---
'@nestvexa/ui': patch
---

The date picker and file upload fields now shrink with their container: the
single grid track may go below its content's minimum and the file input is
capped at the field width, so a wide engine file input (WebKit on Linux) no
longer pushes the label, hint and input past a 320 CSS px viewport.
