# Tips — how your scattered notes should be

Following these habits increases the chance AI understands your scattered notes.

## Dump first; organization later

This harness is for chaotic, on-the-fly jotting from a fast ADHD brain: dump first, then let AI sort it into something usable—**actionable** tasks or **referable** knowledge.

A thought shows up in the shower or while you are going through the day. Write it down, because it might be forgotten. A lot of those thoughts do not have a succinct title, so Evernote and UpNote fill up with unnamed notes. That is expected. In UpNote, name the note with whatever is fastest. `…` is fine. Leave out a keyboard mash such as `asdfg`. You can skip a real title. Organizing is a later pass.

Document the notes on the fly. The AI gives each one a heading and a category, so a note with no title is still identifiable. You then double-check those categories, and you categorize any note the AI could not place. When that pass is done, the app is where you view the notes. They are sorted into tasks and reference. Tasks are what you act on, and they are the set that belongs on a project-management Kanban. Reference is what you look up later.

## Boundaries are flexible

It does not matter if:

- Notes on the same subject are split across different files
- Each line is a different idea
- A whole document is broken up with empty lines

Empty lines or dividers are fine: dashes (`--`, `---`, `------`), `<hr>`, a line of asterisks (`***`), or two blank lines in a row. One blank line is paragraph space. The app draws each divider as a candidate note. The skill decides whether it starts a new idea or is only a section of the same article, and saves that in `phase1-regions.md`. If a region is wrong, Split or Merge it in Phase 1; the skill follows that correction.

## Pasting articles next to other thoughts

You can paste an entire article into a note full of other random thoughts. Mark the article off with a divider. If the article already contains dashes, `<hr>`, or asterisks, leave them; the skill keeps those as sections of that article when they are not a new idea.

## Photos

Put the image in the same `inputs/{name}/` folder as the note. Either syntax works:

```markdown
![sketch of the error](error.png)
```

```markdown
![[error.png]]
```

If you would rather not place image files yourself, share a public Evernote or UpNote URL instead. In Evernote, set **Anyone with the link can view** and copy the link. In UpNote, use Share → **Copy Link** (or **Share Link** on a phone). The skill downloads the pictures into `attachments/` inside that inputs folder and links them for you.

To bring in many UpNote notes at once, export them. The folder is named like `UpNote_2026-11-10_18-17-09` (one `.html` file per note, images in `Files`). Give that folder’s path to the skill. It converts each note to markdown and copies the images into `attachments/`.

In the app, a photo stays a comfortable size and keeps its shape. Click it to open a larger view and enlarge it.

## Shorthands and symbols

Shorthands and symbols are welcome. When something is unclear, AI asks you to clarify. Say whether that meaning is for this project only or for all future projects, so it can be stored in the right dictionary.

## What you can ask

You can start a new project and add a short name onto the date folder. Say:

> Let's start a new scattered project. Append the folder name --rn-reconciliation.

The folder is still named from today's date, with that suffix on the end: `scattered-11-16-26--rn-reconciliation`. Swap in whatever suffix names this batch.

You can also hand over photos without writing the note files yourself. Upload them in groups, and say that each group is one note. The pictures you send together stay in a single note file. The next group is the next note.
