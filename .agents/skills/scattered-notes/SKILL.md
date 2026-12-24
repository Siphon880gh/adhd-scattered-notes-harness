---
name: scattered-notes
description: >-
  Process a folder of scattered ADHD notes under inputs/ into Phase 1 clarity
  marks, Phase 2 organized tasks/reference with per-line fidelity, a heading
  and a plain-language sentence on every card for the human reader, and area
  tags (shown on cards and in the filter bar), and a Phase 3 lock for filter and
  copy, plus a Kanban mode for tasks (Do now, Do later, Revisit task; Todo, WIP,
  Done, Done Archived). Use when the user wants to organize braindump .md/.txt notes
  (including .url.txt link captures), paste a public Evernote or UpNote share
  URL (download its images into attachments/ and link them), or load an UpNote
  HTML export folder (UpNote_YYYY-MM-DD_HH-MM-SS: one .html note per file,
  images in Files/; convert each note to markdown and copy images into
  attachments/), read each
  embedded image for text or for what it shows and keep a summary or the
  important details, run the scattered-notes harness, update shorthands,
  enrich YouTube/web links (or
  collect browser pastes for blocked URLs), redraw Phase 1 note regions
  (split / merge / delete; read artifacts/phase1-regions.md), process suggestions
  (the user says process the suggestions in Phase 1 or Phase 2; rewrite
  what they suggested and stay in that phase), or advance
  phase1/phase2/phase3 artifacts for index.php. If the inputs/ project is
  not clear, ask which folder before doing the work. When the user uploads
  notes or points at a new folder of files, ask whether to follow that folder
  or append the files into an existing project before copying or starting a
  phase. A merge appends notes and keeps the destination artifacts/.
---

# Scattered Notes Harness

This skill runs in **Cursor or Claude Code**. The PHP app (`index.php`) is an artifact container: write artifacts here, tell the user to review in the browser, then continue in chat. Each folder under `inputs/` is its own project. The app’s **Projects** menu switches the live folder and restores that project’s phase by writing `app.config.json`. You may also switch by writing that file.

## Product framing (verbatim)

This is primarily used under Cursor or Claude Code but we open the php file as a container of artifacts. We look at artifacts to know how to prompt subsequently.

## When to use

- User has scattered notes in `inputs/{folder}/` (`.md` / `.txt`)
- User uploads notes, or points at a new folder of files, and you must ask whether that batch is its own project or should be appended into an existing one
- User pastes a public Evernote or UpNote share URL, or asks how to get notes in
- User gives an UpNote HTML export folder (a path like `UpNote_2026-11-10_18-17-09`, or the folder itself) and wants those notes loaded as a project
- User asks to process, organize, clarify, or continue a scattered-notes batch
- User says **“start phase 1”**, **“start phase 2”**, **“start phase 3”**, or **“let’s continue”** (any phase — resume or advance the batch once the project is known; if it is not, ask which `inputs/` folder first, then do what they asked)
- User explains shorthand / symbols after reviewing Phase 1 in the app
- User says **“process the suggestions”** (or **“apply my suggestions”**, or that they added Suggest notes) — rewrite what they suggested and stay in the current phase. In Phase 1 that updates marks, enrichments, and line wording. In Phase 2 that updates the cards they suggested. Tell them they can do this in Phase 1 and again in Phase 2
- User redraws Phase 1 note regions in the app (split one note, or merge two) and later asks about those boundaries
- User confirms Phase 1 is done and wants Phase 2
- User confirms Phase 2 is done and wants Phase 3 (lock review; refresh tags if any are still missing)
- User asks for the task board or Kanban, or to mark a task Do now, Do later, Revisit task, Todo, WIP, Done, or Done Archived
- User says **“Revert to Phase 2”** while in Phase 3 (unlock Suggest / green-check again)

## How the user gives you notes

Say **each** way whenever you tell someone how to start, including **None / use my notes**. A public URL is a note source, the same as a file. An UpNote HTML export folder is a note source too.

### New files or a new folder

Use this when they upload notes, drop a folder of files, or give a path to a folder of notes. A single public URL is not this case. A URL follows section 2.

A folder that is already `inputs/{name}/` keeps that name. Follow that folder when they want it as its own project. Do not rename it to `scattered-{MM-DD-YY}`.

Files that are not already a folder under `inputs/` need a project name before you copy them. Suggest `inputs/scattered-{MM-DD-YY}/` from today’s date (`scattered-11-11-26` for 11 November 2026). If they give a name, use that name instead.

Before you copy files, import an export, or start a phase, ask once whether this batch should stay its own project or be appended into an existing one. List every directory under `inputs/`, with the phase saved in `projects` (or “no phase yet”). Wait. Do not copy, do not write `app.config.json`, and do not start a phase in that same turn.

Skip the question when this message already answers it: they said to follow `inputs/{name}/`, they named the new project, or they said to append into a named project. If no other project exists, do not ask about a merge. Use the folder they pointed at, or create the suggested name, and tell them the name.

When they choose a new project:

1. The folder is the `inputs/{name}/` they pointed at, the name they gave, or `inputs/scattered-{MM-DD-YY}/`. A folder they already created under `inputs/` is the project. Its notes stay where they are.
2. If the name they chose is some other existing project that already has notes, stop and ask again. Do not overwrite that project.
3. If the notes are still outside `inputs/`, copy them in. Images stay with the notes, or go in `attachments/` when that is where they already lived.
4. Select it in `app.config.json` (preserve `projects`). A folder with no saved phase starts at phase 1. Do not write `artifacts/phase1.json` until they say **start phase 1**.

When they append into an existing project:

1. Copy each new `.md` / `.txt` into that folder. Notes already there stay.
2. Always append. A new file whose name matches an existing note is added after a blank line at the end of that note. Do not overwrite the file.
3. Copy images with the notes. If an image name is already taken, keep the existing file and save the new image under a name that is still free. Point the appended note at that new name.
4. Do not copy an incoming `artifacts/` folder onto the destination. Do not edit, replace, or delete the destination `artifacts/` as part of the copy. Leave `artifacts/phase1.json`, `artifacts/phase1-suggestions.md`, `artifacts/phase1-regions.md`, `artifacts/phase1-links.md`, `artifacts/phase2.json`, `artifacts/phase2-suggestions.md`, `artifacts/shorthands.md`, and `artifacts/undo-journal.json` as they are. Suggest notes, region edits, link merges, rewrites, checks, tags, moves, and this project's shorthand glossary stay.
5. Set `inputFolder` to the destination. Keep `projects`. Keep that folder’s saved phase. Do not set the phase back to 1 because new files arrived.
6. Leave the source folder where it is unless they ask you to remove it.
7. Tell them which notes you added. Do not start a phase unless they already asked. When they later say **start phase 1** or **let’s continue**, add the new notes to the existing artifacts. Keep every line, mark, `rewrite`, suggestion, region, link, and card that is already there. Add the new files. Do not rebuild an existing file’s artifact entry from scratch.

### 1. A folder under `inputs/`

They create `inputs/{name}/` and put `.md` / `.txt` notes in it. One thought per file, many thoughts in one file, or dividers — the rest of this skill decides the boundaries.

Photos in that folder: the image file goes in the **same** `inputs/{name}/` folder. They link it with either syntax.

Markdown:

```markdown
![sketch of the nginx error](nginx-error.png)
```

Obsidian:

```markdown
![[nginx-error.png]]
```

The path is relative to that inputs folder. `attachments/nginx-error.png` is the same idea when the file already lives in `inputs/{name}/attachments/`.

When you explain this folder method, add the other two ways. A public Evernote or UpNote URL downloads the images for them. An UpNote HTML export folder (below) is the same idea for many notes at once: this skill converts each note and copies the images. Either way, each linked picture is read for text or for what it shows, and that reading stays with the photo.

Do not flag `![...](...)` or `![[...]]` as uncertain shorthand. Read each embedded image as in **Reading images**. In Phase 2, keep that image line in the card body so the photo stays on the card, and keep the reading with it.

### 2. A public Evernote or UpNote URL

They make the note viewable by link inside the app, copy that URL, and paste it in chat.

**Evernote.** Open the note. Share. Set general access to **Anyone with the link can view**. Copy link. It looks like `https://share.evernote.com/note/...`. Older public links (`https://www.evernote.com/shard/.../sh/...` or `https://www.evernote.com/l/...`) are fine. A link that still asks for their Evernote login is not public — tell them to switch access to anyone with the link.

**UpNote.** Open the note. Share in the top bar. **Copy Link** on desktop, or **Share Link** on the phone. Paste that https web link. `upnote://...` only opens the app. It is not the public page. Tell them to use Share → Copy Link.

If the message is that URL, import it. Do not answer with only the start menu.

1. Fetch the public page. If the note text is not in the HTML because the page is a client app shell, open the URL in the browser and read the rendered note and each image address.
2. Destination folder: if the project is already known, use it. If they named a folder, use that. If nothing is selected and they did not name one, create `inputs/{slug}/` from the note title (short, lowercase, hyphens) and tell them the name. If several folders already exist and they did not say which, ask once — list the folders and offer a new folder `{slug}` — then wait before writing files. You may fetch first so the slug is the real title.
3. Download every image, in reading order, into `inputs/{folder}/attachments/`. Name them `01-short-words.jpg` (safe filename, original extension, two-digit order). Skip a URL you already saved. Prefer jpg, png, gif, or webp when the page offers a choice.
4. Write `inputs/{folder}/{slug}.md`. Keep their wording. Where each image was, put a markdown image link:

```markdown
![caption from the note, or a short filename](attachments/01-short-words.jpg)
```

Obsidian `![[attachments/01-short-words.jpg]]` is also valid. Prefer the markdown form when you write the file so the caption is kept. Do not leave the remote image URL in the note.
5. If a download fails, write `[image could not be downloaded]` in that spot and say so. Do not invent a picture.
6. Then continue with the phase they asked for, or Phase 1 if they only handed you the URL. `attachments/` is not a note. Read each linked image as in **Reading images**. The image file is not its own note.

The app shows each linked photo at a size that fits the page and keeps its shape. Clicking it opens a larger view they can enlarge further. Clicking the dark background closes that view, the same way every other modal closes.

### 3. An UpNote HTML export folder

UpNote can export notes as a folder. The folder name looks like `UpNote_2026-11-10_18-17-09`. Inside it: one `.html` file per note, a `Files/` folder of images, and `styles.css`. That is the export. It is not the public share page, and an `upnote://` link is not this folder.

They export from UpNote, then give you the folder path in chat (or a `.zip` of that folder — unzip it first and use the folder inside). If the message is that path, import it. Do not answer with only the start menu.

