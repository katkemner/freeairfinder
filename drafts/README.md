# Drafts

Finished blog posts waiting for their publish date (CLAUDE.md rule 4: 1-2 posts a month).
Files here are NOT built. To publish one:
1. Move it to `src/pages/blog/<slug>.astro`.
2. Add its entry (in the comment at the top of the draft) to the top of `POSTS` in `src/lib/posts.ts`, with the publish date.
3. `npm run build`, commit, push, then `npm run indexnow -- /blog/<slug>/ /blog/`.
