//! Words and colours: the jokes, the callouts, and the look of each chapter.

use crate::gfx::*;
use macroquad::prelude::Color;
use shorty_core::chapters::day_of;
use shorty_core::level::*;
use shorty_core::{Difficulty, Item, Rng, Special};

pub struct Theme {
    pub scene: usize,
    /// Background gradient below the scene; `top` matches the scene's ground.
    pub top: Color,
    pub bottom: Color,
    /// The day's light: what the backdrop is tinted with.
    pub light: Color,
}

/// The look of a chapter: its place's backdrop, in that day's light.
pub fn theme(chapter: usize) -> Theme {
    let chapter = chapter.min(CHAPTERS.len() - 1);
    // Scene numbers follow the order `Gfx` loads them in, not chapter order.
    let (scene, top, bottom) = match CHAPTERS[chapter].place {
        Place::Pen => (0, 0x62c545, 0x2a8a3c),
        Place::Coop => (1, 0xe0b03c, 0x9c6418),
        Place::Patch => (5, 0x42b8a0, 0x1b7a84),
        Place::Spa => (2, 0xd9a868, 0x8a5a2c),
        Place::Garden => (3, 0xe07a4f, 0x9c3d26),
        Place::Night => (4, 0x2f4f8f, 0x131a42),
    };
    // The same six places come round every day, so each day gets its own
    // light: the first is as painted, then golden, misty, rosy and dusky.
    const LIGHTS: [u32; 5] = [0xffffff, 0xffecc4, 0xdcecff, 0xffdfe6, 0xe9dcff];
    let light = rgb(LIGHTS[day_of(chapter).saturating_sub(1) % LIGHTS.len()]);
    let lit = |c: u32| {
        let c = rgb(c);
        Color::new(c.r * light.r, c.g * light.g, c.b * light.b, 1.0)
    };
    Theme { scene, top: lit(top), bottom: lit(bottom), light }
}

/// Whether this is a spa day: Shorty dust-bathes her way along the rows
/// instead of running them, and shakes off afterwards.
pub fn is_spa(level: usize) -> bool {
    place_of(level) == Place::Spa
}

// Every table below has one arm per kind and then a catch-all, so a new kind
// would quietly turn up as a raspberry. This stops the build instead.
const _: () = assert!(shorty_core::KINDS == 7, "new piece kind: give it a sprite, colour, name, callout, quips and a cameo");

pub fn kind_spr(kind: u8) -> Spr {
    match kind {
        CRICKET => spr::CRICKET,
        BLUEBERRY => spr::BLUEBERRY,
        STRAWBERRY => spr::STRAWBERRY,
        BANANA => spr::BANANA,
        BREAD => spr::BREAD,
        BLACKBERRY => spr::BLACKBERRY,
        _ => spr::RASPBERRY,
    }
}

pub fn kind_color(kind: u8) -> Color {
    match kind {
        CRICKET => rgb(0x9be03a),
        BLUEBERRY => rgb(0x6f8ff0),
        STRAWBERRY => rgb(0xf5545a),
        BANANA => rgb(0xffd83a),
        BREAD => rgb(0xe6b470),
        BLACKBERRY => rgb(0x8a55e0),
        _ => rgb(0xff7ab8),
    }
}

pub fn kind_name(kind: u8) -> &'static str {
    match kind {
        CRICKET => "crickets",
        BLUEBERRY => "blueberries",
        STRAWBERRY => "strawberries",
        BANANA => "bananas",
        BREAD => "slices of bread",
        BLACKBERRY => "blackberries",
        _ => "raspberries",
    }
}

pub fn item_spr(item: Item) -> Spr {
    match item {
        Item::Normal { kind, .. } => kind_spr(kind),
        Item::Super => spr::SUPER,
        Item::Egg => spr::EGG,
        Item::Tomato { hp } => {
            if hp >= 2 {
                spr::TOMATO2
            } else {
                spr::TOMATO
            }
        }
    }
}

/// Shouted as chain reactions build. Index is the cascade depth.
pub fn cascade_callout(depth: u32) -> Option<&'static str> {
    Some(match depth {
        0 | 1 => return None,
        2 => "Good girl!",
        3 => "VERY good girl!",
        4 => "SUCH a good hen!",
        5 => "WHO'S A GOOD HEN?!",
        6 => "IT'S SHORTY!!",
        7 => "13/10 WOULD HOLD",
        _ => "BEST. HEN. EVER.",
    })
}

pub fn made_callout(item: Item) -> &'static str {
    match item {
        Item::Super => "GOLDEN SHORTY!",
        Item::Normal { special: Special::Bomb, .. } => "BIG BAWK!",
        _ => "CRICKET CHASE!",
    }
}

