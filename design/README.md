# UI design directions (mockups for #22)

Three static mockups for a redesign of the tool. They are not wired up:
every control is for show, and the content is the "A blog post" example.
Each is one self-contained HTML file with no network requests, with light
and dark themes (follows the system, or use the Auto / Light / Dark switch
in the corner, or add `?theme=dark` to the URL).

Pick one (or mix parts) on #22 and a later change builds it into
`src/styles.css` and `src/shell.html`.

## A. Studio (`studio.html`)

Product page feel. A short hero, then two cards side by side on wide
screens: brief on the left, prompt on the right, numbered 1 and 2. The
prompt is shown as formatted text (role callout, section headings, bullet
details) instead of a monospace box. Indigo accent, system sans.

![Studio, light](shots/studio-light.png)
![Studio, dark](shots/studio-dark.png)

## B. Editorial (`editorial.html`)

Warm paper and a serif display face, one calm column. The brief is a large
underlined writing line, the job guess reads as a sentence ("This reads
like a writing job"), suggestions are inline text links, and the prompt
sits on a "sheet" with small-caps headings. Terracotta accent.

![Editorial, light](shots/editorial-light.png)
![Editorial, dark](shots/editorial-dark.png)

## C. Workbench (`workbench.html`)

Dense tool look. A left sidebar holds the job picker, the suggestions as
always-visible fields, and recent prompts; the brief and the prompt sit in
two full-height panes. Under the brief, chips show what was picked up
(audience, tone, length, deadline). The prompt keeps a monospace,
Markdown-style rendering with highlighted headings. Green accent.

![Workbench, light](shots/workbench-light.png)
![Workbench, dark](shots/workbench-dark.png)

All three stack to one column on a phone.
