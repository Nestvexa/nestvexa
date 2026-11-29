---
'@nestvexa/core': patch
'@nestvexa/views': patch
'@nestvexa/engine-hbs': patch
'@nestvexa/engine-ejs': patch
'@nestvexa/engine-pug': patch
'@nestvexa/engine-nunjucks': patch
---

`engines.node` is now `^22.13.0 || ^24.0.0`, the tested range every other
package already declares, instead of the open-ended `>=22`.