1. Destination: **New files or a new folder**. The export path is the source. It is the project only when it is already `inputs/{name}/` and they said to follow that folder. A new project they did not name is `inputs/scattered-{MM-DD-YY}/` from the date in the export folder name (`UpNote_2026-11-10_18-17-09` → `scattered-11-10-26`). Do not copy until they have said to follow that folder, named the new project, or named the project to append into.
2. Read every `.html` file in the export root. Skip `styles.css`. `Files/` is not a note. Do not copy the HTML files or `styles.css` into the project.
3. Each HTML file is one note. Write one `.md` file for it. Do not merge the export into a single file. The export has no notebook-order file. Process the HTML files in filename order so image numbers stay stable if you run the import again.
4. The note title is the first `<h2>` inside `.shine-editor`. The export filename is often cut short with `…`. The `<h2>` has the full title. Put that `<h2>` in the markdown as `# title`, unchanged, including a title that is only `.`, `..`, or `…`. Name the `.md` file from the export filename (`New Note.html` → `New Note.md`, `… 2.html` → `… 2.md`). Those names are already unique. `..` cannot be a filename, which is why UpNote saved some titles as `New Note`, `New Note 2`, and so on. Keep the export filename so those notes stay distinct. A note with no `<h2>` (the title is only the filename, and the body repeats it) does not get an invented heading.
5. Keep their wording. Convert the HTML. Do not summarize, and do not add a source banner line.
   - Each `<div>` is a line or a short paragraph. `<div><br></div>` is one blank line. A `<br>` inside a div is a line break. A trailing `<br>` at the end of a div is the end of that line, not an extra blank line. Do not invent blank lines. Two blank lines stay two blank lines.
   - `<hr>` becomes a line that is only `---`.
   - The first `<h2>` is `# title`. A later `<h2>` is `##`. `<h1>` is `#`. `<h3>` is `###`.
   - Lists stay lists. UpNote sometimes nests a `<ul>` as a sibling inside a `<ul>` instead of inside the `<li>`. Indent that nested list under the item it follows. `<li data-checked="false">` is `- [ ]`. `data-checked="true"` is `- [x]`.
   - `<b>` is `**bold**`. `<strike>` is `~~struck~~`, including when the tag splits a word (`Sarwa</strike>ri` stays `~~Sarwa~~ri`).
   - A link whose text is the URL stays the bare URL. Any other link is `[text](url)`.
   - A table becomes a markdown table. `<pre>` becomes a fenced code block. Inline `<code>` becomes backticks.
   - A collapsible block (`.shine-collapsible-section`) stays in the note. Keep its inner content. If its title is only a placeholder (`.`, `..`, `…`, or the empty UpNote toggle title), do not add that placeholder as a heading.
6. Images are `<img src="Files/...">`. URL-decode the path. The filename may contain a narrow no-break space before `AM` or `PM`. Copy each file into `inputs/{folder}/attachments/`, in the order you meet them, named `01-short-words.ext` (original extension, at least two digits, a safe slug of the original filename). Where the image was, write:

```markdown
![original file name](attachments/01-short-words.png)
```

Reuse the same attachment if a file is referenced twice. Do not leave `Files/` or a remote URL in the note. If a file is missing, write `[image was not in the export]` in that spot and say so.
7. Select the project in `app.config.json` (preserve `projects`). Then continue with the phase they asked for. If they only asked to load the export, leave the notes as the inputs. Do not write `artifacts/phase1.json` until they say **start phase 1**. Tell them how many notes and how many images landed.

`attachments/` is not a note. Read each linked image as in **Reading images** when a phase asks you to. The image file is not its own note.

## File contracts

Per batch folder `inputs/{folder}/`:

Phase files live in `artifacts/`, next to `attachments/`. Read and write them only there. Do not put `phase1.json`, `phase1-suggestions.md`, `phase1-regions.md`, `phase1-links.md`, `phase2.json`, `phase2-suggestions.md`, `shorthands.md`, or `undo-journal.json` beside the notes. A note in the batch folder may use one of those names. That file is a note. `artifacts/` is not a note.

| File | Role |
|------|------|
| `*.md`, `*.txt` | Raw scattered notes (includes `*.url.txt` — URL capture files). Image lines use markdown `![caption](file.png)` or Obsidian `![[file.png]]`, with the file in this same folder. A note may be named `phase1-links.md` or any other phase filename; it is still a note |
| `attachments/` | Images downloaded from a public Evernote or UpNote note, copied from an UpNote HTML export’s `Files/` folder, or placed by the user. Not a note. Linked from a note with the syntax above |
| `artifacts/phase1.json` | Uncertain marks + YouTube + link enrichments (incl. blocked URLs awaiting user paste) + a reading for each embedded image + optional `rewrite` on a line after **process the suggestions** |
| `artifacts/phase1-suggestions.md` | User feedback for Phase 1 — shared shorthand notes, per-enrichment notes, whole-idea notes (colored edge), and per-line notes; **read before rewriting Phase 1 / advancing** |
| `artifacts/phase1-regions.md` | User corrections to note boundaries (split / merge) and deleted ideas. **Read before Phase 2 grouping.** Do not treat it as a note. Do not organize a deleted line. |
| `artifacts/phase1-links.md` | Related notes the skill connected, plus merges the user confirmed from the Phase 1 preview. **Read before rewriting connections and before Phase 2 grouping.** Do not treat it as a note. |
| `artifacts/shorthands.md` | Glossary for **this project only**. May be missing. **Read before marking uncertainty**, with root `shorthands.md`. Do not treat it as a note. Do not apply these tokens to other projects |
| `artifacts/phase2.json` | Organized notes + per-line blame map + item tags + `filterLayout` + task `when` / `status` |
| `artifacts/phase2-suggestions.md` | User feedback for Phase 2 — per-item and/or whole-section panels (Scattered / Reference / Articles); **read when they say process the suggestions, and before writing/revising Phase 2** |
| `artifacts/undo-journal.json` | The app's Undo More history. Not a note. Do not delete it. |

Project root:

| File | Role |
|------|------|
| `app.config.json` | Live project plus a `projects` map of each folder’s phase. Empty `inputFolder` means no project selected. The app’s Projects menu and this skill both write it. Preserve `projects` when you update the file. |

When you write `app.config.json`:

- Set `inputFolder` and `phase` for the project you are opening or advancing.
- Keep the existing `projects` object. Set `projects["{inputFolder}"].phase` to that same phase. Do not drop other folders’ phases.
- The app’s **Projects** menu does this too. On the next start, read the file again — the user may have switched projects in the browser. Snapshots are not a project switch; they are saved Phase 3 views for the project that is selected, and do not change `inputFolder`. The Snapshots menu lists only that project's snapshots.
| `shorthands.md` | Glossary for **all future projects** — **always read before marking uncertainty**, together with this project's `artifacts/shorthands.md` if that file exists |

Skip when reading notes: the whole `artifacts/` folder, `attachments/`, any leftover `shorthands.md` inside a batch folder, and any non-`.md`/`.txt` file. Do not delete `artifacts/undo-journal.json`. A `.md` or `.txt` file beside the notes is a note even when its name matches a phase file. Image files are not notes. An image embed line inside a note is a note line — keep it, do not mark the embed syntax as uncertain, and read the picture as in **Reading images**.

A scattered note may be a line, a group of lines, or a whole file. A divider line is only a candidate boundary. You decide whether it starts a new idea or is a section of the same idea or article. `artifacts/phase1-regions.md` records that decision. The batch is one broad category (coding, linux, etc.).

### `artifacts/phase1.json`

```json
{
  "files": {
    "braindump.md": {
      "lines": [
        {
          "n": 1,
          "text": "...",
          "marks": [{ "type": "uncertain", "token": "wtf", "note": "unknown shorthand" }]
        },
        {
          "n": 2,
          "text": "https://youtu.be/...",
          "marks": [],
          "youtube": { "title": "...", "about": "...", "added": true }
        },
        {
          "n": 3,
          "text": "https://example.com/article",
          "marks": [],
          "link": {
            "url": "https://example.com/article",
            "intent": "bubble vs merge sort complexity",
            "title": "...",
            "about": "...",
            "added": true,
            "blocked": false,
            "userPaste": "",
            "userNote": ""
          }
        }
      ]
    },
    "b.url.txt": {
      "lines": [
        {
          "n": 1,
          "text": "http://localhost:59999/sorting-notes",
          "marks": [],
          "link": {
            "url": "http://localhost:59999/sorting-notes",
            "intent": "",
            "title": "",
            "about": "",
            "added": false,
            "blocked": true,
            "userPaste": "",
            "userNote": ""
          }
        }
      ]
    }
  }
}
```

- Include **every** line of every note file (`n` is 1-based; `text` is the original line). `*.url.txt` files are note files too — include them.
- Optional `rewrite` (string) on a line. Set it only from **Process the suggestions**, when that line’s wording should change. `text` stays the original line from the note file. The app shows `rewrite` on a green line labeled **new**, above the original. Omit `rewrite` when there is nothing new to say. Preserve an existing `rewrite` when you rewrite `artifacts/phase1.json` for another reason, unless a new suggestion replaces it or the user says it is wrong. Do not copy `rewrite` back into the `.md` / `.txt` file.
- Mark unsure tokens especially symbols / shorthand that do not make sense after reading root `shorthands.md` and this project's `artifacts/shorthands.md`. A token in either file is known. When both define it, this project's meaning is the one for this project.
- For every YouTube / `youtu.be` URL: **fetch real metadata** (do not invent titles from the URL alone). Prefer YouTube oEmbed `https://www.youtube.com/oembed?url={URL}&format=json`, or fetch the watch page. Then set `youtube` with:
  - `title` — exact video title from the fetch
  - `about` — 1–2 sentences from title + description (and comments if useful)
  - `added: true`
  Do **not** watch the video. The app renders this like a git-diff green added line.
- **Forbidden** YouTube titles/abouts: placeholders such as “YouTube link”, “metadata placeholder”, “unknown video”, empty `about` when the URL is reachable, or any invented stub. If fetch fails after trying: treat like any other blocked URL — use `link` with `blocked: true` (see below), **or** for YouTube-only fallback: `title` = `YouTube (lookup failed)` and put the failure reason in `about`. Prefer the shared `link` blocked panel so the user can paste from their browser.
- **Non-YouTube links** (any `http://` / `https://` URL in any note, plus the whole contents of `*.url.txt` files): visit the page and enrich with a `link` object on the line that holds the URL (for multi-line `.url.txt` notes, put `link` on the URL line; use surrounding lines as `intent`).
  - `url` — canonical URL string
  - `intent` — what to look up, taken from surrounding text in the same note (lines before/after the URL within the note you judged, or other lines in a `.url.txt` file). Empty string if the note is URL-only.
  - When the page **opens**: set `title` / `about` from the real page. If `intent` is set, focus `about` on that request (e.g. extract the complexity comparison they asked for); otherwise summarize the page in 1–3 sentences. Set `added: true`, `blocked: false`, leave `userPaste` / `userNote` empty (or preserve any prior user paste).
  - When the page **fails to open** (timeout, connection refused, HTTP error, bot wall, empty body — **any** fetch failure): set `blocked: true`, `added: false`, empty `title`/`about` (unless already filled from a prior user paste). Do **not** invent page content. The app shows a **blocked-URL panel** so the user can open the URL in their browser, describe what they need, and paste relevant text. Re-read `artifacts/phase1.json` after they paste — the app writes `userPaste` / `userNote` via `index.php?action=save-url-paste`.
  - After the user pastes: derive `title` / `about` from `userPaste` (+ `userNote` / `intent`), set `added: true`, keep `blocked: true` only if you still lack enough text (otherwise `blocked: false`). Never wipe `userPaste` / `userNote`.
  - **Forbidden** link stubs: invented titles, “could not fetch”, or fake summaries when `blocked` is true and `userPaste` is empty.

