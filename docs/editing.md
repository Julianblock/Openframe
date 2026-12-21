# From a shot to a cut

[See the illustrated tour](README.md) · [Recording and sync](performance.md)

## Offline rehearsal

If this is your first edit, choose **Make my first movie** on the launch screen. Inside a project, open **Setup** to find the same lesson. It opens a separate practice movie and walks you through the actual edits. For a self-directed rehearsal, follow these steps.

1. Select **Open offline demo** at startup, or **Projects → Open demo** later. Allow a few seconds for FFmpeg to build the sequence.
2. Play the program. Select a clip, scrub the ruler and press S. Drag either edge or enter millisecond bounds under Clip. Undo and redo with the toolbar.
3. Use **Studio → Generate → Simulated image**. Enter a description and generate a fixture. The illustration is predetermined. Compare two results using Preview in the queue or library. Choose Add to timeline at the current playhead.
4. Choose **Export**, select 360 for a quick MP4, and pick a fresh filename. A successful render opens its containing folder. See Settings for history. Use **Projects → Export portable project** for a file containing editable data and originals.

![Clip actions and numeric settings for a selected shot](clip-menu.png)

## Find your way

Open **Setup** from the navigation rail at any time. Essentials reports FFmpeg support and lets you choose a storage folder. First edit explains six steps. Start the guided tour inside a project to see the controls in place. The launch screen always offers setup and an optional offline demo. The Color button selects an interface palette. Daylight is the default. Iris is an opt-in purple palette. Your choice persists without changing project media.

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
