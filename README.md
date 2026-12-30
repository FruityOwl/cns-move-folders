# Move & Folders for Cast & Scene

An unofficial add-on for the [Cast & Scene](https://github.com/DungeonMaxter/cast-and-scene) module for Foundry VTT. It adds:

- **Move mode:** drag characters around the stage and resize them directly instead of opening each character's editor.
- **Lower characters below the edge:** sink a tall character below the visible bottom of the stage to line up everyone's heights.
- **Scene presets follow the Character Pool:** change a character's picture or add a variant once, and its copies in all scene presets get it.
- **Character Pool folders:** organise a long Character Pool into folders and subfolders.
- **Scene preset order:** drag presets into the order you want, or sort them by name or creation date.
- **Hide for me (GM):** a Quick Access button that hides the characters on the GM's own screen to read the map and notes, while players keep seeing them.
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
- Every character has a **resize button** at its top right corner (or the nearest visible point). Drag it to make the character bigger or smaller, from 25% to 300%; the feet stay in place.
- Each change is saved into that character's scene preset and updates the live stage, so players and OBS/Streamer clients follow. The character stays where you put it while the change is being saved. Layer order, Spotlight and Camera Focus framing are unchanged. Dragging also works while Camera Focus is zoomed in.
- Keep dragging **past the bottom edge** to lower a character below the visible part of the stage, for example to bring a tall character's head level with the others. At least a small part stays visible so it can be dragged back up. Heads that are level on the GM's screen stay level on every player's screen; names at the base stay on the visible edge, and Camera Focus still aims at the face.
- Click **Done moving** or press **Esc** to finish. Pressing **Esc** in the middle of a drag puts the character back. Move mode is local to the GM who turned it on.
- Optional: assign a key to *Move characters on stage: on / off* in **Configure Controls**, or use a Script macro:

```js
game.modules.get("cns-move-folders").api.toggleMoveMode();
```

## Scene presets follow the Character Pool

Cast & Scene copies a character's pictures and variants into a scene preset and never looks back at the original. With this add-on:

- **Pictures:** when you change a character's picture in the **Character Pool** (or the picture of one of its variants), its copies in all scene presets change too, including characters on stage right now. If a copy already used a different picture, you are asked before it is replaced.
- **Variants:** a variant added to a pool character is added to its copies, so it can be picked in Quick Access. In Cast & Scene 1.1 and newer it also takes a free Quick Variant slot (six at most).
- **Characters that are already out of date:** the button with the round arrows next to *New folder* in the Character Pool adds missing variants to every scene preset, after showing what it will change. To update one character, pictures included, right-click it and choose **Update images and variants in scene presets**.
- Variants are only ever added. None is removed, renamed or reordered, the active one stays active, and position, size and name stay as set in each preset. A variant you removed from a preset only comes back through the two commands above, and one you already added there by hand (same name or picture) is not added twice.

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

## Hide for me (GM)

In **Quick Access**, the row with **Hide all** and **Show names** has a third button, **Hide for me**:

- It hides the characters, their names and the background dimming **on your screen only**, so you can read the map, notes and journals underneath. Players, other GMs and the Streamer view keep seeing the characters; nothing is saved or sent to anyone.
- While it is on, the button reads **Show for me** and the Quick Access launcher shows a small gold dot as a reminder. Click again to see the stage.
- The stage shows again by itself while **Move characters** is on or a character is being edited, and after a page reload.
- Optional: assign a key to *Cast & Scene: hide the characters on my screen only* in **Configure Controls**, or use a Script macro:

```js
game.modules.get("cns-move-folders").api.toggleLocalHide();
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

- Foundry VTT 14, Cast & Scene 1.0.0 or newer (tested with 1.0.0, 1.1.0 and 1.2.0).
- In Cast & Scene 1.0 the character editor could be taller than its window, with **Save** out of reach. This add-on makes it scroll and keeps the buttons in view.
- The add-on attaches to Cast & Scene's Director, Quick Access and Stage. A future Cast & Scene update that changes those could require an update here.

## Releasing a new version

Bump `version` in `module.json` and push to `main`. The GitHub Action builds `module.zip` and publishes a release; Foundry then offers the update.

## License

MIT. See [LICENSE](LICENSE). Cast & Scene itself is © Dungeon Maxter and is not included or redistributed here.