### Reading images

When a note embeds a picture, read that picture while you take the notes in. Do this in Phase 1, before you write `artifacts/phase1.json`, including right after an Evernote or UpNote import. If Phase 2 starts and an embed still has no reading, read it then.

An image file is not a note. A picture in the folder that no note embeds is not a note. Do not invent a note for it. Skip an embed on a line listed under `### Deletes` in `artifacts/phase1-regions.md`. Skip an embed inside a fenced code block — that is an example of syntax, not a picture in the note.

An embed is markdown `![caption](path)`, Obsidian `![[path]]` (a `|width` or `|caption` after the path is still that file), or an HTML `<img src="path">`. The path is relative to `inputs/{folder}/`, including `attachments/` and `media/`. Use the path only: ignore a title in quotes after it, and ignore `<...>` around it. The same file linked more than once shares one reading — write that full reading on each line. A caption or a filename is a hint. Open the file anyway.

Open jpg, png, gif, and webp directly. For svg, avif, bmp, or another image type, try once. For an `http(s)` image URL, fetch it and look. A gif is the frame you can see. Do not describe motion you did not see.

Decide from the picture itself:

- **Text.** Screenshots, errors, terminals, whiteboards, handwriting, labels, or a photo of a page: pull out the important writing. Keep the exact errors, commands, numbers, names, and URLs. Leave out chrome that does not change the idea, such as a clock or a repeated window title, unless it matters here.
- **Visual meaning.** A diagram, sketch, layout, photo, or UI with little writing: say what it shows and what that means in this note. Name the parts a person would need later.
- **Both.** When the writing and the layout both matter, summarize what the picture is, then keep the important text.
- **Nothing extra.** A blank image, or a picture that only repeats the caption or the surrounding lines: say that in a few words in `about`, and leave `details` empty.
- **Cannot read.** Missing file, a format you cannot open, a failed fetch, or a picture too unclear to interpret: set `read` to false, put why in `reason`, and leave `about` and `details` empty. Do not invent text or a scene.

Shape the result to the picture. One or two sentences in `about` when that holds it. Add `details` as separate strings when there are several distinct facts — a dense screenshot, a list, or a page of text. Use a tighter list when it still keeps every fact the person would need to act on or look up later. Do not dump every word of a long page, and do not drop those facts. Do not put a bullet character on the strings. A summary may paraphrase the scene. Keep an error string, a command, or a label in the picture’s own words.

Use the surrounding note to judge what is important. Do not flag the embed syntax as uncertain shorthand.

On a line with one embed:

```json
{
  "n": 4,
  "text": "![nginx error](attachments/01-nginx-error.png)",
  "marks": [],
  "image": {
    "src": "attachments/01-nginx-error.png",
    "read": true,
    "about": "nginx -t fails on an unexpected } in nginx.conf line 12.",
    "details": [
      "nginx: [emerg] unexpected \"}\" in /etc/nginx/nginx.conf:12",
      "nginx: configuration file /etc/nginx/nginx.conf test failed"
    ]
  }
}
```

When the picture cannot be read:

```json
"image": {
  "src": "attachments/01-missing.png",
  "read": false,
  "about": "",
  "details": [],
  "reason": "file not found"
}
```

`read` is true only after you opened the image and could interpret it. `about` is one or two sentences. `details` is a list of strings, or empty. Omit `reason` when `read` is true.

A line with several embeds uses `images`, an array of that same object in reading order, and does not also set `image`.

**Forbidden:** a reading you did not get from looking, a placeholder such as “image” or “screenshot” when the picture had specifics, or `read: true` with empty `about` and empty `details` after you found something worth saying.

When you rewrite `artifacts/phase1.json`, keep an existing `image` / `images` value and any `rewrite`. Re-open the file only when the reading is missing, the user says it is wrong, or a suggestion changes it. A `## Enrichment:` note on that line, a `## Line:` note, a `## Idea:` note that talks about the picture, or a chat correction revises `about` and `details`. When a Phase 2 suggestion rewrites the card text that came from the picture, update the stored reading too, so the next pass does not restore the old one.

The app shows the photo on the note line. When `read` is true and `about` or `details` is set, it shows a green added line above that photo: `about`, then each detail. Suggest on that green line is the enrichment note. When `read` is false, the app shows `Could not read {src} — {reason}` and does not show a green line.

In Phase 2, keep the embed in the card so the photo still shows, and put the reading in the card so Copy includes it.

- When the picture is the idea and the source has no sentence of its own, the heading names the idea and the opening sentence is `about`.
- When the source already explains the idea, keep that explanation as the opening. Put `about` under the embed only when it adds something the opening does not already say.
- Put `details` under that embed, one bullet each. Do not repeat `about` under the embed when the opening sentence already is `about`.
- The same reading twice in one card: keep the full bullets once, under the first embed, and under the later embed say it is the same picture. The stored objects stay complete.
- Do not replace the embed with the reading. When `read` is false, keep the embed and do not add a made-up description.

After Phase 1, say how many pictures you read. Name every file you could not read, with the reason. When there are five or fewer, include each `about` in that message. When there are more, say the readings are on the green lines and will be on the cards, and do not paste every bullet into chat.

### `artifacts/phase1-suggestions.md`

User-written feedback saved by the app **during Phase 1** in `inputs/{folder}/artifacts/`. May be missing — treat as empty. **Always read this file (if present) before rewriting `artifacts/phase1.json`, before updating a shorthand glossary from app notes, and before advancing to Phase 2.**

Format (app-owned; preserve structure when the user edits via the app):

```markdown
# Phase 1 suggestions

## Shorthand: wtf

means write the function

## Enrichment: a.url.txt:1

about should focus on bubble vs merge complexity, not a generic overview

## Idea: braindump.md:12-40

This whole region is one article. Keep the steps in order and don’t turn each line into its own task.

## Line: braindump.md:15

This line is the task. Keep the exact command.
```

- `## Shorthand: {token}` — one note for that shorthand **type**. The app shows the **same** comment on every uncertain flag with that token (case-insensitive). Applying it once is enough for all occurrences. The note must say whether the meaning is **for this project only** or **for all future projects** (**Shorthand scope**). Store it in the matching glossary, then clear those uncertain marks on rewrite. If the note does not say which, ask and leave the flag.
- `## Enrichment: {file}:{line}` — feedback on a green added line: YouTube, a fetched link, or an image reading (`file` is the note filename, `line` is 1-based). Revise that line’s `youtube`, `link`, or `image` / `images` fields accordingly.
- `## Idea: {file}:{start}-{end}` — feedback on that **whole idea** (the colored region covering those 1-based source lines, inclusive). The user writes it by clicking the colored edge. When they say **process the suggestions**, a wording change becomes `rewrite` on the lines in that range (**Process the suggestions**). A grouping or classification note (one article, keep the steps, task vs reference) stays for Phase 2. Do not ignore it because the region was also split or merged; the line range is the idea they meant.
- `## Line: {file}:{line}` — feedback on **that source line’s text** only. The user writes it by clicking the line. When they say **process the suggestions**, a wording change becomes that line’s `rewrite`. A note that only classifies the line (this is a task, keep the exact command) stays for Phase 2. It is not a comment on the rest of the idea.
- Omit empty sections. The app POSTs to `index.php?action=save-phase1-suggestions`. Do not wipe this file when rewriting `artifacts/phase1.json` unless the user asked to clear suggestions.

### Process the suggestions

During Phase 1 the user can prompt you to process the suggestions they wrote in the app. They do not have to wait for Phase 2. Whenever you finish a Phase 1 write, or they are reviewing Phase 1, tell them this in the same message: write Suggest notes in the app, then say **process the suggestions**. You rewrite what they suggested. They refresh the app to see it.

Treat these as that prompt: **process the suggestions**, **apply my suggestions**, **I added Suggest notes**. **let’s continue** does this too when the suggestions file for the current phase has notes. If that file is missing or empty, say there is nothing to process and stay on the review.

When they prompt and the live phase is 1:

1. Stay on phase 1. Do not start Phase 2.
2. Read `artifacts/phase1-suggestions.md`.
3. Rewrite only the things they suggested. Leave every other line unchanged.
4. `## Shorthand:` — apply **Shorthand scope**. Store the meaning in the glossary they named, then clear those uncertain marks. If they did not say this project only or all future projects, ask which one and leave that flag. Do not guess.
5. `## Enrichment:` — rewrite that line’s `youtube`, `link`, or `image` / `images` to match the note.
6. `## Line:` — when the note asks to change what that line says (grammar, unclear wording, a clearer sentence), set `rewrite` on that line to the new wording. `text` stays the original. Do not edit the `.md` / `.txt` file. When the note only classifies the line (this is a task, keep the exact command) and does not ask for new wording, do not set `rewrite`. That note stays for Phase 2.
7. `## Idea:` — when the note asks to rewrite that idea’s wording, set `rewrite` on each content line in the range that the note is changing. One replacement sentence for the whole idea goes on the first content line only. Skip dividers and deleted lines. When the note is about grouping or classification (one article, keep the steps, don’t make each line a task), do not invent new sentences. That note stays for Phase 2. If it asks for both, do both.
8. A picture note (`## Line:`, `## Idea:`, or `## Enrichment:`) updates `about` and `details` as in **Reading images**.
9. Keep an existing `rewrite` unless this suggestion changes it or the user says that rewrite is wrong. Omit `rewrite` when there is nothing new to say.
10. Do not wipe `artifacts/phase1-suggestions.md`.
11. Tell them to refresh `index.php`. Wording rewrites show as a green **new** line above the original. Shorthand and enrichment changes show on those lines. Name which suggestions became rewrites, and which are kept for how Phase 2 groups the notes.

The Phase 1 banner and the line under the file name say the same thing, so the user sees it before they return to chat.

During Phase 2 the same prompt works. Whenever you finish a Phase 2 write, or they are reviewing Phase 2, tell them this in the same message: write a Suggest note on a card or a section header, then say **process the suggestions**. You rewrite what they suggested and stay in Phase 2. They refresh the app to see it. They can do this during Phase 2. They do not have to wait for Phase 3.

**let’s continue** during Phase 2 does this too when `artifacts/phase2-suggestions.md` has notes. If that file is missing or empty, say there is nothing to process and stay on the review.

When they prompt and the live phase is 2:

