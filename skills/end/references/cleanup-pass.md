# Cleanup pass

At roadmap Close and `/end`, check for temporary artifacts created by the session. Run the same check when the owner explicitly requests cleanup. Remove only confirmed items.

## When to offer, and when not

- Read the latest `Cleanup:` marker in the roadmap header or, without a roadmap, the latest marked project changelog entry. A marker records a decision about a specific set of items.
- Offer cleanup whenever the session created new eligible artifacts, even after a completed or declined pass on the same day. Use tool history, run names and file times to distinguish new items, including regenerated files at old paths. A date alone cannot establish coverage.
- Skip items already reviewed, including retained or declined items, unless the owner asks to revisit them. If roadmap Close and `/end` cover the same run, offer only additions since the first pass. With nothing new, leave the marker unchanged.

Group new disposable items for one itemized approval with sizes. Keep unique evidence and ask about archives separately.

## What to list

Only items created for this work, with evidence (the session's own tool calls, the roadmap's runs folder, file dates inside the workcycle):

- Scratch and test files: throwaway pages, probe scripts, superseded evidence copies, test mocks for a fictional brief.
- Exports and downloads the session made (transcript zips, unpacked exports).
- Side sessions and agent sessions the workcycle started and no longer needs (archive, never delete, unless the owner asks).
- Leftovers on the machine: temp browser profiles, preview servers still listening, background jobs.
- Large evidence that nothing references any more, marked "evidence, keep by default".

Finished work folders are not cleanup: `/end` step 11 offers moving them to `_archive/`.

Never list: the roadmap folder itself, plans, explore docs, findings files, approved mocks, anything committed, anything the owner made, and anything another project or session may still use. Uncertain ownership is a question, never a candidate.

## How

1. Build one table: path or item · what it is · size · why it may be unneeded · keep if. Group it (scratch, exports, sessions, machine leftovers, evidence).
2. Ask once for the whole itemized disposable set (approve listed actions / keep / choose items). Retain unique evidence. Offer archives separately.
3. Delete only what the owner confirmed. Prefer the least destructive route (move to Trash, archive a session, stop a server); permanent deletion only when the owner says so. Fix any doc line that pointed at a deleted path.
4. After a decision, update the marker under roadmap `Status:` or in the current changelog entry. Record the time with zone, scope (run names or a short item list), disposition and retained evidence. For example, `Cleanup: done YYYY-MM-DD HH:MM UTC (preview run 2, 3 scratch files trashed, screenshots kept)`. Use `declined` with the same scope when the owner declines. Preserve earlier decisions in the changelog or marker when needed to prevent repeat offers.
