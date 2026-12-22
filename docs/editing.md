# From a shot to a cut

[See the illustrated tour](README.md) · [Recording and sync](performance.md)

## Start in the editor

Drop JPG, PNG or WebP files onto the preview in **Studio**. **Add shot** opens a file picker. Bring up to 32 files in a drop. Pictures and videos go to the end of the first unlocked picture row. Recordings go on an audio row. For precise placement, import to Project media first and drag a thumbnail to a track. **Shot** opens photo animation. **Edit** opens numeric controls for the selected clip. **More** opens the full generator.

**Pan & zoom · Free** produces a 4, 6 or 8 second silent H.264 clip with a 720-pixel short edge. It crops the center to fill the canvas. AI motion uses a wide or vertical request, with wide selected for square projects. Keep important detail near the center. Changes to draft text are temporary until submission. Submitted requests and generated media survive restarts.

Click **+** between adjacent clips or use **Transition**. A cut changes shots instantly. A dissolve overlaps them and brings the following shots forward on that track. A fade dims the outgoing image and brings in the next without changing their positions. Applying a transition replaces the fades at that join. Undo restores previous timing. Moving shots independently can separate the fades. Use **Edit** to adjust them.

![Applying a dissolve and checking the overlap](transition.png)

## Offline rehearsal

If this is your first edit, choose **Studio → Make my first movie** on the launch screen. Inside a project, open **Setup** to find the same lesson. It opens a separate practice movie and walks you through the actual edits. For a self-directed rehearsal, follow these steps.

1. Select **Studio → Open offline demo** at startup, or **Projects → Open demo** later. Allow a few seconds for FFmpeg to build the sequence.
2. Play the program. Select a clip, scrub the ruler and press S. Drag either edge or enter millisecond bounds under Edit. Undo and redo with the toolbar.
3. Use **Studio → More → Simulated image**. Enter a description and generate a fixture. The illustration is predetermined. Compare two results using Preview in the queue or library. Choose Add to timeline at the current playhead.
4. Choose **Export**, open **Advanced settings** and select 360 for a quick MP4, and pick a fresh filename. A successful render opens its containing folder. See Settings for history. Use **Projects → Export portable project** for a file containing editable data and originals.

![Clip actions and numeric settings for a selected shot](clip-menu.png)

## Find your way

Open **Setup** from the navigation rail at any time. Essentials reports FFmpeg support and lets you choose a storage folder. First edit offers the photo practice lesson. Start the guided tour inside a project to see the controls in place. The launch screen always offers setup and an optional offline demo. The Color button selects an interface palette. Daylight is the default. Iris is an opt-in purple palette. Your choice persists without changing project media.

Open **Assistant** and try “Open storyboard”, “Go to 2 seconds”, “Summarize my project” or “Split selected clip”. Review and apply edits explicitly. These are local commands. For open-ended conversation, choose Chat model and enter a locally installed Ollama tag. Each model request requires confirmation and includes recent chat. Closing the dock clears the conversation. The model tag persists. Model responses cannot execute actions.

![Assistant dock beside the editing workspace](assistant.png)

## Controls

| Command | Action |
|---|---|
| Cmd/Ctrl K | Workspace search |
| Space, left, right | Toggle playback or step a 24 fps frame with focus outside form controls |
| Cmd/Ctrl D | Duplicate into available space |
| Cmd/Ctrl / | Toggle the assistant |
| Shift click | Add or remove a clip from selection |
| S | Split selected clips under playhead |
| Backspace or Delete | Delete selected clips |
| Shift Delete | Ripple later clips on the same tracks |
| Cmd/Ctrl Z, Cmd/Ctrl Shift Z | Undo, redo outside text inputs |

Drag from Project media to a compatible unlocked track. Click a bin item to preview it and access Insert at playhead. Right-click a clip to split or trim under the pointer. Right-click a lane to mute, solo or lock. Right-click a source to reveal it, insert it or send it to the recording workspace. Move between tracks in clip properties. Drag dividers to resize panels. Color controls at the foot of navigation switch palettes and pause motion. The app honors system reduced motion.

## Performance and music

Import a song and footage. Select the song in Audio, detect transients if desired and correct the marker list. A transient is a sudden amplitude increase and may be unrelated to the musical beat. Use a regular isolated track for best results. The BPM figure is an average marker rate. Beat cut cycles visual assets and places cuts at the next marker after two seconds or the available shot duration. It replaces existing non-title clips. Undo or duplicate a project before experimenting.

Import timed lyrics as SRT or WebVTT, or enter a line at the playhead. Select text clips to edit timing, font size and content. Export separate subtitles from Audio. Keep burned lines short. Long-form wrapping, overlapping subtitle layout and complex markup are limited.

See [Recording and sync](performance.md) to clone an authorized voice locally, audition a replacement vocal or prepare a short matched pair for Sync Labs.

## Planning

Script stores plain screenplay or Markdown text. Start each scene with INT., EXT. or a level-one heading. Board replacement splits action paragraphs into shots without calling a model. Attach characters and locations from their reference libraries. Compose shot opens the Wan inspector with a written prompt and at most one image. Camera presets append descriptive words. They do not enforce camera geometry or guarantee identity. For two references select the separate Veo task.