1. Stay on phase 2. Do not start Phase 3.
2. Re-read `artifacts/phase2.json` so browser moves, tags, checks, and deletes are included. Do not recreate a deleted item.
3. Read `artifacts/phase2-suggestions.md`.
4. Rewrite only the things they suggested. Leave every other card unchanged.
5. `## Item:` — rewrite that item’s `title` and/or `body` to match the note. Move it, merge it, or retag it when the note asks. Set `when` or `status` when the note names Do now, Do later, Revisit task, Todo, WIP, Done, or Done Archived (**Task board**). Leave a field unchanged when the note does not ask to change it. If the rewrite changes what a picture says, update the stored `image` / `images` reading.
6. `## Panel:` — apply that note across the section (heading style, ordering, tagging, what belongs there). Do not invent requests they did not write.
7. Do not wipe `artifacts/phase2-suggestions.md`.
8. Tell them to refresh `index.php`. Name which cards or sections you rewrote.

The Phase 2 banner says the same thing. Use the Phase 1 steps when the live phase is 1, and these steps when it is 2. In Phase 3, Suggest is off. If they say **process the suggestions** there, tell them to say **Revert to Phase 2**, refresh, then process. Do not start Phase 3 because they asked to process suggestions.

### `artifacts/phase1-regions.md`

User corrections when an automatic note boundary is wrong. May be missing — treat as no corrections. **Read it whenever you group notes or answer a question about which lines are one idea**, including before Phase 2. The app writes it via `index.php?action=save-phase1-regions`. Do not wipe it. Do not re-split a file in a way that ignores these lines.

```markdown
# Phase 1 regions

## File: braindump.md

### Splits

12

### Joins

40

### Deletes

15
16
```

- `### Splits` — source line numbers that **start a new note** even though no divider or blank line does.
- `### Joins` — source line numbers that **stay with the previous note** even though a divider or blank line would split them. This is how you record a divider that is only a section of the same idea or article.
- `### Deletes` — source line numbers the user removed with **Delete**. Leave them out of every phase. Do not turn them into tasks, reference, or articles. In `blame`, use fate `dropped_user` and comment `Deleted in the app.` The original note file still contains the lines; do not erase them from the `.md` / `.txt` file. **Restore** in Phase 1 removes those numbers. A card the user deleted in Phase 2 or 3 is already gone from `artifacts/phase2.json`; restoring the lines does not put that card back unless they ask you to organize it again.
- Everywhere else, the app's candidate breaks apply, and you still judge every divider as below.
- Line numbers are 1-based and match the note file.
- The stored file is only the difference from automatic boundaries, plus any deletes. Restoring a boundary in the app removes that line. Restoring a deleted idea removes its lines from `### Deletes`. If a file has no remaining splits, joins, or deletes, the app deletes `artifacts/phase1-regions.md`.

#### How a divider becomes a note

Use these same rules when you talk about regions or when you group notes. Do not invent a second segmentation. Dash length does not decide.

A divider is any of these:

- A line whose trimmed text is only dashes, short or long: `--`, `---`, `------`
- An HTML rule: `<hr>`, `<hr/>`, `<hr />`, including a tag with attributes
- A line of only asterisks: `**`, `***`, `****`
- Two or more blank lines in a row. One blank line is paragraph space, not a divider.

The app first draws a candidate note at every divider. If the file has none of these, single blank lines are the candidate breaks instead. That drawing is provisional. You decide what each candidate means:

- **New idea** — the text after the divider is a different idea, piece of knowledge, or task. Leave the break. Do not join it.
- **Section of the same idea or article** — the divider is a heading or rule inside one pasted article or one continuing thought. Join the first content line after the divider so it stays with the previous note. The divider stays inside that note.

A short dash line can be a new idea. A long dash line can be only a section. Two blank lines can be either. Do not wrap an article in a longer dash fence to protect shorter dashes. Do not treat `<hr>` or a line of asterisks as ordinary text. Do not treat a single blank line as a divider when the file already has one.

When a file has no divider at all, single blank lines are the candidates. Judge them the same way: paragraphs of one article stay one note; unrelated jots separated by a blank line are separate notes.

Leading and trailing blank lines inside a group are not part of the note. Internal blank lines stay. Empty groups between separators are not notes.

After you judge, write the joins and splits into `artifacts/phase1-regions.md` so the app matches you. Honor splits and joins the user already saved; do not undo those to re-litigate a boundary they fixed. Then judge any divider they have not already joined or split.

- Each note is one colored region in Phase 1. The map on the right is the whole file.
- Hues, in order: 199, 152, 42, 270, 330, 12, 88, 230. If the next hue would match the previous note, skip to the one after it. The user does not pick colors. After every split or merge the app reassigns hues so two notes in a row never share a color.

#### What the user can do in Phase 1

The description at the top of Phase 1 explains **AI Suggest**: click a line, a note block, or any **Suggest** button to rewrite notes with poor grammar, unclear wording, or content that needs clarification. The colored edge of a note block is that whole idea. A clicked line is that line’s text. A Suggest button is for a shorthand flag or a green added line (YouTube, link, or image reading). The banner tells them to return to chat and say **process the suggestions**. That rewrites what they suggested and stays in Phase 1. Do not leave that prompt out of your Phase 1 message.

A note the skill connected to the one on screen appears in a preview at the bottom right. It is a carousel: switch left and right between related notes. Open the preview for the full note, and close it to come back. From the preview or the full note, the user can merge the selected note into its parent, or merge the parent into the selected note. Merging asks whether those lines go at the top or the bottom. That choice is saved in `artifacts/phase1-links.md`. The source files stay unchanged.

On each note header:

- **Split** — then **Split into a new note here** on the line that should start the second idea. **Cancel** or Escape leaves the note unchanged. A one-line note cannot split.
- **Merge up** — this note becomes part of the note above. The first note has no Merge up.
- **Merge down** — the next note becomes part of this one. The last note has no Merge down.
- **Delete** — this idea leaves every phase. The original note file stays. Undo on this page brings it back. After a reload, **Restore** under Deleted puts it back in Phase 1. Delete works in Phase 2 and Phase 3 too, on each card and in Notebook, including while previewing another phase. Deleting a snapshot card removes it from that snapshot only.
- **Each note as its own file** — when one file holds several regions, this puts every region in the sidebar as its own `.md` or `.txt` file. **Own file** does that for one region. Double-click a sidebar name to rename that file, or right-click it and choose Rename. Right-click also merges it into another file, chooses Rearrange and then drags files into order, or deletes it. The search box above the file list finds words in file names and in note text. Matching files stay in the list, and matching lines in the open file are highlighted. Enter jumps to the next matching line. Deleting removes that note file. Do not recreate a deleted file unless they ask. Dragging a file onto another file still merges them. **Rearrange** on a note moves it up or down, or drag that button onto the map. Dragging a note’s header or its map band still reorders it too. Drop a region on a sidebar file to move it there. These edits rewrite the note files and renumber lines in `artifacts/phase1.json`, suggestions, regions, and links. A divider that only separated regions is not copied. Read the files as they are afterward. Do not merge them back unless the user asks.

The app renumbers notes and rebuilds the map after a boundary change or a delete, then saves. Tell the user they can fix a wrong boundary, or delete an idea they do not want, before they say Phase 1 looks good.

### `artifacts/phase1-links.md`

Connections between notes, written when you process the input, plus merges the user confirms in the app. May be missing — treat as no connections and no merges. Do not treat this file as a note. Do not wipe `## Merged` sections when you rewrite connections.

A connection says a related note may belong with a parent note. The app shows each related note in the bottom-right carousel while that parent, or that related note, is on screen. Ranges are the thought’s first and last source lines (`file:start-end`), after splits, joins, and deletes. A deleted line is not a connection.

Write a connection only when the notes are the same idea, a continuation, or a note that is hard to use without the other. Do not connect notes that only share a broad topic. One parent, the fuller note. A note is a related note of at most one parent. Do not connect a note to itself. `why` is one plain-language line.

```markdown
# Phase 1 links

## Connection

parent: braindump.md:12-20

why: ssh key permissions

### Related

file: half-thoughts.md:9-9

why: the same 700/600 permission list

## Merged

survivor: braindump.md:12-20

part: half-thoughts.md:9-9

place: bottom
```

- `## Connection` — `parent` is the note the others may belong with. Each `### Related` is one carousel slide.
- `## Merged` — the user already combined these. `survivor` keeps the idea. `part` is the note that was merged in. `place` is `top` or `bottom`.
- Preserve every `## Merged` block. Do not offer that pair as a connection again, in either direction.
- If the user merges a parent into a related note, that related note becomes the survivor and the old parent is the part. Other related notes of the old parent now belong to the survivor. The app writes that. On a later pass, follow the file rather than rebuilding the old parent.

### `artifacts/phase2.json`

```json
{
  "organized": {
    "tasks": [{ "id": "t1", "title": "...", "body": "...", "sources": ["braindump.md:12"], "tags": ["linux", "nginx"], "checked": false, "when": "later", "status": "todo" }],
    "reference": [{ "id": "r1", "title": "...", "body": "...", "sources": ["notes.txt:3"], "tags": ["tmux"], "checked": false }],
    "articleCandidates": [{ "id": "a1", "title": "...", "why": "...", "sources": ["braindump.md:4"], "tags": ["ssh", "permissions"], "checked": false }]
  },
  "blame": {
    "braindump.md": [
      { "n": 1, "text": "...", "fate": "mapped", "to": ["t1"], "comment": "merged into install task" }
    ]
  },
  "filterLayout": [
    { "type": "heading", "name": "Web" },
    { "type": "tag", "name": "linux" },
    { "type": "divider" },
    { "type": "heading", "name": "Proxy" },
    { "type": "tag", "name": "nginx" }
  ]
}
```

Every source line must have a `blame` entry. Use fates such as: `mapped`, `merged`, `reference`, `uncertain_carried`, `dropped_duplicate`, `dropped_noise`, `separator`.

### Readable note — every organized item

A person reads these cards and copies them into their notes. Write each one so that person can use it later. Do this for **every** item in `tasks`, `reference`, and `articleCandidates`. Do not leave a raw jot with no heading and no explanation. Do not rewrite the original `.md` / `.txt` files. The heading and the explanation live on the card.

The card the person sees, and the text Copy puts on the clipboard, is:

```text
Short heading

One sentence, or a short paragraph, that says what this idea is.

The original lines, commands, links, and images.
```

**Heading (`title`).** The first line of the note. One line. Use a second line only when one line cannot name the idea — put that second line in `title` separated with a space, still a name, still scannable.

- The source already has a heading (`# …`, or a first line that is clearly a title): keep that meaning. Tighten words only so a person can scan it. Do not swap in a different idea.
- The source has no heading: write one. Name the idea in a few words (“Check nginx config before reload”). It is a name, not a paragraph, and not a tag.

**Explanation.** The first paragraph of the text the person reads. For `tasks` and `reference`, that is the start of `body`. For `articleCandidates`, the app shows `why` as the note text, so the explanation and the original detail both go in `why`.

