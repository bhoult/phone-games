//! Level definitions and the per-level session (moves, goals, feather rating).

use crate::board::*;

/// Piece kinds, in atlas order.
pub const CRICKET: u8 = 0;
pub const BLUEBERRY: u8 = 1;
pub const STRAWBERRY: u8 = 2;
pub const BANANA: u8 = 3;
pub const BREAD: u8 = 4;
pub const RASPBERRY: u8 = 5;
pub const BLACKBERRY: u8 = 6;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Goal {
    /// Reach this score.
    Score(u32),
    /// Clear this many pieces of a kind.
    Kind(u8, u32),
    /// Have a bath in every dust patch.
    Dust,
    /// Walk this many eggs down to the bottom.
    Eggs(u32),
    /// Knock away every tomato.
    Tomatoes,
}

/// How generous the move budgets are. The player picks; the goals, boards
/// and rules are the same on all three.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Default)]
pub enum Difficulty {
    Easy,
    #[default]
    Normal,
    Hard,
}

impl Difficulty {
    pub const ALL: [Difficulty; 3] = [Difficulty::Easy, Difficulty::Normal, Difficulty::Hard];

    pub fn index(self) -> usize {
        self as usize
    }

    pub fn from_index(i: usize) -> Difficulty {
        Difficulty::ALL[i.min(2)]
    }

    pub fn easier(self) -> Option<Difficulty> {
        self.index().checked_sub(1).map(Difficulty::from_index)
    }
}

