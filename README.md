# Scattered Notes Harness for ADHD Mind

By Weng (Weng Fei Fung)

For ADHD minds that jot notes everywhere in real time-and wishes to turn the mess into clear tasks and reference.

![Last Commit](https://img.shields.io/github/last-commit/Siphon880gh/adhd-scattered-notes-harness/main)
[![GitHub](https://img.shields.io/badge/GitHub--blue?style=social&logo=GitHub)](https://github.com/Siphon880gh)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-blue?style=flat&logo=linkedin&labelColor=blue)](https://www.linkedin.com/in/weng-fung/)
[![Youtube](https://img.shields.io/badge/Youtube-red?style=flat&logo=youtube&labelColor=red)](https://www.youtube.com/@WayneTeachesCode/)

A Cursor / Claude Code harness for turning a folder of ad-hoc notes into grouped tasks and reference knowledge—without losing detail.

The PHP app is an **artifact container**. The skill does the heavy organizing in Cursor or Claude Code and writes phase files in `artifacts/` inside the inputs folder, next to `attachments/`. You open `index.php` to review them, make light Phase 2 adjustments in the browser (move / tag / reorder / Suggest / green-check — saved into `artifacts/phase2.json` or `artifacts/phase2-suggestions.md`), then return to the chat for merges, fidelity fixes, or to lock Phase 3. Phase 2 already puts area tags on each card and in the Filter bar. Phase 3 locks review controls and is mainly **filter + Copy** into your permanent notes app.

The newer version is packed with more ways to organize your scattered ideas: colored note regions, a map of the whole file, Split and Merge when a boundary is wrong, and a Projects menu so folders such as `inputs/sort-scattered` and `inputs/sample` stay separate.

## Why this exists for ADHD

If you have ADHD, notes rarely land in one place. A thought shows up in the shower, on a walk, or in the middle of the day. You write it down because it will not still be there later. You jot something in a `.txt` file, sketch an idea in a `.md` note, save a half-formed thought in another file—and weeks later you have a folder of fragments with no clear through-line.

A lot of those thoughts never arrive with a short title. In Evernote or UpNote they sit as unnamed notes, or as “New Note,” or as a title that is only `…`. That is a normal capture. In UpNote, name the note with whatever is fastest. `…` is enough. Leave out a keyboard mash such as `asdfg`, because later you cannot tell those apart. The body is the thought. The real title can wait, and so can the sorting.

This harness is for that on-the-fly jotting: document the note now, organize it in a later pass. The AI reads each note and gives it a heading and a category, so a note with no title is still identifiable. You then check that work. Confirm the categories that are right, and place any note the AI could not categorize. When that pass is done, open the app and read them there. They are sorted into **tasks** and **reference** (longer writeups can sit aside as articles). Tasks are what you act on, and they are the set that belongs on a project-management Kanban. Reference is what you keep so you can look it up.

It does not matter if notes on the same subject are split across different files, if each line is a different idea, or if a whole document is broken up with empty lines. Dividers are fine: dashes (`--`, `---`, `------`), `<hr>`, a line of asterisks, or two blank lines in a row. One blank line is paragraph space. The app draws each divider as a candidate note, and the skill decides whether it starts a new idea or is only a section of the same article. You can paste an entire article next to other thoughts and mark it off with a divider; internal rules in that article stay part of it when they are sections, not new ideas. If a region is still wrong, redraw it in Phase 1 (Split, or Merge up / Merge down). Delete removes an idea from every phase; the original file stays, and Restore in Phase 1 brings it back. That correction is saved and the skill follows it.

Shorthands and symbols are welcome too. When something is unclear, AI asks you to clarify. Say whether that meaning is for this project only or for all future projects. All-future meanings go in `shorthands.md`. A this-project meaning stays in that project's `artifacts/shorthands.md`.

See also: [README-Tips-How your scattered notes should be.md](README-Tips-How%20your%20scattered%20notes%20should%20be.md)

## Roles

| Piece | Role |
|-------|------|
| `.agents/skills/scattered-notes` | Agent skill: pick folder, write artifacts, update config |
| `app.config.json` | Points the app at one `inputs/` folder and the active phase |
| `index.php` | Phase 1 reviewer + Phase 2/3 interactive organizer (saves into `artifacts/phase2.json`) |

Each folder under `inputs/` is a separate project. Use **Projects** in the app header to switch (for example `inputs/sort-scattered` and `inputs/sample`). That writes `app.config.json` and restores the phase that project was last on. Snapshots stay available from either project. The skill can also point the file at a folder.

## Setup

1. Create a batch folder: `inputs/whatname/`
2. Drop scattered notes as `.md` and/or `.txt`. One thought per file, many thoughts in one file, or one thought split across files—all fine. A divider (`---`, `<hr>`, `***`, or two blank lines) marks a possible new idea; the skill decides whether it is a new idea or a section of the same article. A single blank line is the candidate only when the file has no divider.
3. A photo can live in that same folder. Link it with markdown `![caption](photo.png)` or Obsidian `![[photo.png]]`. To have images downloaded for you, skip the files and paste a public note URL instead (next section).
4. In Cursor or Claude Code, run the skill at `.agents/skills/scattered-notes` and pick that folder (the skill will set `app.config.json`) — **or** prompt to use the scattered note organizing skill.
5. Serve the app and open it to review artifacts:

```bash
php -S localhost:8765
```

Then open `http://localhost:8765`.

Photos in a note show at a size that fits the page and keep their shape. Click a photo to open a larger view, then **Enlarge** if you want it bigger.

## Public Evernote or UpNote link

Instead of copying files in, make the note public in the app and paste the https URL in the skill chat.

- **Evernote.** Open the note, choose Share, set **Anyone with the link can view**, and copy the link (`https://share.evernote.com/note/...`, or an older `evernote.com/shard/...` public link).
- **UpNote.** Open the note, choose Share, then **Copy Link** on desktop or **Share Link** on a phone. An `upnote://` link only opens the app. Use the https link.

The skill saves the note under `inputs/{name}/`, downloads each image into `attachments/`, and links it with `![caption](attachments/01-name.jpg)`. You do not place the image files yourself.

## UpNote HTML export

UpNote can also export many notes at once. The folder is named like `UpNote_2026-11-10_18-17-09`. It contains one `.html` file per note, a `Files` folder of images, and `styles.css`. Give that folder’s path to the skill (a `.zip` of the same folder is fine).

The skill writes one markdown note per HTML file under `inputs/{name}/` and copies the images into `attachments/`. `styles.css` is not a note.

## Input layout

```
shorthands.md          # meanings for all future projects (skill-maintained)
app.config.json
inputs/
  whatname/
    note-one.md
    random-thought.txt
    photo.png                    # optional; linked as ![caption](photo.png) or ![[photo.png]]
    attachments/                 # images from a public Evernote or UpNote note, or from an UpNote HTML export
    artifacts/                   # phase files, so a note can use the same filename
      phase1.json              # uncertain marks + YouTube descriptors
      phase1-suggestions.md    # optional: shorthand, enrichment, whole-idea, and per-line Suggest notes. Say "process the suggestions" in chat to rewrite them during Phase 1
      phase1-regions.md        # optional: your Split / Merge corrections to note boundaries
      phase1-links.md          # related notes, plus merges confirmed in the preview
      shorthands.md            # optional: meanings for this project only
      phase2.json              # organized notes + blame map + tags (Phase 2/3)
      phase2-suggestions.md    # optional: your Suggest notes. Say "process the suggestions" in chat to rewrite them during Phase 2
      undo-journal.json        # Undo More history
```

`app.config.json`:

```json
{
  "inputFolder": "whatname",
  "phase": 1,
  "projects": {
    "whatname": { "phase": 1 },
    "sample": { "phase": 3 }
  }
}
```

`phase` may be `1`, `2`, or `3`. It is the phase of `inputFolder`. `projects` remembers the phase of every other folder so switching projects does not reset them. When you change `app.config.json`, keep `projects` and set `projects[inputFolder].phase` to the phase you are writing.

## Three phases

### Phase 1 — review marks, links, and boundaries

The skill reads root `shorthands.md` (all future projects) and this project's `artifacts/shorthands.md` when that file exists, then marks unclear symbols and shorthand. YouTube links get a green “added” descriptor (title / what the video is about) inferred from the video’s title, description, and comments—no watching required.

Review marks in `index.php`. Explain shorthand in the agent chat, or write a Suggest note and say **process the suggestions**. In that note, say whether the meaning is for this project only or for all future projects. The skill rewrites what you suggested and stays in Phase 1. A meaning for all future projects goes into root `shorthands.md`. A meaning for this project only goes into that project's `artifacts/shorthands.md`. A wording change shows as a green **new** line above the original. Reload the app to see updates. A note that only says how to group an idea waits for Phase 2.

The same screen numbers each distinct note and shows the whole file on a map at the right. A divider (`---`, `<hr>`, `***`, or two blank lines) starts a candidate note; the skill decides whether that is a new idea or a section of the same article. A file with no divider is split on single blank lines. Neighboring notes never share a color.

If the AI’s boundary is wrong:

- **Split** — then choose the line where the second idea starts
- **Merge up** or **Merge down** — those notes are one idea
- **Delete** — that idea leaves every phase. Undo on the page brings it back. After a reload, **Restore** under Deleted puts it back in Phase 1. Phase 2 and Phase 3 have **Delete** on each card, and in Notebook. Deleting a snapshot card removes it from that snapshot only.

Colors are reassigned automatically. The edit is saved to `artifacts/phase1-regions.md`. The skill reads that file before it groups notes and does not throw the correction away. Putting the boundary back removes the saved edit.

### Phase 2 — sort notes and review tags

When Phase 1 is done, the skill groups notes into **Scattered**, **Reference**, and **Articles** (stored in `artifacts/phase2.json` as `tasks`, `reference`, and `articleCandidates`). Every card is written for you to read later: a short heading (added when the note had none) and a sentence or short paragraph that says what the idea is, then your original lines. Every source line is accounted for in a blame map so details do not disappear silently.

Visit the web app and check that things are properly organized. In the app you can:

- **Move** items between Scattered / Reference / Articles (Move dropdown on each card)
- **Green-check** items as you review them (circle next to the title; saved into `artifacts/phase2.json`)
- **Suggest** on any card (and on each section header: Scattered / Reference / Articles) — tell the AI how to change a note or a whole section (rewrite, merge, move, tagging, heading style, ordering). Saved to `artifacts/phase2-suggestions.md`. Then say **process the suggestions** in chat. The skill rewrites what you suggested and stays in Phase 2
- **Tags** are already on each card and in the **Filter** bar. Add, remove, or rename one on the right if it is wrong.
- **Collapse / expand** each panel from its header
- **Rearrange** items inside a panel: click the ↔ icon, drag cards, then release (or click ↔ again) to finish — order is saved
- Open original notes with per-line accounting via the hamburger (**B** toggles that sidebar open/closed)

Panel moves/tags POST to `index.php?action=save-phase2` (`artifacts/phase2.json`). Suggest notes POST to `index.php?action=save-suggestions` (`artifacts/phase2-suggestions.md`). Say **process the suggestions** in chat and the skill rewrites what you suggested, still in Phase 2. Say Phase 2 looks good when you want Phase 3.

### Phase 3 — filter and copy into your notes

Phase 2 already tags every card by area and writes a `filterLayout` that groups related tags with dividers between major areas. Tags can chunk up/down an idea (supercategory / category / subcategory); an item may have more than one tag. Spaces in tags are fine; prefer short phrases over long ones.

When Phase 2 looks good, the skill applies any pending `artifacts/phase2-suggestions.md` notes, re-reads `artifacts/phase2.json` (including browser edits), keeps the tags you already set, and only fills an item that is still untagged. User-added tags are preserved and merged.

Refresh the app: **Suggest** and green-check are off. Filter by tag and **Copy** cards (or whole panels) into your permanent notes app. **Kanban** is another mode for tasks: mark each one Do now, Do later, or Revisit task, and move it across Todo, WIP, Done, and Done Archived. Filter the board by that status. Tag, move, when, and status tweaks still save; return to chat only if you need tag refinements.

## Skill handoff

Each phase in the app tells you how to return to Cursor or Claude Code to continue. Typical loop:

1. Skill writes artifacts and sets `app.config.json`
2. You review in `index.php`
3. You go back to the chat to explain marks, advance phases, or fix fidelity gaps

## Alternate workflow (slash commands)

Same harness, stepped explicitly in chat:

1. `/scattered-notes Start` — list folders under `inputs/`, pick one (or reset sample / use your own notes)
2. `/scattered-notes Lets start Phase 1` — mark uncertain shorthand/symbols and enrich YouTube links; review in `index.php`, then return to chat to explain marks or confirm
3. `/scattered-notes Lets go to Phase 2` — organize into Scattered / Reference / Articles with per-line blame; review and lightly edit in `index.php`, then return to chat to refine or advance
4. `/scattered-notes Lets go to Phase 3` — apply pending suggestions if any, keep the Phase 2 tags, fill any that are still missing; in `index.php` filter + Copy into your notes app (Suggest / check locked)

Between steps, serve and open the app as usual (`php -S localhost:8765` → `http://localhost:8765`).

## Who this is for

Anyone who captures thoughts in bursts and organizes later—or never quite gets to the organizing part. Messy files, personal shorthand, split subjects, and divider chaos are expected. The harness meets you where your notes already are and turns them into something you can act on or look up.

## How it looks / how to use

### Phase 1 — distinct ideas, and a map of the whole file

Open a batch in the app and each note is its own colored region, numbered with the source line range. Here `inputs/sort-scattered` is 54 notes, drawn from divider lines such as `---`. The skill then decides which of those are a new idea and which are a section of the same article. The counts along the top — Files, Uncertain, YouTube, Links, Blocked — open a list; click a row and the page jumps to that line. The strip on the right is the whole file, one band per note, so a long dump stays visible at once. Click the colored edge to suggest a change for that whole idea, or click a line to suggest a change for that line’s text. Then say **process the suggestions** in chat. The skill rewrites what you suggested during Phase 1. **Suggest** also sits on a shorthand flag and on a green YouTube, link, or image line.

If the boundary is wrong, **Split** a region that is really two ideas, or **Merge up** / **Merge down** when two regions are the same idea. **Delete** removes an idea you do not want; **Restore** brings it back in Phase 1. Colors are reassigned so two notes in a row never share one. **Projects** in the header switches to another folder and restores that project’s phase. Snapshots, saved from Phase 3, stay available from either project.

![Phase 1: numbered colored notes, review counts, and a map of every note in the file](assets/screenshots/new-features-show-distinct-ideas-and-map.png)

### 1. Run the skill and pick a folder

In Cursor or Claude Code, ask to use the scattered-notes skill. The agent lists folders under `inputs/` and waits for you to pick one (here: `sample`).

![Run the skill and pick a folder](assets/screenshots/a1.png)

### 2. Phase 1 artifacts land in the batch folder

The skill writes `artifacts/phase1.json` (uncertain marks, YouTube descriptors) and points you at the PHP app to review—or you can tell it Phase 1 looks good and to continue.

![Phase 1 artifacts in the editor](assets/screenshots/a2.png)

### 3. Review Phase 1 in the app — uncertain marks and YouTube adds

Open `index.php`. Uncertain shorthand is highlighted with a note; YouTube links get a green added descriptor. Explain marks back in chat, or say Phase 1 looks good.

![Phase 1: braindump with marks and YouTube descriptor](assets/screenshots/b.png)

### 4. Flip through files — more shorthand marks

Same Phase 1 view on another note (`half-thoughts.md`): e.g. `pg` flagged for confirmation.

![Phase 1: half-thoughts with pg mark](assets/screenshots/c.png)

### 5. Cross-file marks

Marks can repeat across files (e.g. `WTF` in `random.txt` linked to the same token in `braindump.md`).

![Phase 1: random.txt with WTF mark](assets/screenshots/d.png)

### 6. Advance to Phase 2 in chat

Back in the agent chat, ask to proceed to Phase 2. The skill writes `artifacts/phase2.json` and sets `app.config.json` to phase 2.

![Proceed to Phase 2 in chat](assets/screenshots/e.png)

### 7. Phase 2 — organized panels you can edit

Reload the app. The main view shows **Scattered**, **Reference**, and **Articles** with source line links. Each card already has area tags, and the same tags are the Filter chips at the top. Use the right-side tray to add, remove, or rename a tag, and Move between panels. Collapse panels from the header; use ↔ to rearrange within a panel.

![Phase 2: organized tasks](assets/screenshots/f.png)

### 8. Hamburger — original notes with per-line accounting

Use the hamburger (or **B**) to open or close original notes. Each source line shows what it became (`mapped`, `merged`, `reference`, `dropped_noise`, etc.) so nothing disappears silently.

![Phase 2: line accounting panel](assets/screenshots/g.png)

### 9. Phase 2 — suggest at the group level

On a section header (Scattered / Reference / Articles), click **Suggest** and tell the AI how to change every note in that group—for example, heading style, ordering, or tagging. The note is saved to `artifacts/phase2-suggestions.md`. Say **process the suggestions** in chat. The skill rewrites what you suggested and stays in Phase 2.

![Phase 2: giving group-level Suggest instructions](assets/screenshots/suggest-section-2.png)

### 10. Phase 3 — group instructions applied

After you advance, those section-level instructions are applied across the whole group. Here, “Precede each heading with Task:” rewrote every Scattered heading; Phase 3 then locks Suggest and green-check so you can filter and Copy into your notes app.

![Phase 3: group Suggest instructions applied to all notes in the section](assets/screenshots/suggest-section-1.png)