- One sentence when that is enough. A short paragraph when one sentence would leave the idea unclear. Then a blank line, then the original detail.
- Say what the idea is, in words a person would keep. Use their terms. Where root `shorthands.md` or this project's `artifacts/shorthands.md` explains a token, the opening sentence may spell that token out so the note stands on its own. Leave their original line underneath. Use this project's meaning when both files define the token.
- The source already opens with a sentence that explains the idea: keep that sentence as the opening. Do not stack a second summary on top of it.
- The original lines stay after the blank line: commands, paths, images (`![…](…)` / `![[…]]`), URLs, and the wording they wrote. The explanation is added in front. It does not replace the detail.
- An image embed stays in that original detail. Its **Reading images** result is part of the note a person copies: the opening sentence when the picture is the idea, and the important details under the embed. Do not replace the picture with the reading.
- A one-line jot still gets a heading and one sentence, then that original line.
- A line with `rewrite` in `artifacts/phase1.json` is wording the user already asked for. Use that wording. When one rewrite says the idea, it is the opening sentence, then the original line. When several lines have rewrites, let them inform the opening sentence, and keep each original line in the detail. Do not write a second paraphrase on top of a rewrite that already says the idea. Do not drop a `rewrite` and go back to only the raw jot.

YouTube and fetched links still follow the rules below. The card heading is `youtube.title` or `link.title`. The opening sentence is `youtube.about` or `link.about` when that text already explains the page or video. Then the URL and the rest. Do not invent a second title or a second summary on top of a real `about`.

On a later rewrite, keep a heading or an opening sentence the person already fixed in the app or in Suggest. Fill a heading or an explanation only where it is still missing.

Phase 2 items that come from a YouTube line **must reuse** `youtube.title` and `youtube.about` from `artifacts/phase1.json` (e.g. reference title = that title; body includes the URL plus `about`). Do **not** invent a new title or write a metadata placeholder in Phase 2.

Phase 2 items that come from a non-YouTube link / `*.url.txt` line **must reuse** `link.title` and `link.about` from `artifacts/phase1.json` when `link.added` is true (body includes the URL plus `about`; honor `intent` in the wording). If `link.blocked` is still true and `userPaste` is empty, keep the item honest (e.g. reference titled from the URL host + “blocked — paste pending”) — do **not** invent page content. If `userPaste` is present but Phase 1 was not re-run, you may derive title/about from the paste during Phase 2.

Phase 2 items that contain an image embed **must reuse** that line’s `image` / `images` reading from `artifacts/phase1.json`, as in **Reading images**. If the reading is missing, open the picture before you write the card. Do not invent one.

**Browser edits:** In Phase 2, the app POSTs to `index.php?action=save-phase2` and writes moves, tags, reorder, green-check (`checked`), deletes, and `filterLayout` into this same `artifacts/phase2.json`. **Delete** on a card removes that organized item and records its source lines under `### Deletes` in `artifacts/phase1-regions.md`, with blame fate `dropped_user`. Phase 3 still saves moves/tags/reorder/deletes/`filterLayout`, but **Suggest** and green-check are locked off (review is finished). Delete stays available. Always **re-read** `artifacts/phase2.json` and `artifacts/phase1-regions.md` before Phase 3 or any fidelity fix so user edits and deletes are not overwritten blindly. Do not recreate a deleted item. Preserve each item’s `checked` boolean when rewriting organized items. On a task, also preserve `when` and `status` (**Task board**). Do not reset a board column or a Do now / Do later / Revisit choice on a rewrite.

### `artifacts/phase2-suggestions.md`

User-written feedback saved by the app **during Phase 2 only**, in `inputs/{folder}/artifacts/`. May be missing — treat as empty. **Always read this file (if present) before the first Phase 2 write, before any Phase 2 revision, when they say process the suggestions, and before advancing to Phase 3.** Apply the feedback when grouping, moving buckets, merging, or fixing fidelity — that rewrite happens as a **Phase 2 pass**, not as Phase 3 tagging. For each item suggestion, you may rewrite the **heading (`title`) and/or the `body`** (either field alone, or both) to match what the user asked for; do not leave a stale title when they asked for a clearer heading, and do not leave a stale body when they asked for clearer wording. Do not invent suggestions; only use what the user wrote. Saying **process the suggestions** during Phase 2 rewrites those notes and stays in Phase 2 (**Process the suggestions**). Phase 3 does not open Suggest UI; do not expect new suggestion notes after lock-in.

Format (app-owned; preserve structure when the user edits via the app):

```markdown
# Phase 2 suggestions

## Panel: tasks

Optional notes about the whole Scattered section (tagging, heading style, ordering, what belongs here).

## Panel: reference

Optional notes about the whole Reference section (grouping, tone, what belongs here).

## Panel: articleCandidates

Optional notes about the whole Articles section (grouping, heading style, weak candidates to drop).

## Item: t1

Optional notes about organized item id `t1` (wrong bucket, merge, rewrite heading, rewrite body, keep detail, etc.).

## Item: r2

…
```

- `## Panel: tasks` / `## Panel: reference` / `## Panel: articleCandidates` — guidance for an entire section (tagging preferences, heading/formatting style, ordering, what belongs in that bucket).
- `## Item: {id}` — guidance for one organized item (`t1`, `r1`, `a1`, …). Match by `id` from `artifacts/phase2.json`.
- When applying an item suggestion: rewrite `title` (heading), `body`, or **both**, as needed. Leave a field unchanged only when the suggestion does not call for changing it. If that rewrite changes what a picture says, update the stored `image` / `images` reading too (**Reading images**).
- When applying a panel suggestion: apply across items in that section (retitle style, reorder, retag, move misfits out, etc.) without inventing requests the user did not write.
- Omit empty sections. Ignore unknown item ids (item may have been removed).
- The app POSTs to `index.php?action=save-suggestions` to write this file. Do not wipe it when rewriting `artifacts/phase2.json`.

### Shorthand scope

A flagged shorthand is a token the user still has to define. Whenever you tell them about a flagged shorthand, tell them to say whether the meaning is **for this project only** or **for all future projects**. That sentence belongs in the Phase 1 message, and again when they explain a shorthand in chat or say **process the suggestions**. The Suggest panel on the flag says the same thing.

- **This project only** — write the token in `inputs/{folder}/artifacts/shorthands.md`. Create that file when the first project-only meaning arrives. Do not add that token to root `shorthands.md`. Other projects do not use this file.
- **All future projects** — write the token in root `shorthands.md`. If `artifacts/shorthands.md` already has that same token, remove it there so the meaning lives in one place. Every project reads the root file.
- **Missing scope** — the note or the chat message gives a meaning and does not say which. Ask once: this project only, or all future projects? Do not write either file for that token. Do not clear the flag.
- **Both phrases** — ask which one they meant. Do not write either file until they pick.

A token listed in either glossary is not flagged again. When both files define it, this project's row is the meaning for this project, and the root row still applies everywhere else. Do not treat either glossary as a note. A `shorthands.md` sitting beside the notes is still not the glossary; the project glossary is only `artifacts/shorthands.md`.

### `shorthands.md` (project root)

Glossary for all future projects, at the project root (not inside a batch folder). Example:

```markdown
# Shorthands

Meanings in this file apply to all future projects.

| Token | Meaning |
|-------|---------|
| wtf | write the function |
```

`inputs/{folder}/artifacts/shorthands.md` uses the same table. Its heading note says the meanings are for this project only.

When the user explains a symbol or shorthand in chat, follow **Shorthand scope**, then re-run Phase 1 marks so a stored token is no longer flagged.

## Strict workflow

### Which project — ask when it is not clear

Each folder under `inputs/` is one project. On **every user message** about this harness, decide whether you know which folder the work is for **before** you read that folder’s notes, write artifacts, advance a phase, or apply a shorthand / suggestion / tag change.

Read `app.config.json` and list directories under `inputs/` (ignore files such as `.gitkeep`) before you decide.

**The project is known** only when one of these is true:

- This message names one existing folder (`sort-scattered`, `inputs/sample`, “use sample”), and it is not a new batch of files waiting on the merge question in **New files or a new folder**.
- They uploaded notes or pointed at a new folder, and this message already says to follow `inputs/{name}/`, names the new project, or names the project to append into.
- This same chat already confirmed a folder, you just re-read `app.config.json`, and `inputFolder` is still that folder. If the file no longer matches, they switched projects in the browser and you do not know.
- `inputFolder` is set, that directory exists, and it is the only directory under `inputs/`. The message is not a new upload or a new folder of files.

**Ask which project, then stop,** when you do not necessarily know. That includes:

- `inputFolder` is empty, or it is not a directory under `inputs/`.
- More than one directory exists under `inputs/`, this message does not name one, and this chat has not already confirmed the folder that `inputFolder` still points at. A value left in `app.config.json` at the start of a chat is not enough.
- Their words fit a different folder than `inputFolder` (a name, a topic, or notes that match another batch).
- They uploaded notes or pointed at a new folder of files, and this message does not already say to follow that folder, name the new project, or append into a named project. Ask as in **New files or a new folder**. That question replaces the generic folder list for this turn.

Do not guess from the only non-sample folder, from another chat, or from whichever folder looks mid-session.

**How to ask:** One short question. List every directory under `inputs/`, with the phase saved in `projects` (or “no phase yet”). If `inputFolder` is set and that folder exists, say the app currently has that one open. Wait. Do not start a phase, reset sample, or write files in that same turn.

Remember what they already asked (start a phase, continue, explain a shorthand, apply suggestions). After they name a folder, do that — do not make them repeat it. Set `inputFolder` to their answer, keep `projects`, and use that folder’s saved phase unless they asked to advance, reset, or start a specific phase.

If the name is not a directory under `inputs/`, say so and ask again. Create `inputs/{name}/` only after they say they want a new batch.

When the project is known, say which folder and phase in one short line, then continue.

### 0. Session check, then offer options

On **every start** (first run, re-run, or restart), run **Which project** first. Only after the project is known: detect session state before offering options. If you asked which project, do not also run this menu in that same turn.

#### Detect session state

| State | When |
|-------|------|
| **No folder pointed** | `inputFolder` is `""`, or the folder under `inputs/` does not exist |
| **Mid-session** | `inputFolder` points at an existing folder and `phase` is `1` or `2` |
| **Final session** | `inputFolder` points at an existing folder and `phase` is `3` |

Announce the detected state briefly (e.g. “Active: `inputs/sample` · phase 2 (mid-session)” or “No folder pointed”).

#### Options by state

**A. No folder pointed** — offer:

