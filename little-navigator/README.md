# Little Navigator

Made by Claude Fable 5.2, instigated by [Brandon Hoult](https://hoult.co).

**[Play it in your browser](https://bhoult.github.io/phone-games/little-navigator/)**, or on a tablet or phone: open
that link and add it to the home screen. After the first visit it plays with no connection.

[![The pictures to pick a place from, the route to the beach, a ride down Main Street, a sum with its counting hint, Recalculating after a wrong turn, and arriving at the library](docs/screens.jpg)](https://bhoult.github.io/phone-games/little-navigator/)

A pretend car navigation screen, for a small child who would rather watch the
map than look out of the window. Pick a place from the pictures: the ice cream
shop, the zoo, the playground, the fire station, the library, the pizza place,
the beach, the airport, Grandma's house, the toy store, the farm, or home
again. The map shows the way and how long it will take. Then either ride
along, or drive.

It is made to look like the real thing, because that is the point of it: a map
that tilts away ahead of you and turns as the car turns, a blue line to
follow, a banner at the top with a big arrow, "500 ft" and the name of the
street, the time you will arrive, the minutes and miles to go, a speedometer
next to a speed limit sign, a voice that says "In 500 feet, turn right onto
Oak Street", and "Recalculating…" when you go the wrong way. It copies no
real navigation app, and it is not one: the town is made up, and nothing in it
knows or asks where you are.

The town has a grid of numbered streets crossed by streets named after trees,
two wide yellow main roads with traffic lights, a river with three bridges, a
park with a pond, a lake with a road around it and a beach on the far side,
a lane up to Grandma's, a long road out to the farm and a fast one out to the
airport. Any of the twelve places to any other is a trip, 132 of them, from a
fifth of a mile to four miles on the screen's numbers. A ride takes from half
a minute to about four minutes of real time.

**Ride along.** The car drives itself. It keeps to the speed limit, slows for
bends, stops at stop signs, waits at red lights, and gets there.

**I'm driving.** Three big buttons: a left arrow, GO / STOP, and a right
arrow. The car steers itself along the road; what the driver decides is when
to go and which way to turn. Tap an arrow before a junction and it blinks
like an indicator; the car takes that turn when it gets there. With no arrow
it goes straight on. When the next junction is the one to turn at, the right
arrow gently pulses. Turn the wrong way and nothing bad happens: the banner
says "Recalculating…" and there is a new blue line from wherever you are now.
You cannot crash, run out of anything, or lose. The car stops by itself at
stop signs (press GO again) and red lights (it sets off on green), and at the
end of a road it waits to be told left or right, then after a little while
takes the route's own way so nobody is left sitting there.

**Sums.** At a stop sign or a red light on the way, a question comes up with
a picture and three big answers: how many ducks are crossing, 3 apples and 2
more, 2 miles to the zoo and then 4 more to the beach. The light stays red
until it is answered. A wrong answer is never marked wrong: that button goes
grey, the voice says "Let's count", and the things in the picture are
numbered one at a time. After two tries only the right answer is left to
press. Each right answer is a star, and the first trip to each place puts a
gold star on its picture. The button at the top of the first screen sets the
sums to "to 10", "to 20" (which adds taking away: a 12 mile trip, 5 driven,
how many left?) or off. A short trip has one sum, a long one up to three.

**Voice.** Directions, questions and praise are spoken with the tablet's own
voice, where the browser has one. The speaker button turns all sound off and
on. If the browser has no voice the game simply says nothing: the banner, the
chimes and the pictures still carry it, and nothing needs reading to play.

**The other buttons.** Home is always there: on a trip it asks "Home" or "Keep
going" first, so a stray tap loses nothing. The dotted-line button shows the
whole route from above for a few seconds. The sun and moon button on the
first screen picks the light map, the dark one, or light by day and dark after
seven in the evening.

Written in plain JavaScript, drawn on a 2D canvas, with no libraries and no
build tools: about 190 KB in eight files, pictures and all. It makes no network
requests once it has loaded and runs offline.

## Why not Rust, like the other two

The other games in this repository are Rust compiled to WebAssembly and drawn
with WebGL. This one is mostly words and big buttons laid over a map, it has
to fit a tablet held either way up, and it needs the browser's speech, which
is JavaScript whatever the game is written in. So the buttons and banners are
ordinary page elements arranged by CSS, the map is a canvas behind them, and
there is no WebAssembly to load and no WebGL context for an old tablet's
browser to lose. The whole game is less than a tenth the size of either of
the others. The folder is laid out the same way and `build.sh` takes the same
three commands.

## Play it

Online: <https://bhoult.github.io/phone-games/little-navigator/>

From a copy of this repository:

```
./build.sh serve
```

then open the address it prints: <http://localhost:8080>, or the next port up
if something else is already using that one. Needs only a shell and Python 3
for the little web server. The server only hands out the files in `dist/`.

On a computer the arrow keys are the indicators and the space bar is GO and
STOP.

## Putting it on a tablet

Open <https://bhoult.github.io/phone-games/little-navigator/> and choose "Add to Home screen". A service worker
keeps the whole game on the device after the first visit, so from then on it
starts from the home screen and plays with no connection. It turns with the tablet.

On a children's tablet where a grown-up approves websites one at a time (an
Amazon Fire Kids profile, for instance), that address is the one to approve.
The game never leaves it: there are no links out of the game, nothing to sign
in to, no adverts, no chat, and nothing to buy.

`./build.sh` leaves the whole game in `dist/` as static files that can go on
any web host. One catch: browsers only allow the offline caching on **https**
or **localhost**. Opening `http://192.168.x.x:8080` over wifi plays fine but
will not install for offline use.

The copy at the link above is `docs/little-navigator` at the top of this
repository, served by GitHub Pages. `./build.sh pages` rebuilds it; commit and
push to publish. The games on that site each keep their saved progress under
their own name, and each service worker only ever clears its own caches.

## What it keeps

One small entry in the browser's own storage on the device, and nothing
anywhere else: which place the car is at, which places have been visited, the
number of stars, and the three settings (sound, sums, light or dark map). No
names, no location, no account. The game has no code that sends anything
anywhere; after the first load it does not use the network at all.

## How it's put together

```
src/      the game: plain scripts sharing one global, LN, joined in name order
  00-base.js    small helpers, the scale of the town, switches in the address
  10-art.js     every picture, as SVG written by hand: places, things to
                count, turn arrows, button icons, the app icon
  20-town.js    the town: streets, junctions, lights and stop signs, places,
                water, parks, buildings, trees
  30-route.js   finding a way, and everything about one route: the line to
                follow with rounded corners, the list of turns, where to stop
  40-draw.js    the map: a tilted, heading-up view drawn on a 2D canvas
  50-voice.js   speech, and the handful of chimes (synthesised, no sound files)
  60-math.js    the sums and their pictures
  70-game.js    the three screens, the car, the announcements, saving
web/      index.html, style.css, the service worker, the manifest, the icons
tools/    drive.mjs (test driver) and icons.mjs (draws web/icons from 10-art.js)
```

The map is not a picture. The town is a list of roads and shapes in metres,
and every frame they are projected onto the screen from a camera above and
behind the car: roads as strips, buildings as a roof and two shades of wall,
trees as blobs, signs and place markers standing up. Looking at the whole
route from above is the same camera pointed straight down.

So that a ride lasts a couple of minutes and still reads like a real trip, the
town is drawn at half size: every metre of road counts as two on the screen's
numbers, and the clock in the corner runs at about twice real time to match.

To keep an old tablet smooth, the canvas is capped at 1.5 million pixels, and
if frames still come slowly it is given fewer; the words and buttons stay
sharp because they are not on the canvas. Nothing is drawn while the page is
hidden.

## Changing things

**The town** is in `src/20-town.js`: the grid (`GX`, `GY`), the street names,
which roads are main roads, where the lights and stop signs are, and the
`places` list. A place is a name, what the voice calls it, the picture to use,
where its marker stands and which bit of road you arrive at. Add one there and
draw its picture in `src/10-art.js` and it appears in the grid of pictures.

**Pictures** are SVG strings in `src/10-art.js`, drawn on a 64 by 64 grid for
places and 32 by 32 for the things to count. After changing the app icon
(`art.mark`), run `node tools/icons.mjs` to redraw `web/icons`.

**Sums** are in `src/60-math.js`: the kinds of question, the numbers they use
at each setting, and what is said.

**What the voice says** on the road is in `src/70-game.js` (`phrase` and
`announce`).

**How fast everything goes** is `LN.MPH` in `src/00-base.js`: road metres per
second for each mile an hour on the speedometer. Lower is a slower, longer
ride.

## Testing

`tools/drive.mjs` drives a real build in headless Chrome at tablet or phone
size, with real touch events:

```
node tools/drive.mjs "http://localhost:8080/?debug=1&to=zoo&mode=drive&speed=3" shots \
    size:1024,600 playuntil:"math ask" shot:sum answer:wrong answer:right \
    tapsel:#c-right playuntil:recalc,60000,keep shot:recalculating \
    playuntil:arrived shot:arrived clean
```

`playuntil` plays the way a child who gets everything right would, by
touching the screen: it answers sums, presses GO, and presses the arrow the
game is hinting at. With `keep` it leaves the arrows alone, which is how the
run above turns the wrong way on purpose. `clean` fails the run if the page
logged an error or asked for any file that is not its own. Set `CHROME` to
the browser to use if it is not `google-chrome`.

The page takes a few switches in its address for this. A session with any
switch other than `debug` never writes to saved data.

| switch | effect |
| --- | --- |
| `debug=1` | narrate what happens to the console (`NAV ...`) |
| `to=zoo` | open the route to that place (`home`, `icecream`, `zoo`, `playground`, `firestation`, `library`, `pizza`, `beach`, `airport`, `grandma`, `toystore`, `farm`) |
| `mode=ride` | with `to`: set off at once (`mode=drive` to drive) |
| `at=farm` | start from that place instead of where the car was left |
| `speed=3` | run time faster |
| `math=off` | sums off (`easy` to 10, `hard` to 20) |
| `look=night` | the dark map (`day` for the light one) |
| `mute=1` | start silent |
| `hq=1` | never lower the canvas resolution |

## Updating a copy that is already installed

The web page, or the copy on a home screen: reload it, wait a few seconds,
and reload it again (on a tablet, close it and open it twice). The first
reload fetches the new build in the background while still showing the old
one; the second one runs it. Stars and stickers are kept.

## Credits

Everything in it (the town, the pictures, the sounds) was made for this game.
It uses the device's own fonts and voice, and bundles none.

The game's code and art are under the MIT licence: see `LICENSE` at the top
of this repository.
