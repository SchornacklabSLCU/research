# Sebastian Schornack: research and publications

An interactive, static research portfolio. No build step: plain HTML, CSS and JavaScript with D3 loaded from cdnjs.

- **Timeline**: each research line is a strand that grows thicker with output and branches off the line it grew from. Every dot is a paper (filled: senior or first author, ring: co-author).
- **Research lines**: a card for each line with output per year and its key papers.
- **Topic map**: papers as cells that regroup by research line, microbe, host plant, article type, decade or author role. Cells can be dragged.
- **People**: co-author network and most frequent collaborators. Click a person to see the shared papers.
- **Publications**: the full list, searchable and filterable, with abstract, authors and links in a side panel.

## Host it on GitHub Pages

1. Create a repository, for example `schornack.github.io` (served at the root) or `research` (served at `/research`).
2. Upload the contents of this folder (keep `index.html` at the top level).
3. In the repository go to **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. The site is live a minute later at `https://<username>.github.io/<repo>/`.

To preview locally, serve the folder (opening index.html from disk blocks the data files):

```
python3 -m http.server 8000
```

## Edit the content

- `data/site.json`: name, role, statement, links, career eras, milestones, the seven research lines (name, colour, description, which line it branched from) and the story chapters under the timeline.
- `data/publications.json`: one record per paper. Useful fields:
  - `line`: the research line id (`R`, `E`, `G`, `S`, `M`, `L`, `T`)
  - `highlight`: one or two sentences shown for key papers (also drives the "Key papers" filter)
  - `image`, `imageCredit`: a figure for the paper (see `images/README.md`)
  - `kind`, `microbe`, `host`: used by the topic map
- Add a preprint by copying any record and giving it a new `id` (for example `"biorxiv-2025-01"`), the bioRxiv `doi` and `"journal": "bioRxiv"`. Leave `pmid` empty and remove the PubMed link if needed.

Data compiled from PubMed (94 records, author search "Schornack S", December 2026) and the SLCU profile page.
Research-line assignments, highlights and chapter texts are editorial and worth checking.