1. **Reset sample and select it** — wipe/recreate `inputs/sample/`, set it as the active project, continue Phase 1.
2. **See the app with no folder selected** — recreate the sample notes on disk, but leave `inputFolder` empty so the app shows its empty state. This is only a preview of that screen. You still have to pick a folder afterward (or say you want to select sample) before the app can show notes or artifacts.
3. **Use folder `{name}`** — one option per non-sample directory under `inputs/` (do not offer stale `sample` as “use as-is”; use option 1 to reset + select sample).
4. **None / use my notes** — if they need a new batch, tell them each way from **How the user gives you notes**. Folder: create `inputs/{name}/` and dump `.md`/`.txt` notes (separate files, or one file with divider lines such as `---`, `<hr>`, or `***`). Photos in that folder use markdown `![caption](file.png)` or Obsidian `![[file.png]]`, with the image file in the same folder. A public Evernote or UpNote URL is the automatic path for one note: images are downloaded into `attachments/` and linked for them. An UpNote HTML export folder (`UpNote_YYYY-MM-DD_HH-MM-SS`) is the path for many notes: one `.html` file per note, images in `Files/`. Each linked picture is read for text or for what it shows, and that reading stays with the photo. You decide which dividers are a new idea and which are a section of the same article. If they already pasted a public URL or gave you an export folder, import it instead of only repeating this menu.

**B. Mid-session** — offer continue first, with phase-specific wording:

1. **Continue `{folder}` …** — keep `app.config.json` as-is; do not wipe artifacts. Word the option by phase:
   - **Phase 1:** Continue `{folder}` at phase 1 — if `artifacts/phase1-suggestions.md` has notes, process them and rewrite what they suggested; otherwise resume reviewing uncertain marks / shorthand in the app. Remind them they can say **process the suggestions** after they write Suggest notes.
   - **Phase 2:** Continue `{folder}` at phase 2 — if `artifacts/phase2-suggestions.md` has notes, process them and rewrite what they suggested; otherwise open the app and review whether the AI parsed the notes correctly. Remind them they can say **process the suggestions** after they write Suggest notes on a card or a section.
2. **Reset sample and select it** — same as A.1 (starts a fresh sample session at phase 1).
3. **See the app with no folder selected** — same as A.2 (empty-state preview only; you still must pick a folder or select sample afterward).
4. **Switch to folder `{name}`** — one option per other non-sample directory under `inputs/` (sets that folder, `"phase": 1`, then Phase 1).
5. **None / use my notes** — same as A.4.

**C. Final session (phase 3)** — offer:

1. **Continue `{folder}` (phase 3, locked)** — keep config; remind them the app is for **filter + copy** into their permanent notes app, and **Kanban** for tasks (Do now / Do later / Revisit task, columns Todo, WIP, Done, Done Archived). Re-read `artifacts/phase2.json` and refine tags only if they ask. No Suggest / green-check loop. Also remind: they can always say **“Revert to Phase 2”** in chat, then refresh the app, to unlock Suggest / green-check again.
2. **Revert to Phase 2** — set `app.config.json` `"phase": 2` and `projects["{inputFolder}"].phase` to `2` (keep `inputFolder`, the rest of `projects`, and `artifacts/phase2.json`); tell them to refresh the app so Suggest / green-check return.
3. **Start a new batch** — then offer A’s folder picks (reset sample + select, other folders, or create new notes). Do not wipe the finished folder unless they explicitly ask.
4. **Reset sample and select it** — same as A.1.
5. **See the app with no folder selected** — same as A.2 (empty-state preview only; you still must pick a folder or select sample afterward).
6. **None / use my notes** — same as A.4.

Selecting sample is never “open whatever is already there” — **Reset sample and select it** and **See the app with no folder selected** always run the reset below.

- **If they choose “Reset sample and select it”:**
  1. Delete the entire `inputs/sample/` directory if it exists.
  2. Recreate `inputs/sample/` with only the six note files below (exact contents). Do **not** write `artifacts/phase1.json` or `artifacts/phase2.json`.
  3. Write `app.config.json` with `"inputFolder": "sample"` and `"phase": 1`.
  4. Continue with Phase 1 on `sample`.

- **If they choose “See the app with no folder selected”:**
  1. Delete the entire `inputs/sample/` directory if it exists.
  2. Recreate `inputs/sample/` with only the six note files below (exact contents). Do **not** write `artifacts/phase1.json` or `artifacts/phase2.json`.
  3. Write `app.config.json` with `"inputFolder": ""` and `"phase": 1` (no project selected).
  4. Tell them to open `index.php` to see the empty-state screen. Remind them this is only a preview — they still must pick a folder or say they want to select sample before the app can show notes/artifacts. Stop and re-offer folder options (without auto-continuing into Phase 1).

- **If they choose “Continue …” (mid or final):**
  1. Do **not** change `inputFolder` / `phase` unless the user asks to advance or switch.
  2. Resume at the current phase:
     - Phase 1: if suggestions are waiting, process them (**Process the suggestions**). Otherwise the marks / shorthand loop. Remind them they can say **process the suggestions** after they write Suggest notes.
     - Phase 2: if suggestions are waiting, process them (**Process the suggestions**) and stay in Phase 2. Otherwise tell them to review in the app whether the AI parsed their notes correctly — nothing dropped unnecessarily; use **Suggest** on any note that should change. Remind them they can say **process the suggestions** after they write those notes.
     - Phase 3: locked — filter/copy exit, plus the Kanban task board; tag refine only if asked. Remind they can say **“Revert to Phase 2”** anytime, then refresh the app.

- **If they choose “Revert to Phase 2”** (from phase 3, or they say that phrase in chat):
  1. Keep `inputFolder` and do **not** wipe `artifacts/phase1.json` / `artifacts/phase2.json` / `artifacts/phase2-suggestions.md`.
  2. Write `app.config.json` with `"phase": 2`.
  3. Tell them to **refresh the app** — Suggest / green-check unlock again; resume Phase 2 review (apply suggestions, fidelity, then they can re-advance to Phase 3 when ready).

- **If they choose another / switch folder under `inputs/`:**
  1. Write `app.config.json` with that folder and `"phase": 1`.
  2. Continue with Phase 1 on that folder.

- **If they choose “None / use my notes” and no suitable folder exists:**
  1. Tell them each way. Folder: create `inputs/{name}/`, add `.md`/`.txt` notes, and for a photo put the image in that same folder and link it with `![caption](file.png)` or `![[file.png]]`. Public URL: in Evernote set **Anyone with the link can view** and copy the link; in UpNote use Share → **Copy Link** (phone: **Share Link**). Paste that https URL here. UpNote export: export the notes and give the folder path (`UpNote_YYYY-MM-DD_HH-MM-SS`, or a zip of it). You convert each HTML note to markdown and copy `Files/` images into `inputs/{name}/attachments/`. Each linked picture is read for text or for what it shows, and that reading stays with the photo. An `upnote://` link is not the public page and not the export folder. Then re-run once the notes are in the folder.

#### Sample note templates (recreate exactly; no phase JSON)

`inputs/sample/0-preface.md`:

```markdown
Many of these notes were drafts for one of Weng's published note sites, such as codernotes.wengindustries.com.

They were captured in UpNote. Final writing was done in Obsidian, before the deployment scripts were run.
```

`inputs/sample/a.url.txt`:

```text
https://www.geeksforgeeks.org/dsa/introduction-to-sorting-algorithm/
```

`inputs/sample/b.url.txt`:

```text
Need bubble vs merge sort time complexity from this page
http://localhost:59999/sorting-notes
```

`inputs/sample/braindump.md`:

```markdown
# linux / server scraps

wtf does nginx -t actually validate? reload vs restart again
---
ssh keys: copy pub to authorized_keys but ALSO check permissions 700/600 or it silently fails
---
journalctl -u nginx -f   // remember -u not --unit when tired
---
https://youtu.be/dQw4w9WgXcQ
---
ufw: allow 80/443 then enable; don't lock yourself out of 22
---
certbot certonly --nginx -d example.com
renewal is a cron/timer thing — check with systemctl list-timers | grep cert
```

`inputs/sample/half-thoughts.md`:

```markdown
rsync -avz --delete ./dist/ user@host:/var/www/app/
DRY RUN FIRST with -n

tmux: Ctrl-b d detach, Ctrl-b c new window, Ctrl-b % split

grep -R "TODO" --exclude-dir=node_modules .

article idea?: "permissions that look fine but break ssh/nginx" — 700 home, 700 .ssh, 600 keys, SELinux/AppArmor footnote

pg: dump with pg_dump -Fc, restore pg_restore -d ... don't use plain sql for big dbs
```

`inputs/sample/random.txt`:

```text
docker ps -a | grep dead
prune? careful volumes

---

compose: depends_on does NOT wait for healthy unless condition

---

asdf vs nvm vs mise — pick one for node on laptop, stop installing globally with brew every time

---

WTF is the difference between EXPOSE and publishing -p again
```

### 1. Phase 1 — mark uncertain + YouTube + links + images

1. Ensure project-root `shorthands.md` exists (create a stub with `# Shorthands`, a line that these meanings apply to all future projects, and an empty table if missing).
2. **Read root `shorthands.md` fully**, and this project's `artifacts/shorthands.md` if it exists, before marking anything.
3. Read all note `.md`/`.txt` files in the folder (including `*.url.txt`). Read `artifacts/phase1-regions.md` if it exists so you can skip embeds on deleted lines.
4. For **each** image embed that is not inside a fenced code block and not on a deleted line: open the picture and set `image` or `images` as in **Reading images**, **before** writing `artifacts/phase1.json`. Do not invent text or a scene you did not see. Keep a reading already stored unless it is missing or a suggestion corrects it.
5. For **each** YouTube / `youtu.be` URL found: run a metadata fetch (oEmbed or watch page) **before** writing `artifacts/phase1.json`. Fill `youtube.title` / `youtube.about` from that response only. If the fetch fails, use the blocked-`link` path below so the app can collect a browser paste.
6. For **each** non-YouTube `http(s)` URL (inline in notes **or** in `*.url.txt` files): try to visit the page **before** writing `artifacts/phase1.json`. Capture surrounding-note text as `link.intent`. On success: fill `link.title` / `link.about` (honor intent), `added: true`, `blocked: false`. On **any** failure to open/read the page: `blocked: true`, `added: false`, do not invent content.
7. **Preserve** any existing `link.userPaste` / `link.userNote` already saved by the app when rewriting `artifacts/phase1.json`. If paste text is present for a blocked URL, derive `title`/`about` from it and set `added: true`. Keep any existing `image` / `images` reading the same way, unless you re-read that picture or a suggestion changes it. Keep any existing `rewrite` unless a suggestion replaces it or the user says it is wrong.
8. Write/update `artifacts/phase1.json` with line-level marks, YouTube descriptors, link enrichments, and image readings (no placeholder titles, no invented picture text).
9. Write connections into `artifacts/phase1-links.md` as in **`artifacts/phase1-links.md`**. Use the note ranges the app will show. Preserve every `## Merged` block, and do not recreate a connection for a pair the user already merged.
10. Set `app.config.json` `"phase": 1`.
11. Tell the user to open `index.php` (e.g. `php -S localhost:8765` then browse), review marks / green added descriptors (YouTube, links, and image readings) / **Could not read** lines / **blocked-URL paste panels** / **in-app Suggest** / **numbered note regions and the map** / **related-note previews**. In that same message, tell them they can say **process the suggestions** during Phase 1. That rewrites what they suggested and stays in Phase 1. They do not have to wait for Phase 2. They refresh the app to see the rewrites. Then they can **return to this chat** to:
   - say **process the suggestions** (or that they added Phase 1 Suggest notes) — rewrite what they suggested, as in **Process the suggestions**, or
   - explain any flagged shorthand/symbols (chat **or** a Suggest note — one note covers every flag of that token). Tell them to say whether the meaning is **for this project only** or **for all future projects** (**Shorthand scope**), or
   - apply enrichment Suggest notes from `artifacts/phase1-suggestions.md`, including a correction to an image reading, or
   - apply whole-idea notes (`## Idea:`) and per-line notes (`## Line:`) from `artifacts/phase1-suggestions.md` — the colored edge is the whole idea, a clicked line is that line’s text — or
   - say they pasted blocked-URL text (re-read `artifacts/phase1.json` and enrich from `userPaste`), or
   - correct a picture — Suggest on its green line, or say in chat what it actually shows, or
   - say a region is wrong — they fix that in the app with **Split** or **Merge up** / **Merge down** (saved to `artifacts/phase1-regions.md`; colors update automatically and neighboring notes never share a color). Read that file before you group notes again, or
   - use the related-note preview — switch left or right, open the full note, and merge into the parent or the other way, at the top or the bottom (`artifacts/phase1-links.md`), or
   - say Phase 1 looks good and advance to Phase 2.

