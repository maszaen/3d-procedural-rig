# Dead or Alive? Preferably Alive.

Rigmo Studio • opening cut • 60 seconds • 24 fps • 2.39∶1

In **Studio**, pick **Dead or Alive? Preferably Alive. · Scenes 01–03** from the Map selector or File menu, switch to **Viewfinder**, and press Play. The three screenplay headings share one continuous timeline. Select individual cameras or scrub the cuts to inspect the blocking. Use Rendered mode for the final lighting pass. The standard Wild West map is unchanged.

| Time | First frame | Set | Review cue |
| --- | ---: | --- | --- |
| 00:00 | 0 | Willow Valley | Follow the one lit window and listen for the whistle. |
| 00:10 | 240 | Blackwood Mine | Watch whose hand steadies the key, who takes the ledger, and where the ribbon ends up. |
| 00:43 | 1032 | Eastern Caverns | Follow the spill of light over the ledge. The exterior is scene four and lies outside this cut. |

## Staging

The tiny carriage window leads into a brass glint at the lock. The edit borrows the idea of two sequential points of light at different scales from Dan Rahmel's *Printing Trouble*. The exchange about her father plays over the same shot. A held reaction after the joke lets the absence of breathing register before Samuel speaks again. Stu Maschwitz's *Brick & Steel* uses a sustained pause to change the emotional meaning of a joke. Both sample scripts are distributed with [afterwriting 1.17.3](https://www.npmjs.com/package/afterwriting/v/1.17.3).

The hand inserts and the choice to let sound reveal an unseen presence take cues from *A Man Escaped* (1956). The cavern sequence uses a change of scale and a moving practical light to establish exposure to a fall, informed by *The Descent* (2005). The viewer gets no clean look at the woman's face or the creature.

## Editing and checks

- Camera keys, shot labels and seven English subtitle cues live in `src/studio/blackwoodPack.ts`. Camera and cut edits can be saved in Rigmo. The two characters, props and gestures are procedural and live in `src/sim/blackwood/`. They do not use actor tracks.
- The review mix has atmospheric sound and Foley. Dialogue is subtitled pending voice performances. Rebuild the stereo track with `python scripts/blackwood-sound.py` using NumPy, SciPy and FFmpeg. The bundled MP3 works without Python.
- In a Vite dev tab, run `await import('/scripts/test-blackwood.ts')` in the console for the serialization, cut, camera, subtitle and sound checks. The saved .rigmo needs this build of Rigmo Max and its sound file.
