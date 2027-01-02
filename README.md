# Six Deep

An offline 6v6 squad shooter for controller. Build a squad of soldiers, tick the modes you like, and play random matches against random squads of bots. No accounts, no servers, no ads.

- **One life modes first:** Search and Destroy, Search and Rescue, Cyber Attack, VIP Escort, Last Squad. Capture the Flag, Headquarters, One Flag, Team Deathmatch, Domination, Kill Confirmed and Redline are a tick away.
- **Your own streaks:** four per class, picked from seventeen: drive an RC car, steer a missile, man the gunship, put down a sentry, or save up for the nuke.
- **Ground War:** 64 against 64 over five flags, with four classes, revives, and a deploy screen where you choose where to go in. Alone with three of your soldiers, or online with up to twenty friends in one squad.
- **Dynamic Warfare:** two fortresses, eight guarded outposts and a front that moves, on the largest map in the game. Every outpost helps its owner in its own way, kills pay for stores in the field, and the battle ends when somebody's fortress does.
- **Survival:** four seats, endless waves of campaign-style enemies, three stores. Friends or your own soldiers fill the squad, and everybody earns and spends their own money. Play it with guns, or in third person with close combat. The other modes can be played that way too, bots included.
- **Boogeyman:** a party mode. One killer with a knife, eleven people hiding, no respawns, and a knife for the last one alive.
- **Ten point classes:** guns, attachments, perks, wildcards and equipment all cost one point.
- **The Longhorn:** a long rifle that flips into its own marksman version in the middle of a fight. Both share attachments and keep separate magazines.
- **Squad comms:** a soldier's headgear decides their voice and lines. They talk about what really happened, call each other by name and stand up for each other. A word filter is on. When the sides change, both teams get an open microphone.
- **Five maps**, each with a night version.

## Play

- **Android:** install `SixDeep.apk` from Releases. After that the game updates itself from this repository. Built with handhelds that have their own controls in mind.
- **Windows:** run `SixDeep-Setup.exe`. It installs for you only, and updates itself the same way. Windows may warn that it does not know the maker: choose More info, then Run anyway. F11 leaves full screen.
- **Browser:** serve the `game` folder (`node tools/serve.mjs`) and open http://localhost:8123.

Default layout is Tactical: right stick click crouches and slides, B is melee. Everything can be changed in Settings. Keyboard and mouse work too.

## Work on it

Plain JavaScript modules and three.js, no build step. `game/js/sim` is the whole game without graphics, `render` draws it, `ui` is the menus, `android` and `desktop` are the two small shells, `voicekit` is the optional download that lets the voices say typed names (`tools/voice/kit.py` makes it), and `test` has the checks. Before you push a change, raise `VERSION` in `game/js/news.js`, add patch notes, and run `node tools/pack.mjs`: installed copies update from the list it writes.

A fan-made tribute with original code, art, maps and audio. Not connected to any publisher or gun maker. Voices were generated with Kokoro (Apache 2.0). Fonts are Saira Condensed, Saira Stencil One and Barlow Condensed (SIL Open Font License). three.js and ONNX Runtime are MIT licensed. The pronunciation list is made from the CMU Pronouncing Dictionary; see `voicekit/LICENSES.txt`.