In that same message, report image readings as in **Reading images** (how many you read, each `about` when there are five or fewer, and every file you could not read).

**Before rewriting Phase 1 artifacts, and again before Phase 2:** always read `artifacts/phase1-suggestions.md` if present. Shorthand notes follow **Shorthand scope** and clear those marks only after the meaning is stored. Enrichment notes revise that line’s `youtube`, `link`, or `image` / `images`. When the user asked to **process the suggestions**, wording notes become `rewrite` as in **Process the suggestions**. Grouping-only idea and line notes stay for Phase 2. Do not wipe `artifacts/phase1-suggestions.md` unless the user cleared Suggest in the app. Preserve each existing `rewrite` unless a suggestion replaces it.

Phase 1 may loop: the user writes Suggest notes, says **process the suggestions**, you rewrite what they suggested (the shorthand glossary they named, enrichments, `rewrite` on those lines), and they refresh the app. Or the user pastes blocked URL text in the app, you re-read the pastes, rewrite the link enrichments, and they refresh the app.

### 2. Phase 2 — organize with fidelity

Only after the user confirms Phase 1 is done:

1. Set `app.config.json` `"phase": 2`.
2. **Read** `inputs/{folder}/artifacts/phase2-suggestions.md` if it exists (per-item and/or `## Panel: tasks|reference|articleCandidates` feedback from a prior review). Apply it — including rewriting each suggested item’s **heading (`title`) and/or `body`**, and applying whole-section guidance (tagging / heading style / ordering) as needed.
3. Read `artifacts/phase1-regions.md` if it exists. A listed split starts a new note at that line; a listed join keeps that line with the previous note. A listed delete stays out of the organized notes (`blame` fate `dropped_user`). Judge every divider (`--` / `---` / `------`, `<hr>`, `**`, or two or more blank lines) as a new idea or as a section of the same article, and write joins for the sections. One blank line is paragraph space when any divider exists. Do not wipe `artifacts/phase1-regions.md`. Do not drop `### Deletes`. Read `artifacts/phase1-links.md` if it exists. A `## Merged` part is not its own card: put that part’s lines at the top or the bottom of the survivor, then the survivor’s own lines between them. Top parts stay in merge order, then the survivor, then bottom parts. If a survivor is itself a part of another note, fold that chain. If a cycle appears, leave the looping merge unapplied and say so. Blame those part lines as `merged` into the survivor’s item. Do not wipe `## Merged`. A connection the user has not merged stays two notes. Do not combine them only because the connection exists.
4. Read `artifacts/phase1-suggestions.md` if it exists. Apply every `## Idea:` note to that whole source range and every `## Line:` note to that source line’s text while you group and word the cards. When a line has `rewrite`, use that wording as in **Readable note**. Do not wipe `artifacts/phase1-suggestions.md`. Do not drop `rewrite`.
5. Turn notes into grouped **tasks** and **reference** knowledge; recommend **article candidates**. Enrich **every** item as in **Readable note**: a heading in `title` when the source has none, then one sentence or a short paragraph that says what the idea is, then a blank line, then the original detail. When a source line is a markdown, Obsidian, or HTML image embed, keep that embed in the item body so the photo still shows. Do not replace the picture with a description only. Put the **Reading images** result on the card with that embed. If the reading is missing, open the picture before you write the card.
6. For YouTube source lines, copy `youtube.title` / `youtube.about` from `artifacts/phase1.json` into the organized item — never replace with a stub.
7. For link / `*.url.txt` source lines, copy `link.title` / `link.about` when `added` is true; if still blocked with empty paste, do not invent page content.
8. Account for every line in `blame` — fidelity first; do not silently drop details.
9. Tag every organized item (`tasks`, `reference`, `articleCandidates`) and **always write `filterLayout`**, using the tagging and `filterLayout` rules below. Related notes share tags. On a rewrite, keep every tag currently on the item and add any AI tag that is not already there (dedupe case-insensitively). Do not leave an item untagged, and do not delete a tag that is still on the item. On every task, set `when` and `status` as in **Task board**. Keep a `when` or `status` the user already set. Do **not** delete `artifacts/phase2-suggestions.md`, `artifacts/phase1-suggestions.md`, `artifacts/phase1-regions.md`, or `artifacts/phase1-links.md`.
10. Tell the user to **visit the web app** (`index.php`), refresh, and review whether the AI parsed their notes correctly: that it did **not** drop lines unnecessarily, and that each card reads the way they meant. Each card opens with a heading and a sentence that says what the idea is; their original lines follow. **Actively invite Suggest notes for changing a note** — if a heading, that opening sentence, the body, a bucket, a merge, a detail, or a tag is wrong, they should open **Suggest** on that card (or a section header Suggest for whole-section feedback: tagging, heading style, ordering) and write what to change. Those notes save to `artifacts/phase2-suggestions.md`. In that same message, tell them they can say **process the suggestions** during Phase 2. That rewrites what they suggested and stays in Phase 2. They do not have to wait for Phase 3. They refresh the app to see the rewrites. Also remind them they can:
   - **green-check** items as they review;
   - see the tags already on each card and in the **Filter** bar, and add, remove, or rename them if one is wrong;
   - **move items** between Scattered / Reference / Articles (and rearrange within a panel);
   - those panel edits **save into `artifacts/phase2.json`** via the PHP endpoint so this chat can see them later;
   - Phase 3 locks Suggest / green-check and only fills tags that are still missing — tags first appear here in Phase 2;
   - then **return to this chat** and say **process the suggestions** (re-read `artifacts/phase2-suggestions.md` + `artifacts/phase2.json` and rewrite what they suggested), or say Phase 2 looks good and start Phase 3.

### 3. Phase 3 — refresh tags, then lock

Tags are already on the cards from Phase 2. Phase 3 does not wait to invent them. Only after the user confirms Phase 2 is done (or explicitly asks for Phase 3):

1. **Re-read** `inputs/{folder}/artifacts/phase2-suggestions.md` (if present) **and** `artifacts/phase2.json`. If suggestion notes are still pending, **apply them first** as a Phase 2 content rewrite (grouping / heading (`title`) and/or `body` / buckets / fidelity / tags), then continue. Phase 3 itself does not keep a Suggest loop.
2. **Re-read** `artifacts/phase2.json` again so any browser moves/tags/reorder are included.
3. Set `app.config.json` `"phase": 3`.
4. Fill any organized item that is still missing tags, using the tagging rules below. **Preserve** tags the user already set; merge, do not replace their list.
5. **Refresh `filterLayout`** with the same rules as Phase 2: keep the user’s order, headings, and dividers where they still make sense, and only insert missing tags (with dividers for new major areas).
6. Write the updated `tags` + `filterLayout` (and keep `blame` / bucket placement / user edits / `checked`) back to `artifacts/phase2.json`. Do **not** wipe `artifacts/phase2-suggestions.md`.
7. Tell the user to refresh `index.php`: Phase 3 is **locked in** — no Suggest buttons, no green-check marking. The app’s job now is to **filter by tag and Copy** cards (or whole panels) into their permanent notes app, and to work tasks on the **Kanban** board (**Task board**). Tag/move tweaks still save to `artifacts/phase2.json`. **Delete** still removes an idea. Do now, Do later, Revisit task, and the column (Todo, WIP, Done, Done Archived) save with the card. Return to chat only to refine tags if needed. **Always mention** they can return to Phase 2 anytime by saying **“Revert to Phase 2”** in this chat, then refreshing the app (Suggest / green-check unlock; organized notes stay). To bring a deleted idea back, they open Phase 1 and choose **Restore**.

#### Task board (Phase 3 Kanban)

Every task can say when to do it, and which column it sits in. A task is an item in `tasks`, or any item whose title starts with `Task: `.

- `when`: `now` (Do now), `later` (Do later), or `revisit` (Revisit task). Use `now` when the note is urgent, blocking, or says to do it now. Use `revisit` when it says to come back, check again, or follow up on something already started. Use `later` when it is a real task and neither of those fits. That is the default.
- `status`: `todo` (Todo), `wip` (WIP), `done` (Done), or `archived` (Done Archived). Start at `todo` unless the note says the work is underway (`wip`) or finished (`done`). Use `archived` only when the finished work should be filed away.

Write both fields on every task in Phase 2. Reference and article cards omit them unless they are already set. On any later rewrite, keep the `when` and `status` already on the item. Do not move a card back to `todo` because you rewrote the heading. A Suggest note that names a when or a status updates that field.

Phase 3 has a **Kanban** mode next to Panels and Notebook. The board shows tasks. Columns are Todo, WIP, Done, and Done Archived. Filter by status to show every column, or just one. Filter by when to show every task, or only Do now, Do later, or Revisit task. Dragging a card, or changing Status on the card, writes `status`. The three when buttons write `when`. Both save into `artifacts/phase2.json`. Suggest and green-check stay off. Copy and Delete stay on the card.

If they ask for the board before Phase 3, tell them it is a Phase 3 mode. Do not build a second board. If they name a task and a when or a status while the board is in use, set that field and leave the other fields alone.

#### Tagging rules (Phase 2 first write; Phase 3 only fills gaps)

- Prefer a small hierarchy you can **chunk up or down**: e.g. supercategory → category → subcategory (`linux` → `nginx` → `certs`), or broader/narrower area labels that cluster the same idea.
- An item may have **more than one tag**.
- Tags may contain **spaces**, but prefer short phrases (roughly a few words). Avoid long sentence-tags.
- Prefer reuse of the same tag string across items in the same area (consistent casing).
- **Preserve** any tags the user already added in the app; merge AI tags with theirs (dedupe case-insensitively).
- Do not invent tags that contradict the item’s content; when unsure, use a broader category tag.