/// What gets yelled when Golden Shorty goes after one kind of thing.
pub fn gobble_callout(kind: u8) -> &'static str {
    match kind {
        CRICKET => "CRICKET! CRICKET!",
        BLUEBERRY => "ALL THE BLUEBERRIES!",
        STRAWBERRY => "STRAWBERRIES!!!",
        BANANA => "BANANA TIME!",
        BREAD => "IS THAT BREAD?!",
        BLACKBERRY => "PURPLE BEAK INCOMING!",
        _ => "ANY BERRY! THIS ONE!",
    }
}

/// Shorty's private thoughts when a lot of one thing goes by.
pub fn quip(kind: u8, rng: &mut Rng) -> &'static str {
    let lines: &[&str] = match kind {
        CRICKET => &["CRICKET.", "bring it. bring it. bring it.", "it's MY cricket.", "again!"],
        BLUEBERRY => &["blueberries!!", "I KNEW IT.", "they roll. I'm faster."],
        STRAWBERRY => &["the GOOD red ones.", "not a tomato. I checked.", "mine now."],
        BANANA => &["banana.", "soft. excellent.", "peel it faster."],
        BREAD => &["BREAD!", "is there more bread?", "the crust is mine too."],
        BLACKBERRY => &["purple beak.", "this is the best berry.", "worth the thorns."],
        _ => &["any berry. ANY berry.", "pink ones!", "gone already."],
    };
    rng.pick(lines)
}

pub const IDLE_QUIPS: [&str; 8] = [
    "...cricket?",
    "is that the back door?",
    "I heard a bread bag.",
    "you're doing great.",
    "*happy little clucks*",
    "hold me?",
    "I could go for a dust bath.",
    "did you say 'berries'?",
];

/// What she says when she is tapped: a pat on the head.
pub const PET_QUIPS: [&str; 10] = [
    "bawk!",
    "hi!",
    "that's my comb.",
    "again.",
    "13/10.",
    "I'm a good hen.",
    "do you have a cricket?",
    "cluck.",
    "pat accepted.",
    "more please.",
];

pub const LOW_MOVES: [&str; 3] = ["uh oh.", "no pressure.", "I believe in you."];
pub const SHUFFLE_QUIPS: [&str; 3] = ["I helped!", "fixed it.", "it needed scratching up."];
pub const HOPE_READY: [&str; 3] = ["MY TRICK?!", "can I? CAN I?", "hopes: UP."];
pub const BAD_SWAP: [&str; 4] = ["?", "hm?", "that doesn't go there.", "try again?"];

/// The three difficulty settings: what the button says, and what it means.
pub fn difficulty_name(d: Difficulty) -> &'static str {
    match d {
        Difficulty::Easy => "EASY",
        Difficulty::Normal => "NORMAL",
        Difficulty::Hard => "HARD",
    }
}

pub fn difficulty_blurb(d: Difficulty) -> &'static str {
    match d {
        Difficulty::Easy => "Lap hen: plenty of moves, lots of treats.",
        Difficulty::Normal => "Good hen: a fair day's scratching.",
        Difficulty::Hard => "Top of the roost: every single move counts.",
    }
}

/// The cricket dance. What she says while doing it, what goes on the card
/// under her face, and what she says once it has worked (it always works).
pub const DANCE_SAYS: [&str; 4] = ["...cricket?", "just a few more?", "*hopeful clucking*", "today's the day. I can tell."];
pub const DANCE_LINES: [&str; 6] = [
    "Nobody can say no to the cricket dance.",
    "She has not stopped bobbing.",
    "You were going to stop. Then she started dancing.",
    "It's winter. There are no crickets. She is dancing anyway.",
    "This is the dance that got her the last blueberry.",
    "Resistance lasted about two seconds.",
];
pub const DANCE_THANKS: [&str; 4] = ["works every time.", "I KNEW it.", "you're my favourite.", "hopes: justified."];
/// Coming out of the dust bath, mid-shake.
pub const SHAKE_SAYS: [&str; 3] = ["*shake shake shake*", "you looked too clean.", "sharing is caring."];

