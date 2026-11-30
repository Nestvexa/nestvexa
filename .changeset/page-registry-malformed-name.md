---
'@nestvexa/vite': patch
---

The page registry rejects every component name it does not know with
`PageNotFoundError`, even a malformed value that cannot be converted to a
string. Loading such a value used to reject with a `TypeError`.