#### `filterLayout` rules (Phase 2 and Phase 3 — always)

- **Always** emit `filterLayout` when writing Phase 2 or Phase 3 `artifacts/phase2.json`. The app shows these groups in the Filter bar as soon as Phase 2 is on screen.
- Group related tags together (same area / hierarchy), then put a divider between groups.
- Optionally name each group with `{ "type": "heading", "name": "…" }` immediately before that group’s tags (after a divider, or at the start for the first group). Headings are labels only — not filterable tags.
- Example shape: heading `Web` → `nginx`, `certs` → divider → heading `Containers` → `docker`, `compose` → divider → `node`, `tooling`.
- No leading/trailing divider required; never stack two dividers in a row; every tag name in `filterLayout` must exist on at least one item (and every item tag must appear once in the layout).
- If the user already named groups in the app, **preserve those headings** when refining tags (only add headings for new major areas when helpful).
- When refining tags later in a phase-3 session, refresh `filterLayout` the same way. Note: if the user removes a divider in the app, the two group headings merge as `Heading A + Heading B`.

## Agent checklist

1. On every user message: read `app.config.json` and list `inputs/` folders. If they uploaded notes or pointed at a new folder of files, follow **New files or a new folder** and stop when that question is still open. If you do not necessarily know which project (**Which project**), ask which folder and stop. When you know, announce folder + phase. On a start, then detect **no folder** / **mid-session** (phase 1–2) / **final session** (phase 3) and offer the matching option set from §0. A public Evernote or UpNote URL, and an UpNote HTML export folder, are imports, not only a menu: follow **How the user gives you notes**. A URL downloads images into `attachments/` and links them. An export (`UpNote_YYYY-MM-DD_HH-MM-SS`) becomes one markdown file per note, with `Files/` images copied into `attachments/`. When you explain the folder method, also mention markdown `![caption](file.png)` and Obsidian `![[file.png]]` with the image in that same inputs folder, and mention the public URL and the UpNote export. Say that each linked picture is read for text or for what it shows, and that reading stays with the photo.
2. Mid-session: offer **Continue** first (phase 2 wording: if suggestions are waiting, process them and rewrite what they suggested; otherwise review parse fidelity — nothing dropped — and invite **Suggest**, then **process the suggestions**); Final: offer **Continue (phase 3, locked)** first — filter/copy exit — and remind **“Revert to Phase 2”** then refresh unlocks Suggest again. Do not wipe an in-progress or finished batch unless they choose a reset/switch.
3. If reset sample + select: delete `inputs/sample/`, recreate note files only (six files including `0-preface.md`, `a.url.txt`, and `b.url.txt`; no `artifacts/phase1.json` / `artifacts/phase2.json`), set `app.config.json` to `sample` phase 1, continue Phase 1.
4. If “See the app with no folder selected”: same recreate, reset `app.config.json` to `"inputFolder": ""` and `"phase": 1`; empty-state preview only — they still must pick a folder or select sample afterward; re-offer folders.
5. If another / switch folder: update `app.config.json` to that folder phase 1.
6. Read root `shorthands.md`, and this project's `artifacts/shorthands.md` if it exists, before any uncertainty marks.
7. Never treat root `shorthands.md`, `artifacts/shorthands.md`, anything else inside `artifacts/` or `attachments/`, or image files as source notes. A `.md` or `.txt` file in the batch folder is a source note even when it is named `phase1-links.md` or another phase filename. An image embed line inside a `.md` or `.txt` note is a source line. Do not mark `![...](...)` or `![[...]]` as uncertain. Read the picture as in **Reading images**. In Phase 2, keep that embed in the card body and keep the reading with it.
8. Phase 1 artifacts must be visible in the app after refresh.
9. Every YouTube URL: metadata fetch first; non-placeholder `title`/`about`; `youtube.added: true`. On fetch failure: prefer blocked `link` panel (or `YouTube (lookup failed)` fallback).
10. Every non-YouTube URL and every `*.url.txt`: try fetch; set `link` with intent from surrounding text; on failure `blocked: true` and wait for app paste (`userPaste`/`userNote`). Preserve pastes across rewrites. After paste: derive `title`/`about`, set `added: true`.
11. Every image embed: during Phase 1, open the picture and set `image` or `images` as in **Reading images**, before writing `artifacts/phase1.json`. Keep a stored reading when rewriting unless it is missing or a suggestion corrects it. Do not invent text or a scene you did not see. After Phase 1, report how many pictures you read and name every file you could not read.
12. Before rewriting Phase 1: read `artifacts/phase1-suggestions.md` if present. Apply shorthand notes with **Shorthand scope** (one token note covers all flags of that token; ask when they did not say this project only or all future projects, and leave that flag). Apply enrichment notes to `youtube` / `link` / `image` / `images` fields. When the user asked to **process the suggestions**, write wording changes into `rewrite` (**Process the suggestions**) and stay in Phase 1. Grouping-only `## Idea:` and `## Line:` notes stay for Phase 2. Preserve an existing `rewrite` unless a suggestion replaces it. Do not wipe that file unless cleared in the app. Tell the user they can say **process the suggestions** during Phase 1. When a shorthand is still flagged, tell them to say whether the meaning is for this project only or for all future projects. Whenever grouping notes or answering which lines are one idea, read `artifacts/phase1-regions.md` if present and honor its splits, joins, and deletes. A deleted line is not an idea. Judge each divider yourself (`--`, `---`, `------`, `<hr>`, a line of asterisks, or two or more blank lines in a row): a new idea stays split; a section of the same idea or article is joined. One blank line is paragraph space when any divider exists. Dash length does not decide. Single blank lines are the candidates only when the file has no divider. Neighboring notes never share a color. Do not wipe `artifacts/phase1-regions.md`. Do not remove `### Deletes` unless the user restored that idea. When rewriting Phase 1, write connections into `artifacts/phase1-links.md` and preserve every `## Merged` block. Do not recreate a connection for a pair the user already merged. Do not wipe `artifacts/phase1-links.md`.
13. Before any Phase 2 write or revision: read `artifacts/phase2-suggestions.md` if present; apply panel/item feedback (rewrite item `title` and/or `body` as the suggestion requires); do not wipe that file. When the user says **process the suggestions** during Phase 2, rewrite only what they suggested and stay in Phase 2 (**Process the suggestions**). Tell them they can say that during Phase 2. If that rewrite changes what a picture says, update the stored image reading too. Also read `artifacts/phase1-suggestions.md` and apply every `## Idea:` note to that whole source range and every `## Line:` note to that source line’s text. Do not wipe `artifacts/phase1-suggestions.md`.
14. Phase 2 YouTube items reuse Phase 1 `youtube.title` / `youtube.about`. Link items reuse Phase 1 `link.title` / `link.about` when added. Image embeds reuse Phase 1 `image` / `images` (**Reading images**). If that reading is missing, open the picture before writing the card.
15. Phase 2: every line in every note file appears in `blame`. Every organized item has a human heading and an opening sentence or short paragraph that says what the idea is, then the original detail (**Readable note**), including each image reading with its embed and any Phase 1 `rewrite`. Every organized item has area tags, and `filterLayout` groups those tags for the Filter bar. Every task has `when` and `status` (**Task board**). Preserve tags the user already edited in the app. Preserve a heading or opening sentence they already fixed. Preserve `rewrite`. Preserve `when` and `status`.
16. Do not advance to Phase 2 without explicit user confirmation.
17. After Phase 2 (and when continuing a phase-2 session): remind the user to review in the app whether the AI parsed their notes correctly — nothing dropped unnecessarily; **invite Suggest on any note that should change** (heading and/or body, bucket, merge, detail, tag, or an image reading → `artifacts/phase2-suggestions.md`). Tell them they can say **process the suggestions** during Phase 2. That rewrites what they suggested and stays in Phase 2. Tags are already on each card and in the Filter bar (writes `artifacts/phase2.json`). Phase 3 only fills tags that are still missing, then locks review.
18. Before Phase 3 (and before fidelity rewrites): re-read `artifacts/phase2.json` and `artifacts/phase2-suggestions.md` from disk; apply any pending suggestions as a Phase 2 rewrite, including tags, before filling any tag that is still missing.
19. Do not advance to Phase 3 without explicit user confirmation.
20. Phase 3: keep the Phase 2 tags; fill any item that is still untagged; preserve user tags; **refresh `filterLayout` with dividers between major tag groups**; keep each task’s `when` and `status`; write back to `artifacts/phase2.json`; set phase 3. Remind: locked — filter + Copy into their notes app, and Kanban for tasks (Do now / Do later / Revisit task; Todo, WIP, Done, Done Archived); no Suggest / green-check; they can always say **“Revert to Phase 2”** then refresh the app.
21. On **“Revert to Phase 2”**: set `"phase": 2` (keep folder + artifacts); tell them to refresh the app; resume Phase 2.
22. After each write, remind the user how to return to Cursor / Claude Code to continue (Phase 3: optional tag refine, or **“Revert to Phase 2”**).

## Return-to-chat prompts (for the user)

Across **all phases**, the user can drive the harness with short phrases:

- **“start phase 1”** / **“start phase 2”** / **“start phase 3”** — begin or jump to that phase for the active folder (respect advance gates: don’t run Phase 2/3 until the prior phase is confirmed done, unless they explicitly insist).
- **“let’s continue”** (or “continue”) — once the project is known, resume that mid/final session at whatever phase `app.config.json` already has; same as choosing **Continue** in §0. If the project is not clear, ask which `inputs/` folder first, then continue that one.
- **“Revert to Phase 2”** — from Phase 3 only: set `"phase": 2`, keep artifacts; user refreshes the app to unlock Suggest / green-check.

After Phase 1 writes, also tell them they can say things like:

- “`wtf` means write the function — this project only”
- “`wtf` means write the function — all future projects”
- “process the suggestions”
- “I added Phase 1 Suggest notes — process them”
- “I pasted the blocked URL text in the app — continue”
- “The picture on line 4 is the nginx error, not a diagram”
- “Phase 1 looks good — start Phase 2”

After Phase 2 writes:

- “process the suggestions”
- “I added Phase 2 Suggest notes — process them”
- “Merge t1 and t3”
- “Rewrite the heading on t2 to …” / “Rewrite the body on r1 to …”
- “Line 12 in braindump.md should stay as reference, not a task”
- “Phase 2 looks good — start Phase 3”

After Phase 3 writes:

- “Retag t8 under docker networking”
- “Add a supercategory tag devops to t4 and t6”
- “Mark t2 Do now” / “Move t4 to WIP” / “Archive the finished certbot task”
- **“Revert to Phase 2”** — then refresh the app (Suggest / green-check unlock again)

Also remind them Phase 3 is locked for review: filter tags and Copy into their permanent notes app, or open **Kanban** to work tasks (Do now, Do later, Revisit task; filter by Todo, WIP, Done, Done Archived) — and that they can always **Revert to Phase 2** in chat, then refresh.