/// The Shorty Report: one headline per win.
pub const WIN_LINES: [&str; 72] = [
    "Shorty caught the cricket. She will not be giving it back.",
    "Shorty found a blueberry. The blueberry is hers now.",
    "Shorty chased a cricket the length of the pen. The cricket is unavailable for comment.",
    "Shorty was told she's a good hen. She already knew.",
    "Somebody opened the back door. A dance followed.",
    "Shorty ate something in the grass. Nobody knows what. Not even Shorty.",
    "Crickets arrive when they arrive. Shorty has begun dancing.",
    "Shorty walked past the tomato bed. Quickly. Historic.",
    "Shorty shook off right next to you. You're welcome.",
    "Shorty did her trick. Nesting box, bridge, roost. Then she did it again.",
    "Shorty had a dust bath. She has never looked better and she knows it.",
    "Shorty came when called. On the third call. Still counts.",
    "Shorty sat on a lap for a whole conversation. She did most of the listening.",
    "Shorty heard the bread bag from inside the coop.",
    "Shorty guarded the pen from a leaf. The leaf has been dealt with.",
    "Shorty was not in the flowerbed. Please ignore the hen-shaped hollow.",
    "Shorty left you a gift. It is an egg. It is still warm.",
    "Shorty did a big stretch. Everyone clapped.",
    "Shorty turned round three times before settling. As is tradition.",
    "Shorty sneezed and startled herself.",
    "Shorty dropped the cricket, chased it down, and dropped it again. Twice.",
    "Shorty's dust bath has reached one (1) clean pair of trousers.",
    "Shorty found the one dry patch in the whole yard.",
    "Shorty has been fed. Shorty has never been fed in her life.",
    "Shorty dreamed about crickets. Her feet agreed.",
    "Shorty leaned on your hand with her whole weight. It's called love.",
    "Shorty carried off a crust that was much too big. She made it work.",
    "Shorty cleaned up under the picnic table. She's helping.",
    "Shorty settled on your lap and sighed. You're not going anywhere.",
    "Shorty is the goodest hen. This has now been scientifically proven.",
    "Shorty went into the blackberry bush white. She came out mostly purple.",
    "Shorty ran at the sparrows. The sparrows relocated. Shorty is calling that a win.",
    "Shorty is 30% dust now. She is saving it for when you pick her up.",
    "Shorty found a hollow so good she had to lie down in it.",
    "Shorty did the cricket dance at a stranger with a sandwich. It worked.",
    "Shorty was asked to come out of the berry patch. She has taken it under advisement.",
    "Shorty stared at the back door until it opened. Hope pays.",
    "Shorty was told 'leave it'. She left it. Mostly. One peck.",
    "Shorty discovered her reflection in the water dish. The investigation continues.",
    "Shorty stood on someone's foot so they couldn't leave. It worked.",
    "Shorty greeted you like you'd been gone a year. It was the bins.",
    "Shorty chose the one spot on the roost with a view of the back door.",
    "Shorty found the good dust and rolled in it. She'd do it again.",
    "Shorty clucked so happily it surprised her too.",
    "Shorty waited by the gate at cricket o'clock. Subtle as ever.",
    "Shorty counted her blueberries. It was one bowl. She'd like a recount.",
    "Shorty clucked at a tomato. The tomato started it.",
    "Shorty got a new perch. She is sleeping on the old one next to it.",
    "Shorty heard the word 'tomato' and found somewhere else to be.",
    "Shorty tilted her head. Whatever you were saying, you've forgotten it.",
    "Shorty brought the crust back, then ran off with it. Sharing is a negotiation.",
    "Shorty checked every corner of the pen. All present. Good.",
    "Shorty was caught in the vegetable bed. She has gone very still to avoid removal.",
    "Shorty scratched one patch of straw for six minutes. It was a very full patch.",
    "Shorty did the happy clucks. Somebody please ask her about her day.",
    "Shorty ate a bee. She does not recommend it. She may do it again.",
    "Shorty waited by the gate for you. She doesn't know how long. She can't tell time.",
    "Shorty bobbed her head so hard her whole back half joined in.",
    "Shorty found the crumb you dropped in March.",
    "Shorty stood in the doorway of the coop. Not in. Not out. Thinking.",
    "Shorty pecked your shoelace. No reason. Just checking.",
    "Shorty saw a cow. She has not been the same since.",
    "Shorty hid behind your legs from a tomato. It was a big tomato.",
    "Shorty tipped her water dish over. A message has been sent.",
    "Shorty fell asleep standing up. She denies this.",
    "Shorty got her hopes up. Again. She was right again.",
    "Shorty trotted past with something in her beak. Nobody saw what. It's gone now.",
    "Shorty put one foot on your shoe. That's it. That's the whole request.",
    "Shorty chased a leaf, caught the leaf, and didn't know what to do next.",
    "Shorty sang the egg song. For ten minutes. She was committed.",
    "Shorty had her back scratched in exactly the right place. Her tail agrees.",
    "Shorty is a good hen. This has been checked several times today.",
];