#[derive(Clone, Copy)]
pub struct LevelDef {
    pub title: &'static str,
    /// One line for the level card: teaches the new thing, or is just a joke.
    pub tip: &'static str,
    /// Move budget on Easy, Normal and Hard. Written by `tools/apply_tune.py`.
    pub moves: [u32; 3],
    /// Piece kinds in play.
    pub kinds: &'static [u8],
    pub goals: &'static [Goal],
    pub rows: [&'static str; ROWS],
    /// Score needed for two and three feathers (finishing at all earns one).
    pub feathers: [u32; 2],
}

pub use crate::chapters::{Chapter, Place, CHAPTERS, CHAPTER_LEN};

use Goal::*;

const K4: &[u8] = &[CRICKET, BLUEBERRY, STRAWBERRY, BANANA];
const K5: &[u8] = &[CRICKET, BLUEBERRY, STRAWBERRY, BANANA, BREAD];
const K5_RASP: &[u8] = &[CRICKET, BLUEBERRY, STRAWBERRY, BREAD, RASPBERRY];
const K5_GARDEN: &[u8] = &[CRICKET, BLUEBERRY, BANANA, BREAD, RASPBERRY];
const K5_BLACK: &[u8] = &[CRICKET, BLUEBERRY, STRAWBERRY, BREAD, BLACKBERRY];
const K5_PATCH: &[u8] = &[CRICKET, BLUEBERRY, BREAD, RASPBERRY, BLACKBERRY];
const K6: &[u8] = &[CRICKET, BLUEBERRY, STRAWBERRY, BANANA, BREAD, RASPBERRY];

/// The first day: the levels drawn by hand.
pub const HAND_MADE: usize = 36;

/// Every level. The first [`HAND_MADE`] are the ones below; the rest were
/// designed by `examples/mklevels.rs` and live in `later.rs`.
pub static LEVELS: [LevelDef; HAND_MADE + crate::later::COUNT] = all_levels();

const fn all_levels() -> [LevelDef; HAND_MADE + crate::later::COUNT] {
    let mut out = [HAND[0]; HAND_MADE + crate::later::COUNT];
    let mut i = 0;
    while i < HAND_MADE {
        out[i] = HAND[i];
        i += 1;
    }
    while i < out.len() {
        out[i] = crate::later::LATER[i - HAND_MADE];
        i += 1;
    }
    out
}

/// How many chapters there are. The last one may be short.
pub fn chapter_count() -> usize {
    LEVELS.len().div_ceil(CHAPTER_LEN)
}

/// The levels of a chapter.
pub fn chapter_levels(chapter: usize) -> std::ops::Range<usize> {
    chapter * CHAPTER_LEN..((chapter + 1) * CHAPTER_LEN).min(LEVELS.len())
}

/// Where a level takes place.
pub fn place_of(level: usize) -> Place {
    CHAPTERS[(level / CHAPTER_LEN).min(CHAPTERS.len() - 1)].place
}

const HAND: [LevelDef; HAND_MADE] = [
    // ---- The Pen: learning the ropes --------------------------------------
    LevelDef {
        title: "Good Morning, Shorty",
        tip: "Swipe to line up 3 of a kind.",
        moves: [34, 26, 15],
        kinds: K4,
        goals: &[Score(8500)],
        rows: [
            "       ",
            "       ",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            "       ",
        ],
        feathers: [12800, 16200],
    },
    LevelDef {
        title: "Cricket? CRICKET!",
        tip: "Shorty needs crickets. She has always needed crickets.",
        moves: [42, 36, 17],
        kinds: K4,
        goals: &[Kind(CRICKET, 120)],
        rows: [
            "       ",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            "       ",
        ],
        feathers: [23400, 30300],
    },
    LevelDef {
        title: "The Cricket Chase",
        tip: "Match 4 in a line and Shorty gives CHASE.",
        moves: [35, 27, 18],
        kinds: K4,
        goals: &[Score(16000)],
        rows: [
            "       ",
            " ..... ",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            " ..... ",
            "       ",
        ],
        feathers: [20400, 23900],
    },
    LevelDef {
        title: "Berry Inspection",
        tip: "Any berry is a good berry. Shorty checked. Twice.",
        moves: [33, 29, 17],
        kinds: K5,
        goals: &[Kind(BLUEBERRY, 52), Kind(STRAWBERRY, 40)],
        rows: [
            "       ",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
        ],
        feathers: [9600, 12100],
    },
    LevelDef {
        title: "The Big Bawk",
        tip: "Match in an L or a T for a BIG BAWK.",
        moves: [36, 30, 19],
        kinds: K5,
        goals: &[Score(4600)],
        rows: [
            "   .   ",
            "  ...  ",
            " ..... ",
            ".......",
            ".......",
            ".......",
            " ..... ",
            "  ...  ",
            "   .   ",
        ],
        feathers: [7200, 8300],
    },
    LevelDef {
        title: "Golden Girl",
        tip: "Match 5 in a line for Golden Shorty. She gobbles EVERYTHING.",
        moves: [39, 36, 16],
        kinds: K5,
        goals: &[Kind(CRICKET, 62), Kind(BANANA, 62)],
        rows: [
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
        ],
        feathers: [13300, 15800],
    },
    // ---- The Coop: eggs --------------------------------------------------
    LevelDef {
        title: "Fresh Bread Smell",
        tip: "Bread! Shorty would like some. Immediately.",
        moves: [27, 22, 18],
        kinds: K5,
        goals: &[Kind(BREAD, 62)],
        rows: [
            "       ",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
        ],
        feathers: [9500, 12100],
    },
    LevelDef {
        title: "Egg Run",
        tip: "Walk the eggs down to the bottom of the board.",
        moves: [35, 26, 19],
        kinds: K5,
        goals: &[Eggs(4)],
        rows: [
            "       ",
            ".o...o.",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            "       ",
        ],
        feathers: [8200, 11000],
    },
    LevelDef {
        title: "Purple Beak",
        tip: "Blackberries turn a white hen purple. She considers it worth it.",
        moves: [26, 21, 17],
        kinds: K5_BLACK,
        goals: &[Kind(CRICKET, 52), Kind(BLACKBERRY, 52)],
        rows: [
            ".......",
            ".......",
            " ..... ",
            " ..... ",
            " ..... ",
            " ..... ",
            " ..... ",
            ".......",
            ".......",
        ],
        feathers: [8300, 10800],
    },
    LevelDef {
        title: "Scratch and Peck",
        tip: "Every inch of straw has something in it. Shorty checks all of it.",
        moves: [31, 23, 18],
        kinds: K5_RASP,
        goals: &[Score(4500)],
        rows: [
            "       ",
            "..   ..",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            "..   ..",
            "       ",
        ],
        feathers: [6000, 7200],
    },
    LevelDef {
        title: "Egg Song",
        tip: "More eggs arrive from the top as you deliver them.",
        moves: [41, 25, 19],
        kinds: K5_RASP,
        goals: &[Eggs(5)],
        rows: [
            "..o.o..",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            "       ",
        ],
        feathers: [10200, 13700],
    },
    LevelDef {
        title: "A Very Full Basket",
        tip: "Blueberries found. Bread accounted for. Strawberries... already gone.",
        moves: [28, 20, 15],
        kinds: K5,
        goals: &[Kind(BLUEBERRY, 66), Kind(BREAD, 66), Kind(STRAWBERRY, 66)],
        rows: [
            " ..... ",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            " ..... ",
        ],
        feathers: [11200, 14200],
    },
    // ---- The Berry Patch: blackberries, and a great many of them ------------------------
    LevelDef {
        title: "Berry Season",
        tip: "Shorty does not pick berries. Shorty IS the picking.",
        moves: [28, 24, 19],
        kinds: K5_PATCH,
        goals: &[Kind(BLACKBERRY, 50)],
        rows: [
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            "..   ..",
            ".     .",
            "       ",
        ],
        feathers: [7000, 8900],
    },
    LevelDef {
        title: "Any Berry Will Do",
        tip: "Blue ones. Black ones. Red ones. She isn't fussy. She is thorough.",
        moves: [26, 20, 17],
        kinds: K5_PATCH,
        goals: &[Kind(BLACKBERRY, 60), Kind(CRICKET, 60)],
        rows: [
            "       ",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
        ],
        feathers: [9500, 12200],
    },
    LevelDef {
        title: "The Low Branches",
        tip: "The best berries are just out of reach. She has a jump for that.",
        moves: [33, 27, 21],
        kinds: K5_PATCH,
        goals: &[Score(5000)],
        rows: [
            ".......",
            ".......",
            ".......",
            "..   ..",
            "..   ..",
            ".......",
            ".......",
            ".......",
            "       ",
        ],
        feathers: [6700, 8000],
    },
    LevelDef {
        title: "Under the Bushes",
        tip: "Somebody laid these out here. Nobody is saying who.",
        moves: [34, 22, 16],
        kinds: K5_RASP,
        goals: &[Eggs(4)],
        rows: [
            " .o.o. ",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            " ..... ",
            "       ",
        ],
        feathers: [8200, 10700],
    },
    LevelDef {
        title: "That's Not a Berry",
        tip: "It's a cricket. In the berry patch. Best day there has ever been.",
        moves: [29, 22, 18],
        kinds: K5_PATCH,
        goals: &[Kind(BLACKBERRY, 56), Score(6000)],
        rows: [
            ".......",
            ".......",
            " ..... ",
            " ..... ",
            " ..... ",
            " ..... ",
            ".......",
            ".......",
            "       ",
        ],
        feathers: [8000, 9700],
    },
    LevelDef {
        title: "The Last Raspberry",
        tip: "There is always one more at the back of the bush. Always.",
        moves: [28, 21, 18],
        kinds: K5_PATCH,
        goals: &[Kind(BLACKBERRY, 50), Kind(CRICKET, 50), Kind(RASPBERRY, 50)],
        rows: [
            ".......",
            ".......",
            ". ... .",
            ". ... .",
            ".......",
            ".......",
            ".......",
            ".......",
            "       ",
        ],
        feathers: [7700, 9600],
    },
    // ---- Spa Day: dust -------------------------------------------------------
    LevelDef {
        title: "Spa Day",
        tip: "Match on top of a dust patch and Shorty has a bath in it.",
        moves: [23, 17, 13],
        kinds: K5,
        goals: &[Dust, Score(5500)],
        rows: [
            "       ",
            ".......",
            "ddddddd",
            "ddddddd",
            "ddddddd",
            "ddddddd",
            "ddddddd",
            ".......",
            "       ",
        ],
        feathers: [7300, 8900],
    },
    LevelDef {
        title: "The Deep Treatment",
        tip: "Deep dust takes two baths. Shorty is fine with that.",
        moves: [25, 18, 14],
        kinds: K5,
        goals: &[Dust],
        rows: [
            "D..d..D",
            ".D...D.",
            "..D.D..",
            "d..D..d",
            "..D.D..",
            ".D...D.",
            "D..d..D",
            "ddddddd",
            "       ",
        ],
        feathers: [8900, 11800],
    },
    LevelDef {
        title: "Fluff and Shake",
        tip: "Dig in. Flap. Roll. Shake. Repeat until gorgeous.",
        moves: [30, 21, 16],
        kinds: K5_RASP,
        goals: &[Dust],
        rows: [
            "       ",
            "DD...DD",
            "Dd...dD",
            "...d...",
            "..ddd..",
            "...d...",
            "Dd...dD",
            "DD...DD",
            "       ",
        ],
        feathers: [7900, 10300],
    },
    LevelDef {
        title: "Do Not Disturb",
        tip: "Shorty loves a dirt bath. She would not thank you for a water one.",
        moves: [25, 20, 16],
        kinds: K5_RASP,
        goals: &[Dust, Kind(RASPBERRY, 56)],
        rows: [
            "  ...  ",
            " ..... ",
            ".DdddD.",
            ".d...d.",
            ".d...d.",
            ".d...d.",
            ".DdddD.",
            " ..... ",
            "  ...  ",
        ],
        feathers: [8700, 11100],
    },
    LevelDef {
        title: "Full Body Treatment",
        tip: "The whole pen is a spa if you have the right attitude.",
        moves: [26, 17, 13],
        kinds: K5_RASP,
        goals: &[Dust],
        rows: [
            "ddddddd",
            "ddddddd",
            "ddddddd",
            "ddddddd",
            "ddddddd",
            "ddddddd",
            "ddddddd",
            "DDDDDDD",
            "DDDDDDD",
        ],
        feathers: [12100, 15700],
    },
    LevelDef {
        title: "Dust Angel",
        tip: "Somewhere inside this cloud is a white hen. Probably.",
        moves: [32, 19, 14],
        kinds: K5_RASP,
        goals: &[Dust, Eggs(4)],
        rows: [
            "..o.o..",
            ".......",
            ".DDDDD.",
            ".DDDDD.",
            ".DDDDD.",
            ".ddddd.",
            ".......",
            ".......",
            "       ",
        ],
        feathers: [10100, 13300],
    },
    // ---- The Garden: tomatoes ------------------------------------------------------
    LevelDef {
        title: "The Tomato Incident",
        tip: "Match next to a tomato to knock it away. Ones on the vine take two.",
        moves: [20, 15, 12],
        kinds: K5_GARDEN,
        goals: &[Tomatoes, Score(4500)],
        rows: [
            ".......",
            ".......",
            ".......",
            ".ttttt.",
            ".TTTTT.",
            ".ttttt.",
            ".......",
            ".......",
            ".......",
        ],
        feathers: [6600, 8800],
    },
    LevelDef {
        title: "Banana Break",
        tip: "A banana is nothing like a tomato. That is its best quality.",
        moves: [27, 21, 17],
        kinds: K5_GARDEN,
        goals: &[Kind(BANANA, 80)],
        rows: [
            ".......",
            ".......",
            ".......",
            "t.....t",
            ".......",
            ".......",
            "tt...tt",
            ".......",
            ".......",
        ],
        feathers: [12400, 15400],
    },
    LevelDef {
        title: "Is It Looking at Me?",
        tip: "Shorty was afraid of tomatoes. She had her reasons.",
        moves: [24, 18, 14],
        kinds: K5_GARDEN,
        goals: &[Tomatoes, Kind(RASPBERRY, 54)],
        rows: [
            ".......",
            ".......",
            ".T.T.T.",
            ".......",
            "T.TTT.T",
            ".......",
            ".T.T.T.",
            ".......",
            ".......",
        ],
        feathers: [9000, 11800],
    },
    LevelDef {
        title: "Tomato: The Reckoning",
        tip: "They just sit there. Being red. It's the sitting she doesn't trust.",
        moves: [30, 21, 16],
        kinds: K5_GARDEN,
        goals: &[Tomatoes, Score(10500)],
        rows: [
            ".......",
            ".......",
            "ttttttt",
            ".......",
            ".......",
            ".......",
            "TtTtTtT",
            ".......",
            ".......",
        ],
        feathers: [12700, 14800],
    },
    LevelDef {
        title: "Behind the Watering Can",
        tip: "Everything a hen could want is back here. And no tomatoes.",
        moves: [35, 23, 17],
        kinds: K5_GARDEN,
        goals: &[Eggs(4)],
        rows: [
            ".o.o.o.",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            "ttttttt",
            "TTTTTTT",
        ],
        feathers: [10600, 14400],
    },
    LevelDef {
        title: "Not Near the Tomatoes",
        tip: "She was never scared. She was standing over here on purpose.",
        moves: [25, 18, 15],
        kinds: K5_GARDEN,
        goals: &[Tomatoes, Kind(BANANA, 62), Kind(RASPBERRY, 62)],
        rows: [
            " ..... ",
            ".......",
            "..T.T..",
            ".......",
            "T.....T",
            ".......",
            "..T.T..",
            ".......",
            " ..... ",
        ],
        feathers: [10300, 12900],
    },
    // ---- Bedtime: all six kinds --------------------------------------------
    LevelDef {
        title: "Cricket Song",
        tip: "The crickets sing at night. Shorty listens. Shorty makes plans.",
        moves: [35, 27, 21],
        kinds: K6,
        goals: &[Score(6500)],
        rows: [
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
        ],
        feathers: [8100, 9400],
    },
    LevelDef {
        title: "Midnight Snack",
        tip: "The back door opened. Shorty was asleep. She is dancing now.",
        moves: [41, 29, 21],
        kinds: K6,
        goals: &[Eggs(3)],
        rows: [
            "       ",
            "o..o..o",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            "       ",
        ],
        feathers: [5600, 7000],
    },
    LevelDef {
        title: "Counting Berries",
        tip: "Some count sheep. Shorty counts strawberries. Then blueberries.",
        moves: [31, 25, 21],
        kinds: K6,
        goals: &[Kind(STRAWBERRY, 36), Kind(BLUEBERRY, 36)],
        rows: [
            "  ...  ",
            " ..... ",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            " ..... ",
            "  ...  ",
        ],
        feathers: [5400, 6900],
    },
    LevelDef {
        title: "Dusty Midnight",
        tip: "One more dust bath before bed. A hen should look her best.",
        moves: [41, 28, 21],
        kinds: K6,
        goals: &[Dust],
        rows: [
            ".......",
            "DDDDDDD",
            "DDDDDDD",
            "DDDDDDD",
            "DDDDDDD",
            "DDDDDDD",
            "DDDDDDD",
            ".......",
            "       ",
        ],
        feathers: [8800, 10700],
    },
    LevelDef {
        title: "One More Trick",
        tip: "It's bedtime, which is the best time for her trick.",
        moves: [35, 22, 16],
        kinds: K6,
        goals: &[Tomatoes, Dust],
        rows: [
            ".......",
            ".T.T.T.",
            ".......",
            "DDDDDDD",
            ".......",
            ".T.T.T.",
            ".......",
            "DDDDDDD",
            ".......",
        ],
        feathers: [6500, 8300],
    },
    LevelDef {
        title: "Best Hen",
        tip: "A full day of being a very good hen. One last job.",
        moves: [41, 26, 20],
        kinds: K6,
        goals: &[Kind(CRICKET, 34), Kind(BLUEBERRY, 34), Kind(BANANA, 34), Eggs(3)],
        rows: [
            "..o.o..",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
            ".......",
        ],
        feathers: [7100, 9100],
    },
];

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum GoalIcon {
    Score,
    Kind(u8),
    Dust,
    Egg,
    Tomato,
}

#[derive(Clone, Copy, Debug)]
pub struct GoalItem {
    pub icon: GoalIcon,
    pub have: u32,
    pub need: u32,
}

impl GoalItem {
    pub fn done(&self) -> bool {
        self.have >= self.need
    }
    pub fn left(&self) -> u32 {
        self.need.saturating_sub(self.have)
    }
}

/// One attempt at one level.
#[derive(Clone)]
pub struct Session {
    pub level: usize,
    def: &'static LevelDef,
    pub board: Board,
    pub moves_left: u32,
    dust_total: u32,
    tomato_total: u32,
    bonus_planted: u32,
    danced: bool,
}

/// Most leftover moves that turn into power pieces at the end of a level.
/// Any beyond that are paid out as points, so the finale stays short.
pub const BONUS_PLANTS: u32 = 10;
pub const PTS_SPARE_MOVE: u32 = 150;

/// The cricket dance. Run out of moves when the level is nearly done and
/// Shorty dances at you until you give her a few more. Once per attempt.
pub const DANCE_MOVES: u32 = 3;
/// It only works on a near miss (see [`Session::nearly_done`]): this much of
/// each score or collecting goal has to be done already.
pub const DANCE_FROM: f32 = 0.85;

impl Session {
    /// A fresh attempt at Normal difficulty.
    pub fn new(level: usize, seed: u64) -> Session {
        Session::with(level, seed, Difficulty::Normal)
    }

