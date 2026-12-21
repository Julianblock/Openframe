# OpenFrame Studio in pictures

These screenshots come from the packaged macOS previews in Daylight. Follow along in the offline demo, **Beyond the Ridge**. You can complete a cut, add sound and export a movie without a provider account.

[Editing and shortcuts](editing.md) · [Providers](providers.md) · [Voice and lip sync](performance.md) · [CLI and MCP](agents.md) · [Installation and troubleshooting](release.md) · [Verification matrix](../ROADMAP.md)

## Start a project

The launch desk opens every time. Choose **Open offline demo** for a populated project, **New project** to start empty or **Open…** to browse existing projects and archives. **Continue** appears when there is a current unarchived project.

![The launch screen offers a local demo, project controls, setup and model connections](welcome.png)

## Learn by making a movie

Choose **Make my first movie**. It opens a new copy of the sample project so you can experiment freely. The guide on the right helps you cut the first shot in two, type a title, turn down the music and export an MP4. At any point you can leave the lesson and keep editing. The practice project stays in Projects.

![The lesson shows exactly where to split the first shot](lesson.png)

## Set up the workspace

**Setup & tutorial → Essentials** checks FFmpeg and FFprobe and shows the media folder. **API keys & models** separates local and cloud tools. Expand one provider to see its requirements. Skip this step for offline editing.

![Provider directory with Sync Labs expanded and all cloud keys unconfigured](connections.png)

In a project, use **Setup → Start guided tour**. The six steps point to the controls for importing, finding a cut, editing, working with a voice, asking the assistant and exporting.

![The third step highlights the timeline while explaining trimming and splitting](tour.png)

## Try your first AI shot

An API key is a private code linking this app to a company that makes media for you. Pick one company to start. Veo works here through Runway or fal.ai. Gemini and OpenAI use their own keys. Your video, credits and available models depend on the account you choose. [See the account guide](providers.md).

1. Choose **API keys & models**. Search “Veo” to see the accounts that offer it. Expand one and choose **Get a key**.
2. Copy your key from the provider, then choose **Paste** in OpenFrame and confirm. **Test connection** checks access without making a movie. Choose **Save key** to keep it on this computer.

![The key editor for a Google AI Studio account](keys.png)

3. Inside a project, choose **Studio**, then **Generate → Video**. Select a model with the same company name as your key. Try Veo 3.1 Fast, four seconds, sound off. Type “A red canoe glides across a misty lake at sunrise, viewed from the shore.”
4. Review the estimate. You can stop here for free. If you want the provider to charge you and create the video, choose **Generate** and confirm. Follow progress under **Queue**.
5. Preview your take. Move the red line to where the shot should begin and choose **Add to timeline**. Export when the cut is ready.

![Veo Fast selected with sound on, showing the account and estimated cost before submission](video.png)

## Plan a sequence

Choose **Board** to review the shot list. Rearrange shots and refine the framing and continuity notes. **Compose shot** opens the generation controls for review. Opening a shot does not start a generation.

![Storyboard and shot controls for Beyond the Ridge](storyboard.png)

## Make a cut

Drag a thumbnail from **Project media** to a matching track. Scrub the ruler, step through frames and audition the music against picture. Drag a divider to make more room for the current task.

![The program monitor between project media and generation controls, with picture and sound tracks below](studio.png)

Right-click a clip exactly where the new shot should start and choose **Split here**. Use **Trim start to here** or **Trim end to here** to remove a section. Select a clip for numeric timing, speed and fades. Undo restores the previous edit.

![A clip menu over the timeline includes Split here, trim, duplicate and source actions](clip-menu.png)

## Navigate by chat

Ask **Assistant** to “Open storyboard” or “Go to 2 seconds”. Try “Split selected clip” and review the proposed edit before applying it. Navigation and edit proposals work offline. Optional open-ended answers use an installed Ollama model after confirmation.

![The assistant summarizes the project and navigates the timeline](assistant.png)

## Record a new line

**Voice** accepts a reference recording, its transcript and a new line. The screenshot shows a completed local OmniVoice take using synthetic test speech. This optional engine requires permission and a noncommercial use case. Read the [setup guide and license notes](performance.md) first.

![The Voice studio showing the reference waveform, transcript, target duration and a synthetic take](voice.png)

## Check lip-sync timing

Set the video and audio in points independently. Play the highlighted range and choose **Save matched files locally** to create a silent MP4 and a WAV. The landscape below demonstrates source timing. Generating new facial motion requires a separate approved cloud request with authorized performance footage.

![The timing monitor and estimated charge for a three-second Lipsync 2 Pro request](timing.png)

## Choose a palette

Open **Color** to change the workspace or pause decorative motion. Daylight is the default. The optional Iris palette applies only when selected. Exported frames retain the original media colors.

![Appearance offers twelve palettes with Daylight selected](palettes.png)

## Export a movie

Choose **Export**, select a container and codec, and set the frame rate and range. For a short review file, try MP4, libx264 and a 360-pixel short edge. Leave the end at zero to render the full timeline. Use **Projects → Export portable project** to keep editing on another machine.

![Export settings for a 12-second 16 by 9 timeline](export.png)
