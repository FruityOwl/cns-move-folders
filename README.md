# Move & Folders for Cast & Scene

An unofficial add-on for the [Cast & Scene](https://github.com/DungeonMaxter/cast-and-scene) module for Foundry VTT. It adds:

- **Move mode:** drag characters around the stage directly instead of opening each character's editor.
- **Character Pool folders:** organise a long Character Pool into folders and subfolders.
- **Scene preset order:** drag presets into the order you want, or sort them by name or creation date.
- **Hide all / bring back:** one GM button next to the Cast & Scene Director button hides every character on stage and brings the same cast back with a second click.
- **Name plates for every screen:** character names scale with each player's screen, Foundry interface scale and font size, and no longer overlap.

It works on top of your existing Cast & Scene world. Scene presets, positions, names and the Character Pool are used as they are; nothing has to be recreated. This add-on contains no Cast & Scene code. You need Cast & Scene installed and active.

## Install

In Foundry: **Add-on Modules → Install Module**, paste this manifest URL and click **Install**:

```
https://github.com/FruityOwl/cns-move-folders/releases/latest/download/module.json
```

Then enable **Move & Folders for Cast & Scene** (and Cast & Scene) in your world's **Manage Modules**. Players need nothing beyond the module being enabled in the world.

## Move mode

- Click **Move characters** in the Cast & Scene Director (Stage section) or in Quick Access.
- While it is on, a dashed outline and a hint show on the stage, and every character currently on stage can be dragged.
- Each drop saves the new X/Y into that character's scene preset and updates the live stage, so players and OBS/Streamer clients follow the move. Scale, layer order, Spotlight and Camera Focus framing are unchanged. Dragging also works while Camera Focus is zoomed in.
- Click **Done moving** or press **Esc** to finish. Move mode is local to the GM who turned it on.
- Optional: assign a key to *Move characters on stage: on / off* in **Configure Controls**, or use a Script macro:

```js
game.modules.get("cns-move-folders").api.toggleMoveMode();
```

## Character Pool folders

- In the Director's **Character pool**, click the folder button next to the search box to create a folder.
- Drag characters onto a folder (or into an open folder) to file them; drag a folder onto another folder to nest it. Drop on an unfiled character or empty space to move it back to the top level.
- Folder headers show a character count and quick buttons: new character in this folder, create subfolder, rename, delete. Right-click a folder or a character for the same actions plus **Move to folder…**.
- The character editor has a **Folder** field for pool characters.
- Search keeps folders that contain matching characters and opens them.
- **Add character** in Scene Presets uses the same folders; tick a folder's checkbox to select everything in it.
- Deleting a folder never deletes characters: its characters and subfolders move up one level.
- Open/closed folders are remembered per browser.

Folders and folder membership are stored in this add-on's own world settings. Cast & Scene's data is not changed, so you can disable or remove this add-on at any time; characters simply show as an unsorted list again.

## Scene preset order

- In the Director's **Scene presets** list, drag a preset up or down. A gold line shows where it will land. The order is saved in Cast & Scene's own preset list, so Quick Access follows it too (presets bound to the current scene still come first there) and it stays if you remove this add-on.
- The dropdown above the list sorts by **Name A–Z**, **Name Z–A**, **Newest first** or **Oldest first**, in the Director and Quick Access. Names sort naturally, so 2.1 comes before 10 and 6.1 follows 6.
- Sorting only changes how the list is shown and is remembered per browser; your manual order is kept. Pick **Manual** to get it back. Dragging while a sort is on switches to Manual and keeps the order you see.
- Cast & Scene stores no creation dates. It does only ever add presets to the end of its list, so the first time this add-on runs it records that order as oldest to newest, then adds new presets as they appear. Presets made while the add-on is disabled are counted from when it next runs.

## Hide all / bring back

A GM-only button in Foundry's left toolbar (**Token** tools), right below Cast & Scene's Director button:

- **Eye with a slash:** characters are on stage. Click to hide all of them at once (Cast & Scene's own *Hide all*; dim, names and camera settings stay as they are).
- **Gold eye:** a cast is hidden. Click to bring exactly the same characters back: same positions, images, silhouettes and Spotlight. The tooltip shows how many.
- The hidden cast is remembered per scene, survives a reload, and is forgotten as soon as characters are shown any other way, so an old cast never pops back by accident.
- Optional: assign a key to *Cast & Scene: hide all characters / bring them back* in **Configure Controls**, or use a Script macro:

```js
game.modules.get("cns-move-folders").api.toggleHideCast();
```

## Name plates for every screen

Cast & Scene sizes portraits as a share of the free screen area, but draws name plates at fixed pixel sizes. On a smaller screen, or with a larger Foundry interface scale, the portraits shrink while the plates do not, so names run into each other. This add-on fixes that on every client, players and Streamer included:

- **Scale with the screen** (world): plates grow and shrink with the Stage, like the portraits. At 1920×1080 with Foundry's default interface they keep the size chosen in Cast & Scene; names never go below 12 px.
- **Follow my interface scale and font size** (per player): applies *Interface Scale* and *Font Size* from Foundry's **Configure Settings → Interface Configuration**. Changes apply immediately.
- **My size** (per player): an extra size adjustment for this computer only.
- **Prevent overlapping** (world): when characters stand close together, plates first drop Cast & Scene's 180 px minimum width and hug their names, then shrink slightly (never below a readable size), and whatever still collides is stacked above its neighbour.
- **Keep the GM's composition** (world): Cast & Scene places characters by screen width but sizes them by height, so on a narrower screen they crowd together. With this on, every client keeps the active GM's proportions: on a narrower screen characters get a little smaller instead of overlapping. The GM's Stage shape is shared automatically and only saved when it changes noticeably.

All of these are in **Configure Settings → Move & Folders for Cast & Scene**. With every option off, Cast & Scene looks exactly as without this add-on.

## Compatibility

- Foundry VTT 14, Cast & Scene 1.0.0 or newer (tested with 1.0.0 and 1.2.0; name plate scaling tested with 1.2.0).
- The add-on attaches to Cast & Scene's Director, Quick Access, Stage and Token tools button. A future Cast & Scene update that changes those could require an update here.

## Releasing a new version

Bump `version` in `module.json` and push to `main`. The GitHub Action builds `module.zip` and publishes a release; Foundry then offers the update.

## License

MIT. See [LICENSE](LICENSE). Cast & Scene itself is © Dungeon Maxter and is not included or redistributed here.