    pub fn with(level: usize, seed: u64, difficulty: Difficulty) -> Session {
        let def = &LEVELS[level];
        Session::of(def, level, seed, def.moves[difficulty.index()])
    }

    /// An attempt at any level definition, with any move budget. `level` is
    /// only a label here: this is how the level designer tries out levels
    /// that are not in [`LEVELS`] yet.
    pub fn of(def: &'static LevelDef, level: usize, seed: u64, moves: u32) -> Session {
        let mut board = Board::from_rows(&def.rows, def.kinds, seed);
        let eggs_wanted: u32 = def
            .goals
            .iter()
            .map(|g| if let Goal::Eggs(n) = g { *n } else { 0 })
            .sum();
        board.eggs_queued = eggs_wanted.saturating_sub(board.eggs_on_board());
        board.eggs_cap = board.eggs_on_board().max(2);
        Session {
            level,
            def,
            dust_total: board.dust_left(),
            tomato_total: board.tomatoes_left(),
            board,
            moves_left: moves,
            bonus_planted: 0,
            danced: false,
        }
    }

    pub fn def(&self) -> &'static LevelDef {
        self.def
    }

    /// The player's move. Spends a move only if the swap does something.
    pub fn swap(&mut self, a: Pos, b: Pos) -> bool {
        if self.moves_left == 0 || !self.board.swap(a, b) {
            return false;
        }
        self.moves_left -= 1;
        true
    }

