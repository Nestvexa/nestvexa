---
'@nestvexa/client': patch
---

After a failed `nv:submit`, focus moves to the first invalid field even when
the response re-created the submitted form (a form without an `id` whose
position shifted, for example below a new error summary). The client follows
the one owned form with the same `nv:submit` binding and never guesses between
several.