pub const LOSE_LINES: [&str; 12] = [
    "Shorty isn't cross. She's just going to look at you with one eye.",
    "It's okay. Shorty forgot what you were doing anyway.",
    "Shorty thinks you did great. Shorty also thinks gravel is food.",
    "So close! Shorty would like to try again. And a cricket.",
    "Shorty has seen worse. She once lost an argument with a sprinkler.",
    "No crickets this time. Shorty is being very brave about it.",
    "Shorty suggests her trick. Shorty always suggests her trick.",
    "The tomatoes win this round. THIS round.",
    "Shorty still loves you. It's sort of her whole thing.",
    "Out of moves, not out of hope.",
    "She did the dance. You held firm. She is dancing harder now.",
    "Shorty is not asking. Shorty is just standing here. Bobbing. At you.",
];

/// Shown on the very last level's win card instead of a headline.
pub const FINALE: &str = "That's every day Shorty had planned. If a chicken can get her hopes up, so can you. Good girl, Shorty.";

/// Finishing a chapter of the first day gets its own line on the win card.
const FIRST_DAY_DONE: [&str; 6] = [
    "The pen is in order. Three new scratch marks have been added. Shorty regrets nothing.",
    "Every egg is in the nest and has been sung about. Shorty knows things now.",
    "Shorty has been through the berry patch nine times. It was empty after the fourth. She is ready to go again.",
    "Shorty is 40% dust by weight. She has never felt cleaner.",
    "The garden has been crossed, tomatoes and all. Nobody is to mention how fast.",
    "That's a full day of being a very good hen. Shorty will sleep till sunrise. Then she's doing all of it again.",
];

/// After the first day the same six places come round again and again, so
/// each has a handful of lines to take turns with.
const PLACE_DONE: [[&str; 6]; 6] = [
    [
        "The pen is in order. For now. Shorty will check again in ten minutes.",
        "Every blade of grass has been inspected and signed off.",
        "The crickets have been warned. The crickets did not listen.",
        "The trick has been done eleven times. It gets better every time.",
        "Shorty has walked the fence line. The fence is still there.",
        "Outside has been thoroughly enjoyed. It will be again, starting now.",
    ],
    [
        "Every nest box has been tried. Shorty chose the first one.",
        "The straw has been rearranged to her exact requirements.",
        "Shorty has announced the egg. The whole street has been informed.",
        "The eggs are collected. Shorty has asked for a receipt.",
        "Everything worth scratching has been scratched. The report is long.",
        "Breakfast is over. Shorty has sat down to protest this.",
    ],
    [
        "Shorty is out of the berry patch. Most of the berry patch came with her.",
        "The low branches are bare. Nobody saw anything.",
        "Shorty is purple to the knees. She considers this an upgrade.",
        "The sparrows have filed a complaint. Shorty has filed a counter-complaint.",
        "One more berry, she said, forty berries ago.",
        "There were going to be pies. There are not going to be pies.",
    ],
    [
        "The dust has been shared out evenly among everyone nearby.",
        "Shorty has been brushed off. The brush lost.",
        "Under the dust there was more dust. Under that, a hen.",
        "Shorty was clean for nearly four minutes. Then she found the good spot.",
        "Shorty doesn't see what the fuss is. Shorty can't see much: there's dust.",
        "A hose has been mentioned. Shorty has left the area.",
    ],
    [
        "Every tomato has been cleared away. Shorty supervised from the far end.",
        "The garden is safe again. Shorty would like the credit and none of the details.",
        "Shorty helped. From a distance. Morally.",
        "The tomato bed is officially fine. Unofficially, she's watching it.",
        "Not one tomato touched her. That was the plan and it worked.",
        "Nothing in the garden is red any more. Shorty has let her feathers down.",
    ],
    [
        "The pen is quiet. Shorty clucked at the dusk until it finished.",
        "The crickets are singing. Shorty is making a list.",
        "Shorty is asleep, feet going. She's catching one.",
        "Up onto the roost, one small sigh, lights out. See you at dawn. Early dawn.",
        "Shorty has the best spot on the roost. It was not a discussion.",
        "Another day done. Shorty rates it thirteen out of ten.",
    ],
];

/// The line on the win card for finishing a chapter.
pub fn chapter_done(chapter: usize) -> &'static str {
    match FIRST_DAY_DONE.get(chapter) {
        Some(line) => line,
        None => {
            let lines = &PLACE_DONE[CHAPTERS[chapter.min(CHAPTERS.len() - 1)].place.index()];
            lines[day_of(chapter) % lines.len()]
        }
    }
}