    pub fn goals(&self) -> Vec<GoalItem> {
        let t = &self.board.tally;
        self.def()
            .goals
            .iter()
            .map(|g| match *g {
                Goal::Score(n) => GoalItem { icon: GoalIcon::Score, have: self.board.score, need: n },
                Goal::Kind(k, n) => GoalItem { icon: GoalIcon::Kind(k), have: t.kinds[k as usize], need: n },
                Goal::Dust => GoalItem { icon: GoalIcon::Dust, have: t.dust, need: self.dust_total },
                Goal::Eggs(n) => GoalItem { icon: GoalIcon::Egg, have: t.eggs, need: n },
                Goal::Tomatoes => GoalItem { icon: GoalIcon::Tomato, have: t.tomatoes, need: self.tomato_total },
            })
            .collect()
    }

    pub fn won(&self) -> bool {
        self.goals().iter().all(|g| g.done())
    }

    pub fn lost(&self) -> bool {
        self.moves_left == 0 && !self.won()
    }

    /// Whether the cricket dance would work right now. A full hope meter
    /// comes first: that is free, and Shorty would rather do her trick than ask.
    pub fn can_dance(&self) -> bool {
        !self.danced && self.lost() && !self.board.hopes_up() && self.nearly_done()
    }

    /// Close enough to finishing that a few more moves could do it. Every
    /// goal has to be within reach: nearly all the points or pieces, or only
    /// a handful of dust patches, tomatoes or eggs still to go.
    pub fn nearly_done(&self) -> bool {
        self.goals().iter().all(|g| match g.icon {
            GoalIcon::Score | GoalIcon::Kind(_) => g.have as f32 >= DANCE_FROM * g.need as f32,
            GoalIcon::Dust => g.left() <= 3,
            GoalIcon::Tomato => g.left() <= 2,
            GoalIcon::Egg => g.left() <= 1,
        })
    }

    /// The cricket dance: a few more moves, once. Returns whether it worked.
    pub fn dance(&mut self) -> bool {
        if !self.can_dance() {
            return false;
        }
        self.danced = true;
        self.moves_left += DANCE_MOVES;
        true
    }

    pub fn danced(&self) -> bool {
        self.danced
    }

    /// 1 to 3 feathers for a finished level, from the final score.
    pub fn feathers(&self) -> u8 {
        let [two, three] = self.def().feathers;
        match self.board.score {
            s if s >= three => 3,
            s if s >= two => 2,
            _ => 1,
        }
    }

    /// End-of-level bonus: spends one leftover move on a power piece.
    pub fn plant_bonus(&mut self) -> Option<Morph> {
        if self.moves_left == 0 || self.bonus_planted >= BONUS_PLANTS {
            return None;
        }
        let m = self.board.plant_bonus()?;
        self.moves_left -= 1;
        self.bonus_planted += 1;
        Some(m)
    }

    /// Pays out any moves still left once planting is done. Returns the points.
    pub fn cash_in_moves(&mut self) -> u32 {
        let pts = self.moves_left * PTS_SPARE_MOVE;
        self.board.score += pts;
        self.moves_left = 0;
        pts
    }

    /// Plays out the whole end-of-level bonus at once (simulation only).
    pub fn finish_bonus(&mut self) {
        while self.plant_bonus().is_some() {}
        self.cash_in_moves();
        while self.board.fire_powers() {
            self.board.settle();
        }
    }
}
