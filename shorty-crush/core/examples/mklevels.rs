//! Designs every level after the first day and writes them to `src/later.rs`.
//!
//!   cargo run -p shorty-core --release --example mklevels                    all 1000
//!   cargo run -p shorty-core --release --example mklevels 60 100 /tmp/x.rs   a quick look
//!
//! Nobody is going to draw a thousand boards by hand, so this does what the
//! hand-made levels went through, a thousand times over. For each level it:
//!
//! 1. picks what the level is about from its chapter's place (eggs at the
//!    coop, blackberries and gappy boards at the berry patch, dust on spa
//!    day, tomatoes in the garden, a bit of everything at night), then draws
//!    a board, obstacles and goals;
//! 2. plays it with the casual stand-in and scales the goals until the level
//!    takes about as many moves as it is meant to;
//! 3. throws the design away and draws another if it plays badly: needing
//!    reshuffles, swinging wildly from game to game, a goal that is only
//!    decoration, a board that can jam;
//! 4. tunes the Easy, Normal and Hard move budgets exactly as
//!    `tools/apply_tune.py` does for the hand-made levels.
//!
//! The result is ordinary level data in a source file. The game never runs
//! any of this.

use shorty_core::board::{Step, COLS, ROWS};
use shorty_core::bot::{self, BotCfg};
use shorty_core::level::*;
use shorty_core::tune::{self, par_map, pct, Tuned, LOTS};
use shorty_core::Rng;
use std::collections::{BTreeMap, HashSet};
use std::fmt::Write as _;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;

type Mask = [[bool; COLS]; ROWS];
type Grid = [[u8; COLS]; ROWS];

const MID: i32 = COLS as i32 / 2;

// ---- what a level is about ---------------------------------------------------

/// A second thing to do on a level that is mainly about an obstacle.
#[derive(Clone, Copy, PartialEq, Eq, Debug, PartialOrd, Ord)]
enum Extra {
    None,
    Score,
    Kind,
    Kinds2,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug, PartialOrd, Ord)]
enum Recipe {
    Score,
    Kinds(u8),
    KindScore,
    Dust(Extra),
    Tomatoes(Extra),
    Eggs(Extra),
    DustTomatoes,
    EggsDust,
}

impl Recipe {
    /// Roughly how much there is to think about. Chapters run simple to busy.
    fn weight(self) -> u32 {
        use Recipe::*;
        match self {
            Score | Kinds(1) => 1,
            Kinds(2) | KindScore | Dust(Extra::None) | Tomatoes(Extra::None) | Eggs(Extra::None) => 2,
            Kinds(_) | Dust(Extra::Score | Extra::Kind) | Tomatoes(Extra::Score | Extra::Kind) | Eggs(Extra::Score | Extra::Kind) => 3,
            _ => 4,
        }
    }

    fn has_eggs(self) -> bool {
        matches!(self, Recipe::Eggs(_) | Recipe::EggsDust)
    }
}

/// What each place serves, and how often.
fn menu(place: Place) -> &'static [(Recipe, u32)] {
    use Extra as X;
    use Recipe::*;
    match place {
        Place::Pen => &[(Kinds(1), 3), (Kinds(2), 4), (Kinds(3), 3), (KindScore, 3), (Score, 3), (Eggs(X::None), 1), (Dust(X::Score), 1), (Tomatoes(X::Kind), 1)],
        Place::Coop => &[(Eggs(X::None), 4), (Eggs(X::Kind), 4), (Eggs(X::Kinds2), 2), (Kinds(2), 3), (Kinds(3), 2), (Score, 2), (KindScore, 2), (EggsDust, 1), (Tomatoes(X::None), 1)],
        Place::Patch => &[(Kinds(1), 3), (Kinds(2), 4), (Kinds(3), 3), (KindScore, 3), (Score, 3), (Eggs(X::Kind), 2), (Dust(X::Kind), 1)],
        Place::Spa => &[(Dust(X::None), 4), (Dust(X::Score), 4), (Dust(X::Kind), 4), (Dust(X::Kinds2), 2), (EggsDust, 2), (DustTomatoes, 1), (Kinds(2), 1), (Score, 1)],
        Place::Garden => &[(Tomatoes(X::None), 4), (Tomatoes(X::Score), 4), (Tomatoes(X::Kind), 4), (Tomatoes(X::Kinds2), 2), (Eggs(X::None), 1), (Kinds(2), 2), (DustTomatoes, 1), (KindScore, 1)],
        Place::Night => &[(Kinds(3), 3), (Score, 2), (Dust(X::Kind), 2), (Tomatoes(X::Kind), 2), (Eggs(X::Kinds2), 2), (DustTomatoes, 3), (EggsDust, 2), (Kinds(2), 2), (Dust(X::None), 1), (Eggs(X::Kind), 2), (KindScore, 1)],
    }
}

/// The six recipes of a chapter: drawn from its place's menu, nothing more
/// than twice, simplest first.
fn chapter_plan(chapter: usize) -> Vec<Recipe> {
    let mut rng = Rng::new(0x5EED_C4A7 ^ (chapter as u64).wrapping_mul(0x9E37_79B9));
    let menu = menu(CHAPTERS[chapter].place);
    let total: u32 = menu.iter().map(|m| m.1).sum();
    let mut plan: Vec<Recipe> = Vec::new();
    while plan.len() < CHAPTER_LEN {
        let mut roll = rng.below(total);
        let pick = menu.iter().find(|m| if roll < m.1 { true } else { roll -= m.1; false }).unwrap().0;
        if plan.iter().filter(|&&r| r == pick).count() < 2 {
            plan.push(pick);
        }
    }
    let mut keyed: Vec<(u32, Recipe)> = plan.into_iter().map(|r| (r.weight() * 10 + rng.below(14), r)).collect();
    keyed.sort();
    let mut plan: Vec<Recipe> = keyed.into_iter().map(|k| k.1).collect();
    // the same thing twice in a row reads as a repeat: pull them apart
    for i in 1..plan.len() {
        if plan[i] == plan[i - 1] {
            if let Some(j) = (i + 1..plan.len()).find(|&j| plan[j] != plan[i]) {
                plan.swap(i, j);
            }
        }
    }
    plan
}

/// How many moves the casual stand-in should need. Chapters open with short
/// levels and close with long ones.
fn length(n: usize) -> u32 {
    let mut rng = Rng::new(0x1E46 + n as u64);
    [15, 17, 18, 19, 21, 23][n % CHAPTER_LEN] + rng.below(5)
}

// ---- boards ---------------------------------------------------------------------

fn block(top: usize, bottom: usize) -> Mask {
    let mut m = [[false; COLS]; ROWS];
    for (y, row) in m.iter_mut().enumerate() {
        if y >= top && y < ROWS - bottom {
            *row = [true; COLS];
        }
    }
    m
}

/// A board from how far each row is cut in from both sides.
fn profile(insets: [u8; ROWS]) -> Mask {
    let mut m = [[false; COLS]; ROWS];
    for y in 0..ROWS {
        let inset = insets[y] as usize;
        for x in inset..COLS.saturating_sub(inset) {
            m[y][x] = true;
        }
    }
    m
}

#[rustfmt::skip]
const PROFILES: [[u8; ROWS]; 20] = [
    [3, 2, 1, 0, 0, 0, 1, 2, 3], // diamond
    [2, 1, 0, 0, 0, 0, 0, 1, 2], // octagon
    [1, 0, 0, 0, 0, 0, 0, 0, 1], // rounded
    [0, 0, 1, 1, 2, 1, 1, 0, 0], // hourglass
    [1, 1, 0, 0, 0, 0, 0, 1, 1], // tabs
    [3, 2, 2, 1, 1, 0, 0, 0, 0], // pyramid
    [2, 2, 0, 0, 0, 0, 0, 2, 2], // plus
    [2, 2, 1, 1, 0, 0, 0, 0, 0], // steps
    [1, 0, 0, 1, 1, 1, 0, 0, 1], // dumbbell
    [0, 1, 0, 1, 0, 1, 0, 1, 0], // battlements
    [4, 1, 0, 0, 0, 0, 0, 1, 4], // short and rounded
    [2, 1, 0, 0, 0, 0, 0, 0, 0], // dome
    [0, 0, 0, 1, 2, 1, 0, 0, 0], // pinch
    [1, 0, 1, 0, 1, 0, 1, 0, 1], // saw
    [4, 0, 0, 1, 1, 1, 0, 0, 4], // short waist
    [3, 2, 1, 0, 0, 0, 0, 0, 0], // spire
    [2, 1, 1, 0, 0, 0, 1, 1, 2], // barrel
    [1, 1, 1, 0, 0, 0, 1, 1, 1], // wide middle
    [0, 0, 0, 1, 1, 1, 0, 0, 0], // waist
    [0, 0, 2, 2, 0, 2, 2, 0, 0], // windows
];

/// Holes in the middle of a board, as (column, rows below the first row).
#[rustfmt::skip]
const PONDS: [&[(usize, usize)]; 17] = [
    &[(2, 0), (3, 0), (4, 0), (2, 1), (3, 1), (4, 1)],
    &[(3, 0)],
    &[(3, 0), (2, 1), (3, 1), (4, 1), (3, 2)],
    &[(1, 0), (5, 0)],
    &[(1, 0), (5, 0), (1, 1), (5, 1)],
    &[(1, 0), (2, 0), (4, 0), (5, 0), (1, 1), (2, 1), (4, 1), (5, 1)],
    &[(3, 0), (3, 1), (3, 2)],
    &[(1, 0), (5, 0), (1, 3), (5, 3)],
    &[(2, 0), (3, 0), (4, 0)],
    &[(2, 0), (4, 0), (3, 1)],
    &[(3, 0), (3, 3)],
    &[(2, 0), (4, 0)],
    &[(2, 0), (4, 0), (2, 2), (4, 2)],
    &[(3, 0), (2, 1), (4, 1), (3, 2)],
    &[(1, 0), (2, 0), (4, 0), (5, 0)],
    &[(3, 0), (3, 1)],
    &[(2, 0), (3, 0), (4, 0), (3, 1)],
];

fn cells(m: &Mask) -> usize {
    m.iter().flatten().filter(|&&c| c).count()
}

fn column_height(m: &Mask, x: usize) -> usize {
    (0..ROWS).filter(|&y| m[y][x]).count()
}

fn rows_used(m: &Mask) -> (usize, usize) {
    let used: Vec<usize> = (0..ROWS).filter(|&y| m[y].iter().any(|&c| c)).collect();
    (used[0], *used.last().unwrap())
}

fn flip(m: Mask) -> Mask {
    let mut out = m;
    out.reverse();
    out
}

/// Somewhere a match-3 can actually be played. Eggs need tall columns: a
/// short one would hand them over for nothing.
fn fits(m: &Mask, tall: bool) -> bool {
    let heights: Vec<usize> = (0..COLS).map(|x| column_height(m, x)).collect();
    let widths: Vec<usize> = (0..ROWS).map(|y| m[y].iter().filter(|&&c| c).count()).collect();
    cells(m) >= 38
        && heights.iter().filter(|&&h| h > 0).count() >= 6
        && heights.iter().all(|&h| h == 0 || h >= if tall { 6 } else { 4 })
        && widths.iter().all(|&w| w == 0 || w >= 3)
        && widths.iter().filter(|&&w| w > 0).count() >= 6
        && (!tall || heights.iter().all(|&h| h > 0))
}

fn pond(rng: &mut Rng) -> Mask {
    let mut m = match rng.below(10) {
        0 | 1 | 2 => block(0, 0),
        3 => block(1, 0),
        4 => block(0, 1),
        5 => block(1, 1),
        6 => profile(PROFILES[2]),
        7 => profile(PROFILES[1]),
        8 => profile(PROFILES[4]),
        _ => profile(PROFILES[11]),
    };
    let holes = PONDS[rng.below(PONDS.len() as u32) as usize];
    let tall = holes.iter().map(|h| h.1).max().unwrap();
    let (top, bottom) = rows_used(&m);
    // not in the board's first or last row: that would just be a notch
    let room = (bottom - 1).saturating_sub(top + 1 + tall);
    let y0 = top + 1 + rng.below(room as u32 + 1) as usize;
    for &(x, dy) in holes {
        if y0 + dy < ROWS {
            m[y0 + dy][x] = false;
        }
    }
    m
}

fn corners(rng: &mut Rng) -> Mask {
    let k = 1 + rng.below(3) as usize;
    let which = rng.below(4);
    let mut insets = [0u8; ROWS];
    for r in 0..k {
        if which != 2 {
            insets[r] = (k - r) as u8;
        }
        if which != 3 {
            insets[ROWS - 1 - r] = (k - r) as u8;
        }
    }
    profile(insets)
}

fn notches(rng: &mut Rng) -> Mask {
    let mut m = block(rng.below(2) as usize, 0);
    let (rows, depth): (&[usize], usize) = match rng.below(6) {
        0 => (&[3, 4, 5], 1),
        1 => (&[2, 6], 1),
        2 => (&[1, 4, 7], 1),
        3 => (&[4], 2),
        4 => (&[2, 3, 5, 6], 1),
        _ => (&[3, 5], 2),
    };
    for &y in rows {
        for d in 0..depth {
            m[y][d] = false;
            m[y][COLS - 1 - d] = false;
        }
    }
    m
}

fn split(rng: &mut Rng) -> Mask {
    let mut m = block(0, 0);
    match rng.below(7) {
        0 => m[3 + rng.below(3) as usize] = [false; COLS],
        1 => {
            let y = 3 + rng.below(3) as usize;
            for x in 1..COLS - 1 {
                m[y][x] = false;
            }
        }
        2 => {
            for row in m.iter_mut().take(4) {
                row[3] = false;
            }
        }
        3 => {
            for row in m.iter_mut().skip(5) {
                row[3] = false;
            }
        }
        4 => {
            for row in m.iter_mut() {
                row[3] = false;
            }
        }
        5 => {
            for y in [2, 6] {
                for x in 2..=4 {
                    m[y][x] = false;
                }
            }
        }
        _ => {
            for y in 2..=6 {
                m[y][3] = false;
            }
        }
    }
    m
}

fn shape(place: Place, tall: bool, rng: &mut Rng) -> Mask {
    // the berry patch is where the bushes are: gaps in the middle of the board
    let ponds = if place == Place::Patch { 55 } else { 16 };
    for _ in 0..400 {
        let m = if rng.below(100) < ponds {
            pond(rng)
        } else {
            match rng.below(20) {
                0 | 1 => block(rng.below(3) as usize, rng.below(2) as usize),
                2..=10 => {
                    let m = profile(PROFILES[rng.below(PROFILES.len() as u32) as usize]);
                    if rng.chance(0.5) {
                        flip(m)
                    } else {
                        m
                    }
                }
                11..=13 => corners(rng),
                14..=16 => notches(rng),
                _ => split(rng),
            }
        };
        if fits(&m, tall) {
            return m;
        }
    }
    block(0, 0)
}

// ---- obstacles --------------------------------------------------------------------

/// A cell and how many layers of whatever goes on it.
type Spot = (usize, usize, u8);

fn every(m: &Mask, keep: impl Fn(usize, usize) -> bool) -> Vec<(usize, usize)> {
    let mut out = Vec::new();
    for y in 0..ROWS {
        for x in 0..COLS {
            if m[y][x] && keep(x, y) {
                out.push((x, y));
            }
        }
    }
    out
}

fn on(m: &Mask, x: i32, y: i32) -> bool {
    x >= 0 && y >= 0 && (x as usize) < COLS && (y as usize) < ROWS && m[y as usize][x as usize]
}

fn dx(x: usize) -> i32 {
    (x as i32 - MID).abs()
}

fn dust_layout(m: &Mask, rng: &mut Rng) -> Vec<Spot> {
    let (top, bottom) = rows_used(m);
    let cy = ((top + bottom) / 2) as i32;
    let dy = |y: usize| (y as i32 - cy).abs();
    let span = bottom - top + 1;
    let mut where_: Vec<(usize, usize)> = Vec::new();
    for _ in 0..60 {
        let run = 3 + rng.below(4) as usize;
        let from = top + rng.below((span.saturating_sub(run) + 1) as u32) as usize;
        let k = 2 + rng.below(3) as usize;
        let odd = rng.below(2) as usize;
        let p = rng.range(0.25, 0.5);
        where_ = match rng.below(15) {
            0 => every(m, |_, y| y >= from && y < from + run),
            1 => every(m, |_, _| true),
            2 => every(m, |x, y| [(0, 1), (0, -1), (1, 0), (-1, 0)].iter().any(|&(a, b)| !on(m, x as i32 + a, y as i32 + b))),
            3 => every(m, |x, y| dx(x) <= 1 + odd as i32 && y >= from && y < from + run),
            4 => every(m, |x, y| (x + y) % 2 == odd),
            5 => every(m, |x, y| (dx(x) - dy(y)).abs() <= odd as i32),
            6 => every(m, |x, _| dx(x) >= 3 - odd as i32),
            7 => every(m, |x, _| dx(x) <= odd as i32),
            8 => every(m, |_, y| y + k > bottom),
            9 => {
                let mut picked = Vec::new();
                for y in top..=bottom {
                    for x in 0..=MID as usize {
                        if rng.chance(p) {
                            picked.push((x, y));
                            picked.push((COLS - 1 - x, y));
                        }
                    }
                }
                every(m, |x, y| picked.contains(&(x, y)))
            }
            10 => every(m, |_, y| (y - top) % 2 == odd),
            11 => every(m, |x, y| dx(x) >= 4 - k as i32 && (y < top + k - 1 || y + k - 1 > bottom)),
            12 => every(m, |_, y| y < top + k),
            13 => every(m, |x, y| dx(x) + dy(y) <= k as i32),
            _ => every(m, |x, y| dx(x).max(dy(y)) == 2),
        };
        if (8..=54).contains(&where_.len()) {
            break;
        }
    }
    let is_dust = |x: i32, y: i32| x >= 0 && y >= 0 && where_.contains(&(x as usize, y as usize));
    let style = rng.below(100);
    let few = where_.len() <= 28;
    where_
        .iter()
        .map(|&(x, y)| {
            let (xi, yi) = (x as i32, y as i32);
            let deep = match style {
                0..=39 => false,
                40..=54 => few,
                55..=74 => is_dust(xi - 1, yi) && is_dust(xi + 1, yi) && is_dust(xi, yi - 1) && is_dust(xi, yi + 1),
                75..=89 => y as i32 > cy,
                _ => (x + y) % 2 == 0,
            };
            (x, y, 1 + deep as u8)
        })
        .collect()
}

fn tomato_layout(m: &Mask, rng: &mut Rng, most: usize) -> Vec<Spot> {
    let (top, bottom) = rows_used(m);
    let cy = ((top + bottom) / 2) as i32;
    let mut where_: Vec<(usize, usize)> = Vec::new();
    for _ in 0..80 {
        // never in the board's first row: nothing could get past to open them
        let y0 = top + 1 + rng.below((bottom - top) as u32) as usize;
        let pairs = 2 + rng.below(4);
        where_ = match rng.below(12) {
            0 => every(m, |x, y| y == y0 && x % 2 == 1),
            1 => every(m, |x, y| y == y0 && x % 2 == 0),
            2 => every(m, |x, y| y == y0 && dx(x) <= 2),
            3 => every(m, |x, y| (y == y0 || y == y0 + 2) && dx(x) <= 1),
            4 => {
                let mut picked = Vec::new();
                for _ in 0..pairs {
                    let (x, y) = (rng.below(MID as u32 + 1) as usize, top + 1 + rng.below((bottom - top) as u32) as usize);
                    picked.push((x, y));
                    picked.push((COLS - 1 - x, y));
                }
                every(m, |x, y| picked.contains(&(x, y)))
            }
            5 => every(m, |x, y| y == bottom || (y + 1 == bottom && x % 2 == 0 && pairs > 3)),
            6 => every(m, |x, y| (y == y0 || y == y0 + 1) && dx(x) <= 1),
            7 => every(m, |x, y| dx(x) + (y as i32 - cy).abs() == 2),
            8 => every(m, |x, y| dx(x) == 2 && y >= y0 && y <= y0 + 2),
            9 => every(m, |x, y| (y == y0 && x % 2 == 1) || (y == y0 + 2 && x % 2 == 0)),
            10 => every(m, |x, y| y as i32 == y0 as i32 + 3 - dx(x)),
            _ => every(m, |x, y| dx(x) == 3 && y >= y0 && y <= y0 + 3),
        };
        if (3..=most).contains(&where_.len()) {
            break;
        }
    }
    if !(3..=most).contains(&where_.len()) {
        where_ = every(m, |x, y| y == bottom && x % 2 == 1);
    }
    let style = rng.below(100);
    let few = where_.len() <= 8;
    where_
        .iter()
        .map(|&(x, y)| {
            let on_vine = match style {
                0..=44 => false,
                45..=64 => few,
                65..=84 => x % 2 == 0,
                _ => dx(x) <= 1,
            };
            (x, y, 1 + on_vine as u8)
        })
        .collect()
}

/// Eggs waiting at the top of some columns. Returns how many.
fn place_eggs(grid: &mut Grid, m: &Mask, rng: &mut Rng) -> u32 {
    const SETS: [&[usize]; 7] = [&[1, 5], &[2, 4], &[0, 6], &[1, 3, 5], &[0, 3, 6], &[3], &[2, 3, 4]];
    let set = SETS[rng.below(SETS.len() as u32) as usize];
    let mut placed = 0;
    for &x in set {
        if let Some(y) = (0..ROWS).find(|&y| m[y][x]) {
            grid[y][x] = b'o';
            placed += 1;
        }
    }
    placed
}

fn put(grid: &mut Grid, spots: &[Spot], one: u8, two: u8) {
    for &(x, y, layers) in spots {
        if grid[y][x] == b'.' {
            grid[y][x] = if layers >= 2 { two } else { one };
        }
    }
}

// ---- pieces and goals ---------------------------------------------------------------

fn palette(place: Place, rng: &mut Rng, finale: bool) -> Vec<u8> {
    let roll = if finale { 0 } else { rng.below(100) };
    let size = match place {
        Place::Night => {
            if roll < 65 {
                6
            } else {
                5
            }
        }
        // four kinds is a cascade party: an occasional treat, not a habit
        _ => match roll {
            0..=5 => 4,
            6..=81 => 5,
            _ => 6,
        },
    };
    // every place has its regulars
    let regulars: &[u8] = match place {
        Place::Pen => &[CRICKET, BLUEBERRY],
        Place::Coop => &[BREAD],
        Place::Patch => &[BLACKBERRY],
        Place::Garden => &[BANANA, RASPBERRY],
        _ => &[],
    };
    // strawberries stay out of the tomato garden: two round red things is one too many
    let mut rest: Vec<u8> = (0..shorty_core::KINDS as u8).filter(|k| !regulars.contains(k) && !(place == Place::Garden && *k == STRAWBERRY)).collect();
    rng.shuffle(&mut rest);
    let mut kinds = regulars.to_vec();
    kinds.extend(rest.into_iter().take(size - regulars.len()));
    kinds.sort();
    kinds
}

/// Which kinds a level asks for: the place's favourites first.
fn goal_kinds(place: Place, kinds: &[u8], rng: &mut Rng, n: usize) -> Vec<u8> {
    let favourites: &[u8] = match place {
        Place::Pen => &[CRICKET, BLUEBERRY, STRAWBERRY],
        Place::Coop => &[BREAD, CRICKET, BANANA],
        Place::Patch => &[BLACKBERRY, RASPBERRY, BLUEBERRY],
        Place::Garden => &[BANANA, RASPBERRY, BREAD],
        _ => &[],
    };
    let mut first: Vec<u8> = favourites.iter().copied().filter(|k| kinds.contains(k)).collect();
    let mut rest: Vec<u8> = kinds.iter().copied().filter(|k| !first.contains(k)).collect();
    // the place's own thing is usually asked for first
    if rng.chance(0.45) {
        rng.shuffle(&mut first);
    } else if first.len() > 1 {
        rng.shuffle(&mut first[1..]);
    }
    rng.shuffle(&mut rest);
    first.extend(rest);
    first.truncate(n);
    first
}

/// Nobody wants to be asked for 340 bananas. A goal that would have to be
/// bigger than this to fill the level leaves it short, and the design is
/// thrown away for that instead.
const MOST_PIECES: f32 = 150.0;
const MOST_POINTS: f32 = 20_000.0;

fn nice_kind(x: f32) -> u32 {
    let x = x.clamp(8.0, MOST_PIECES);
    if x < 40.0 {
        (x / 2.0).round() as u32 * 2
    } else {
        (x / 5.0).round() as u32 * 5
    }
}

fn nice_score(x: f32) -> u32 {
    let x = x.clamp(1500.0, MOST_POINTS);
    if x < 4000.0 {
        (x / 250.0).round() as u32 * 250
    } else {
        (x / 500.0).round() as u32 * 500
    }
}

fn counted(g: &Goal) -> bool {
    matches!(g, Goal::Score(_) | Goal::Kind(..))
}

#[derive(Clone)]
struct Design {
    kinds: Vec<u8>,
    goals: Vec<Goal>,
    grid: Grid,
    recipe: Recipe,
}

/// One attempt at designing level `n` (counting from 0). The same `n` and
/// `variant` always give the same design.
fn design(n: usize, variant: u32, plain: bool, finale: bool) -> Design {
    let place = place_at(n);
    let mut rng = Rng::new(0x00D0_6000 + n as u64 * 1_000_003 + variant as u64 * 7_919);
    let recipe = if plain {
        Recipe::Kinds(2)
    } else if finale {
        // the very last level: one last job, like the last level of day one
        Recipe::Eggs(Extra::Kinds2)
    } else {
        chapter_plan(n / CHAPTER_LEN)[n % CHAPTER_LEN]
    };
    let mask = if finale {
        block(0, 0)
    } else if plain {
        // boards that always play well; more than one, so that two fallbacks
        // near each other need not look alike
        match rng.below(6) {
            0 => block(0, 0),
            1 => block(1, 0),
            2 => block(0, 1),
            3 => profile(PROFILES[2]),
            4 => profile([1, 0, 0, 0, 0, 0, 0, 0, 0]),
            _ => profile([0, 0, 0, 0, 0, 0, 0, 0, 1]),
        }
    } else {
        shape(place, recipe.has_eggs(), &mut rng)
    };
    let kinds = palette(place, &mut rng, finale);
    let mut grid = [[b' '; COLS]; ROWS];
    for y in 0..ROWS {
        for x in 0..COLS {
            if mask[y][x] {
                grid[y][x] = b'.';
            }
        }
    }
    let want = length(n) as f32;
    let score = || Goal::Score(nice_score(260.0 * want));
    let kind = |k: u8, share: f32| Goal::Kind(k, nice_kind(2.6 * want * share));
    let mut goals: Vec<Goal> = Vec::new();
    let extra = |goals: &mut Vec<Goal>, rng: &mut Rng, e: Extra| match e {
        Extra::None => {}
        Extra::Score => goals.push(score()),
        Extra::Kind => goals.push(kind(goal_kinds(place, &kinds, rng, 1)[0], 1.0)),
        Extra::Kinds2 => goals.extend(goal_kinds(place, &kinds, rng, 2).into_iter().map(|k| kind(k, 0.8))),
    };
    match recipe {
        Recipe::Score => goals.push(score()),
        Recipe::Kinds(k) => {
            let share = [1.0, 0.8, 0.7][k as usize - 1];
            goals.extend(goal_kinds(place, &kinds, &mut rng, k as usize).into_iter().map(|k| kind(k, share)));
        }
        Recipe::KindScore => {
            goals.push(kind(goal_kinds(place, &kinds, &mut rng, 1)[0], 1.0));
            goals.push(score());
        }
        Recipe::Dust(e) => {
            put(&mut grid, &dust_layout(&mask, &mut rng), b'd', b'D');
            goals.push(Goal::Dust);
            extra(&mut goals, &mut rng, e);
        }
        Recipe::Tomatoes(e) => {
            put(&mut grid, &tomato_layout(&mask, &mut rng, 14), b't', b'T');
            goals.push(Goal::Tomatoes);
            extra(&mut goals, &mut rng, e);
        }
        Recipe::Eggs(e) => {
            let waiting = place_eggs(&mut grid, &mask, &mut rng);
            let more = if e == Extra::None { 1 + rng.below(3) } else { rng.below(2) };
            goals.push(Goal::Eggs((waiting + more).clamp(3, 6)));
            extra(&mut goals, &mut rng, e);
        }
        Recipe::DustTomatoes => {
            put(&mut grid, &tomato_layout(&mask, &mut rng, 8), b't', b'T');
            put(&mut grid, &dust_layout(&mask, &mut rng), b'd', b'D');
            goals.push(Goal::Tomatoes);
            goals.push(Goal::Dust);
        }
        Recipe::EggsDust => {
            let waiting = place_eggs(&mut grid, &mask, &mut rng);
            put(&mut grid, &dust_layout(&mask, &mut rng), b'd', b'D');
            goals.push(Goal::Dust);
            goals.push(Goal::Eggs((waiting + rng.below(2)).clamp(3, 5)));
        }
    }
    Design { kinds, goals, grid, recipe }
}

fn place_at(n: usize) -> Place {
    CHAPTERS[n / CHAPTER_LEN].place
}

fn row_text(row: &[u8; COLS]) -> String {
    row.iter().map(|&b| b as char).collect()
}

/// The stand-ins play `&'static` level data, so a design being tried out is
/// simply never freed. This is a tool that runs once and exits.
fn leak(d: &Design) -> &'static LevelDef {
    let rows: [&'static str; ROWS] = std::array::from_fn(|y| &*Box::leak(row_text(&d.grid[y]).into_boxed_str()));
    Box::leak(Box::new(LevelDef {
        title: "",
        tip: "",
        moves: [LOTS; 3],
        kinds: Box::leak(d.kinds.clone().into_boxed_slice()),
        goals: Box::leak(d.goals.clone().into_boxed_slice()),
        rows,
        feathers: [0, 1],
    }))
}

// ---- trying a design out ---------------------------------------------------------------

/// One casual game with moves to spare, noting when each goal was finished.
struct Trace {
    won: bool,
    moves: u32,
    done: Vec<u32>,
    shuffles: u32,
}

fn trace(def: &'static LevelDef, seed: u64) -> Trace {
    let cfg = BotCfg::CASUAL;
    let mut s = Session::of(def, 0, seed, LOTS);
    let mut rng = Rng::new(seed ^ 0xB07);
    let mut done: Vec<Option<u32>> = vec![None; def.goals.len()];
    let count = |steps: &[Step]| steps.iter().filter(|s| matches!(s, Step::Shuffle(_))).count() as u32;
    let mut shuffles = count(&s.board.settle());
    let mut moves = 0;
    loop {
        for (i, g) in s.goals().iter().enumerate() {
            if g.done() && done[i].is_none() {
                done[i] = Some(moves);
            }
        }
        if s.won() || s.moves_left == 0 {
            break;
        }
        if s.board.hopes_up() {
            s.board.trick();
            shuffles += count(&s.board.settle());
            continue;
        }
        let Some(m) = bot::choose(&s, &mut rng, &cfg) else { break };
        s.swap(m.a, m.b);
        moves += 1;
        shuffles += count(&s.board.settle());
    }
    Trace { won: s.won(), moves, done: done.into_iter().map(|d| d.unwrap_or(LOTS)).collect(), shuffles }
}

struct Measured {
    win: f32,
    shuffles: f32,
    /// Moves to finish: 25th, 50th, 75th and 90th percentile.
    t: [u32; 4],
    /// When each goal is typically finished.
    done: Vec<u32>,
}

fn measure(d: &Design, seed: u64, games: u64) -> Measured {
    let def = leak(d);
    let traces: Vec<Trace> = (0..games).map(|s| trace(def, seed.wrapping_add(s * 13 + 1))).collect();
    let sorted = |f: &dyn Fn(&Trace) -> u32| {
        let mut v: Vec<u32> = traces.iter().map(f).collect();
        v.sort();
        v
    };
    let total = sorted(&|t| if t.won { t.moves } else { LOTS });
    Measured {
        win: traces.iter().filter(|t| t.won).count() as f32 / games as f32,
        shuffles: traces.iter().map(|t| t.shuffles).sum::<u32>() as f32 / games as f32,
        t: [pct(&total, 0.25), pct(&total, 0.5), pct(&total, 0.75), pct(&total, 0.9)],
        done: (0..d.goals.len()).map(|i| pct(&sorted(&|t| t.done[i]), 0.5)).collect(),
    }
}

/// Scales the counted goals (points, pieces of a kind) until the level takes
/// about `want` moves, or, where an obstacle sets the pace, until they come
/// in a little before the obstacle does.
fn calibrate(d: &mut Design, want: u32, seed: u64) {
    let counted_goals = d.goals.iter().filter(|g| counted(g)).count();
    if counted_goals == 0 {
        return;
    }
    for _ in 0..7 {
        let m = measure(d, seed, 64);
        let pace = d.goals.iter().zip(&m.done).filter(|(g, _)| !counted(g)).map(|(_, &t)| t).max().unwrap_or(0) as f32;
        let aim = if pace >= want as f32 * 0.9 { pace * 0.9 } else { want as f32 * [1.0, 0.94, 0.9][counted_goals.min(3) - 1] };
        let mut settled = true;
        for (g, &t) in d.goals.iter_mut().zip(&m.done) {
            let r = (aim / t.max(1) as f32).clamp(0.55, 1.8);
            let before = *g;
            match g {
                Goal::Score(n) => *n = nice_score(*n as f32 * r),
                Goal::Kind(_, n) => *n = nice_kind(*n as f32 * r),
                _ => continue,
            }
            if (r - 1.0).abs() > 0.06 && *g != before {
                settled = false;
            }
        }
        if settled {
            break;
        }
    }
}

/// Why a design is not worth keeping, if it isn't.
fn fault(d: &Design, m: &Measured, want: u32) -> Option<&'static str> {
    let t50 = m.t[1] as f32;
    let paced_by_goals = d.goals.iter().all(counted);
    if m.win < 0.985 {
        return Some("can jam");
    }
    if m.shuffles > 0.10 {
        return Some("needs reshuffles");
    }
    if !(12..=30).contains(&m.t[1]) {
        return Some("too short or too long");
    }
    if paced_by_goals && (t50 - want as f32).abs() > 3.0 {
        return Some("missed its length");
    }
    // eggs are luckier than everything else: allow them a wider spread
    let spread = if d.recipe.has_eggs() { 1.52 } else { 1.42 };
    if m.t[2] as f32 > t50 * spread + 0.5 {
        return Some("swings too much");
    }
    if m.t[3] as f32 > t50 * 1.9 {
        return Some("long tail");
    }
    for (g, &t) in d.goals.iter().zip(&m.done) {
        // finished long before the level is: decoration, not a goal
        if (t as f32) < t50 * if counted(g) { 0.45 } else { 0.3 } {
            return Some("a goal is only decoration");
        }
    }
    None
}

struct Made {
    design: Design,
    tuned: Tuned,
    /// Designs drawn, counting the one that was kept.
    tries: u32,
    /// Whether it took so many that this is the plain fallback.
    plain: bool,
    t50: u32,
}

static FAULTS: Mutex<BTreeMap<&'static str, u32>> = Mutex::new(BTreeMap::new());

fn make(n: usize, games: u64, from: u32, finale: bool) -> Made {
    let want = length(n);
    for variant in from.. {
        let seed = 0xCA11_0000 + n as u64 * 977 + variant as u64 * 131;
        // After enough failed attempts, stop being clever: a full board and
        // two kinds to collect always plays well.
        let plain = variant >= from + 14;
        let mut d = design(n, variant, plain, finale);
        calibrate(&mut d, want, seed);
        let m = measure(&d, seed ^ 0x55AA, 160);
        let last_resort = variant >= from + 40;
        if let Some(why) = fault(&d, &m, want) {
            *FAULTS.lock().unwrap().entry(why).or_default() += 1;
            if !last_resort {
                continue;
            }
        }
        let tuned = tune::tune_level(leak(&d), n, games);
        // a Hard that is over in a blink, or an Easy that is a slog
        if (tuned.moves[2] < 9 || tuned.moves[0] > 60) && !last_resort {
            *FAULTS.lock().unwrap().entry("budget out of range").or_default() += 1;
            continue;
        }
        return Made { design: d, tuned, tries: variant + 1, plain, t50: m.t[1] };
    }
    unreachable!()
}

// ---- words ------------------------------------------------------------------------------

/// What a level is about, for naming it.
#[derive(Clone, Copy, PartialEq, Eq, Debug, PartialOrd, Ord)]
enum Subject {
    Kind(u8),
    Dust,
    Tomato,
    Egg,
    Shorty,
}

fn subject(d: &Design, rng: &mut Rng) -> Subject {
    let of = |g: &Goal| match *g {
        Goal::Kind(k, _) => Subject::Kind(k),
        Goal::Dust => Subject::Dust,
        Goal::Tomatoes => Subject::Tomato,
        Goal::Eggs(_) => Subject::Egg,
        Goal::Score(_) => Subject::Shorty,
    };
    // usually the first goal, sometimes one of the others
    if d.goals.len() > 1 && rng.chance(0.35) {
        of(&d.goals[1 + rng.below(d.goals.len() as u32 - 1) as usize])
    } else {
        of(&d.goals[0])
    }
}

/// Singular and plural.
fn things(s: Subject) -> &'static [(&'static str, &'static str)] {
    match s {
        Subject::Kind(CRICKET) => &[("Cricket", "Crickets"), ("Juicy Bug", "Juicy Bugs"), ("Hopper", "Hoppers"), ("Sly Cricket", "Sly Crickets"), ("Bug", "Bugs")],
        Subject::Kind(BLUEBERRY) => &[("Blueberry", "Blueberries"), ("Blue One", "Blue Ones"), ("Berry", "Berries"), ("Round One", "Round Ones")],
        Subject::Kind(STRAWBERRY) => &[("Strawberry", "Strawberries"), ("Red Berry", "Red Berries"), ("Ripe One", "Ripe Ones"), ("Berry Top", "Berry Tops")],
        Subject::Kind(BANANA) => &[("Banana", "Bananas"), ("Peel", "Peels"), ("Banana Slice", "Banana Slices"), ("Yellow One", "Yellow Ones")],
        Subject::Kind(BREAD) => &[("Crust", "Crusts"), ("Bread", "Bread"), ("Crumb", "Crumbs"), ("Slice", "Slices"), ("Toast", "Toast")],
        Subject::Kind(BLACKBERRY) => &[("Blackberry", "Blackberries"), ("Bramble", "Brambles"), ("Purple One", "Purple Ones"), ("Dark Berry", "Dark Berries")],
        Subject::Kind(_) => &[("Raspberry", "Raspberries"), ("Pink Berry", "Pink Berries"), ("Soft One", "Soft Ones"), ("Razz", "Razzes")],
        Subject::Dust => &[("Dust Bath", "Dust Baths"), ("Spa Day", "Spa Days"), ("Hollow", "Hollows"), ("Dust Cloud", "Dust Clouds"), ("Wallow", "Wallows"), ("Fluff", "Fluffs"), ("Dirt Bath", "Dirt Baths"), ("Shake-Off", "Shake-Offs")],
        Subject::Tomato => &[("Tomato", "Tomatoes"), ("Red Menace", "Red Menaces"), ("Beefsteak", "Beefsteaks"), ("Vine", "Vines"), ("Red Thing", "Red Things"), ("Roma", "Romas"), ("Salad", "Salads")],
        Subject::Egg => &[("Egg", "Eggs"), ("Fresh Egg", "Fresh Eggs"), ("Nest Egg", "Nest Eggs"), ("Warm Egg", "Warm Eggs"), ("White Egg", "White Eggs"), ("Egg Song", "Egg Songs")],
        Subject::Shorty => &[("Nap", "Naps"), ("Snack", "Snacks"), ("Trick", "Tricks"), ("Lap Sit", "Lap Sits"), ("Happy Cluck", "Happy Clucks"), ("Head Bob", "Head Bobs"), ("Cluck", "Clucks"), ("Scratch", "Scratches")],
    }
}

/// `{s}` is the singular, `{p}` the plural.
const TITLES: [&str; 40] = [
    "Operation: {s}",
    "The {s} Situation",
    "{s} Emergency",
    "Suspicious {s}",
    "The Great {s} Chase",
    "Return of the {s}",
    "{s} O'Clock",
    "Unauthorised {s}",
    "Too Many {p}",
    "No {s} Left Behind",
    "One More {s}",
    "{s} Inspector",
    "A Short History of {p}",
    "{s} Appreciation Hour",
    "All {p} Are Mine",
    "The {s} Did It",
    "Regarding the {s}",
    "{s} Patrol",
    "Just One {s}",
    "{p}, Probably",
    "Not Without My {s}",
    "{s} Protocol",
    "The {s} Problem",
    "Extra {p}",
    "{s}: The Sequel",
    "A {s} Too Far",
    "The {s} Question",
    "{p} Everywhere",
    "Where Is the {s}",
    "Midnight {s}",
    "The {s} Incident",
    "{s} Season",
    "Dances With {p}",
    "{s} Diplomacy",
    "The {s} Heist",
    "Emergency {s}",
    "{s} Day",
    "The Forbidden {s}",
    "Advanced {s} Studies",
    "{s} Management",
];

fn tips(s: Subject) -> &'static [&'static str] {
    match s {
        Subject::Kind(CRICKET) => &[
            "The cricket is life. This is not a metaphor.",
            "Shorty has one cricket. She would like all of the crickets.",
            "It hopped. That's cricket for 'chase me'.",
            "Drop one and she runs it down. She always did.",
            "Somewhere a cricket is not inside Shorty. Fix this.",
            "A hen hunting a cricket is not a hen to stand in front of.",
            "She can hear one land in the grass from across the pen.",
            "It's winter. There are no crickets. She is dancing anyway.",
        ],
        Subject::Kind(BLUEBERRY) => &[
            "Blueberries roll. Shorty is faster than they are.",
            "One blueberry is a snack. A handful is an event.",
            "She would spot a blueberry in a bucket of gravel.",
            "They stain. On a white hen it shows. She does not mind.",
            "Blueberries first. Everything else can wait its turn.",
            "It rolled under the nesting box. This is now an emergency.",
            "Nobody taught her to catch them. She worked it out.",
            "The bowl was full a moment ago. Shorty has no comment.",
        ],
        Subject::Kind(STRAWBERRY) => &[
            "A strawberry is red. So is a tomato. Shorty can tell. Always.",
            "The green top is for holding. The rest is for Shorty.",
            "Any berry is a good berry. This one is very good.",
            "She eats the middle first. There is a method.",
            "Ripe ones go quickly. So does Shorty.",
            "A strawberry lasts about four pecks.",
            "The patch had more of these yesterday. Odd.",
            "Red, sweet, and not a tomato. Perfect.",
        ],
        Subject::Kind(BANANA) => &[
            "Bananas don't hop and can't roll far. Shorty approves.",
            "Somebody peels it. Shorty handles the rest.",
            "A banana is soft. No chasing needed. Dignified.",
            "It was your banana. It is a shared banana now.",
            "She knows the sound of a peel from inside the coop.",
            "Yellow means go.",
            "One slice at a time. She is a lady.",
            "The peel is not the good part. She checked that too.",
        ],
        Subject::Kind(BREAD) => &[
            "Bread is not a berry. Shorty has made an exception.",
            "The crust is the best part. So is the middle.",
            "Tear it small or she runs off with the whole slice.",
            "She heard the bread bag. She was asleep. She's here.",
            "Crumbs are just bread that's easier to carry.",
            "A crust thrown is a crust caught.",
            "Somebody's sandwich is one corner short.",
            "Stale is fine. Stale is still bread.",
        ],
        Subject::Kind(BLACKBERRY) => &[
            "It's a good blackberry. It might be the best blackberry.",
            "The bush has thorns. The bush also has blackberries. Worth it.",
            "Purple beak, purple chest, no regrets.",
            "She found it, so it's hers. Berry law.",
            "The low ones are gone. Somebody jumps.",
            "Any berry. But especially this berry.",
            "They were going to be jam. They are going to be Shorty.",
            "One for the basket, one for the hen. Mostly for the hen.",
        ],
        Subject::Kind(_) => &[
            "Raspberries are hollow. That's where the joy goes.",
            "They fall apart in the beak. No complaints.",
            "This one's her favourite. They're all her favourite.",
            "A raspberry does not survive being looked at by a hen.",
            "Pink, soft and gone.",
            "She'll have the squashed ones too. She isn't proud.",
            "The canes are taller than Shorty. Not a problem.",
            "New berry smell lasts about nine seconds.",
        ],
        Subject::Dust => &[
            "Clean hens are just hens who haven't found the good dust.",
            "The dust was right there. What was she supposed to do?",
            "It isn't dirt. It's a spa.",
            "Flap it in, shake it out. That's the whole treatment.",
            "Deep dust takes two baths. Shorty booked both.",
            "She found the driest spot for a mile. It's a gift.",
            "On her side, one leg out, eyes shut. This is normal. This is bliss.",
            "Shake first. Apologise never.",
            "Do not rush a spa day.",
            "She dug the hollow herself. It fits exactly.",
        ],
        Subject::Tomato => &[
            "It's only a tomato. Shorty would like that on the record as untrue.",
            "Match beside a tomato and it's gone. She'll thank you from over there.",
            "Whatever the tomato did, Shorty isn't saying.",
            "Tomatoes on the vine take two hits. Shorty supplies moral support.",
            "It rolled. Toward her. On purpose.",
            "Crickets: yes. Berries: yes. Tomatoes: absolutely not.",
            "She is keeping an eye on it. Both eyes. From a distance.",
            "The garden is lovely, apart from the obvious.",
            "Somebody planted these. Shorty has questions.",
            "Brave is being scared of tomatoes and going to the garden anyway.",
        ],
        Subject::Egg => &[
            "Eggs go down. Walk them to the bottom of the board.",
            "She laid it somewhere clever. Nobody can remember where.",
            "An egg a day. Give or take. Mostly give.",
            "Clear what's underneath and the egg drops.",
            "The eggs always start at the top. Typical.",
            "She sang about this one for ten minutes.",
            "It was behind the feed bin the whole time.",
            "Gently. They're eggs.",
        ],
        Subject::Shorty => &[
            "No reason. Shorty just feels like doing her trick.",
            "Points are crickets you can't eat. Get them anyway.",
            "Big matches get her hopes up faster.",
            "Four in a line. You know what happens.",
            "Shorty believes in you. Shorty believes in everyone.",
            "She did her trick. Then again. Then again.",
            "The back door opened. Nobody can take it back now.",
            "Every day is the day there might be a cricket.",
            "Head's bobbing. Good things are about to happen.",
            "Shorty has a plan. The plan is hope.",
            "It's a perfectly normal day. Shorty is thrilled.",
            "If a chicken can get her hopes up, so can you.",
        ],
    }
}

// ---- writing it down --------------------------------------------------------------------------

const KIND_NAMES: [&str; 7] = ["CRICKET", "BLUEBERRY", "STRAWBERRY", "BANANA", "BREAD", "RASPBERRY", "BLACKBERRY"];

fn goal_text(g: &Goal) -> String {
    match *g {
        Goal::Score(n) => format!("Score({n})"),
        Goal::Kind(k, n) => format!("Kind({}, {n})", KIND_NAMES[k as usize]),
        Goal::Dust => "Dust".into(),
        Goal::Eggs(n) => format!("Eggs({n})"),
        Goal::Tomatoes => "Tomatoes".into(),
    }
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let count: usize = args.first().and_then(|s| s.parse().ok()).unwrap_or(1000);
    let games: u64 = args.get(1).and_then(|s| s.parse().ok()).unwrap_or(400);
    let out = args.get(2).cloned().unwrap_or_else(|| concat!(env!("CARGO_MANIFEST_DIR"), "/src/later.rs").to_string());
    assert!((HAND_MADE + count).div_ceil(CHAPTER_LEN) <= CHAPTERS.len(), "not enough chapters named for {count} more levels");
    let finale = |n: usize| count == 1000 && n + 1 == HAND_MADE + count;

    let progress = AtomicUsize::new(0);
    let step = |_: ()| {
        let done = progress.fetch_add(1, Ordering::Relaxed) + 1;
        if done % 50 == 0 {
            eprintln!("  {done} designed");
        }
    };
    let mut made: Vec<Made> = par_map(count, |j| {
        let m = make(HAND_MADE + j, games, 0, finale(HAND_MADE + j));
        step(());
        m
    });

    // The same board twice within a few levels reads as a repeat: redo the later one.
    for round in 0..30 {
        let repeats: Vec<usize> = (1..count).filter(|&j| (j.saturating_sub(4)..j).any(|k| made[k].design.grid == made[j].design.grid)).collect();
        if repeats.is_empty() {
            break;
        }
        eprintln!("  round {round}: {} levels repeat a recent board, redoing them", repeats.len());
        let redone = par_map(repeats.len(), |r| {
            let j = repeats[r];
            make(HAND_MADE + j, games, made[j].tries, finale(HAND_MADE + j))
        });
        for (j, m) in repeats.into_iter().zip(redone) {
            made[j] = m;
        }
    }

    // Names and one-liners: no title twice, and no one-liner again until the
    // others on its subject have had their turn.
    let mut used: HashSet<String> = LEVELS.iter().take(HAND_MADE).map(|l| l.title.to_string()).collect();
    let mut tip_turn: BTreeMap<Subject, usize> = BTreeMap::new();
    let mut words: Vec<(String, &'static str)> = Vec::new();
    for (j, m) in made.iter().enumerate() {
        let n = HAND_MADE + j;
        let mut rng = Rng::new(0x7171 + n as u64 * 31);
        let about = subject(&m.design, &mut rng);
        let (title, tip) = if j == 0 {
            ("Good Morning. Again.".to_string(), "Shorty slept all night. She is ready to do all of it again.")
        } else if finale(n) {
            ("Goodnight, Shorty".to_string(), "One last job, then up onto the roost. She has earned it.")
        } else {
            let title = loop {
                let (s, p) = rng.pick(things(about));
                let t = rng.pick(&TITLES).replace("{s}", s).replace("{p}", p);
                if t.chars().count() <= 24 && !used.contains(&t) {
                    break t;
                }
            };
            let pool = tips(about);
            let turn = tip_turn.entry(about).or_default();
            let has = |ch: u8| m.design.grid.iter().flatten().any(|&b| b == ch);
            let tip = loop {
                // a stride that visits every line before repeating any
                let tip = pool[(*turn * 3 + 1) % pool.len()];
                *turn += 1;
                // the two that explain a rule only where the rule applies
                if (tip.starts_with("Deep dust") && !has(b'D')) || (tip.starts_with("Tomatoes on the vine") && !has(b'T')) {
                    continue;
                }
                break tip;
            };
            (title, tip)
        };
        used.insert(title.clone());
        words.push((title, tip));
    }

    let mut text = String::new();
    writeln!(text, "//! Levels {} to {}: every day after the first.", HAND_MADE + 1, HAND_MADE + count).unwrap();
    text.push_str(
        "//!\n\
         //! Written by `cargo run -p shorty-core --release --example mklevels`, which\n\
         //! designs each board, plays it a few hundred times and sizes its goals. Do\n\
         //! not edit the boards by hand: change the designer and run it again. The\n\
         //! move budgets and feather thresholds are kept up to date by\n\
         //! `tools/apply_tune.py`, the same as the hand-made levels'.\n\n\
         use crate::level::Goal::*;\n\
         use crate::level::{LevelDef, CRICKET, STRAWBERRY, BREAD, BANANA, BLUEBERRY, BLACKBERRY, RASPBERRY};\n\n",
    );
    writeln!(text, "pub const COUNT: usize = {count};\n").unwrap();
    text.push_str("#[rustfmt::skip]\npub(crate) const LATER: [LevelDef; COUNT] = [\n");
    for (m, (title, tip)) in made.iter().zip(&words) {
        let d = &m.design;
        let kinds: Vec<&str> = d.kinds.iter().map(|&k| KIND_NAMES[k as usize]).collect();
        let goals: Vec<String> = d.goals.iter().map(goal_text).collect();
        let rows: Vec<String> = d.grid.iter().map(|r| format!("{:?}", row_text(r))).collect();
        let [easy, normal, hard] = m.tuned.moves;
        let [two, three] = m.tuned.feathers;
        writeln!(
            text,
            "    LevelDef {{ title: {title:?}, tip: {tip:?}, moves: [{easy}, {normal}, {hard}], kinds: &[{}], goals: &[{}], rows: [{}], feathers: [{two}, {three}] }},",
            kinds.join(", "),
            goals.join(", "),
            rows.join(", "),
        )
        .unwrap();
    }
    text.push_str("];\n");
    std::fs::write(&out, text).expect("could not write the levels");

    // What came out.
    let mut recipes: BTreeMap<String, u32> = BTreeMap::new();
    let mut sizes = [0u32; 7];
    let mut shapes: HashSet<Vec<String>> = HashSet::new();
    let mut boards: HashSet<Grid> = HashSet::new();
    for m in &made {
        *recipes.entry(format!("{:?}", m.design.recipe)).or_default() += 1;
        sizes[m.design.kinds.len()] += 1;
        shapes.insert(m.design.grid.iter().map(|r| r.iter().map(|&b| if b == b' ' { ' ' } else { '.' }).collect()).collect());
        boards.insert(m.design.grid);
    }
    let tries: Vec<u32> = made.iter().map(|m| m.tries).collect();
    let mut t50: Vec<u32> = made.iter().map(|m| m.t50).collect();
    t50.sort();
    eprintln!("wrote {count} levels to {out}");
    eprintln!("  recipes: {recipes:?}");
    eprintln!("  kinds in play: 4 on {}, 5 on {}, 6 on {}", sizes[4], sizes[5], sizes[6]);
    eprintln!("  {} different board shapes, {} different boards counting obstacles", shapes.len(), boards.len());
    eprintln!(
        "  attempts per level: mean {:.1}, most {}, {} levels fell back to a plain board",
        tries.iter().sum::<u32>() as f32 / count as f32,
        tries.iter().max().unwrap(),
        made.iter().filter(|m| m.plain).count()
    );
    eprintln!("  thrown away because: {:?}", FAULTS.lock().unwrap());
    eprintln!("  moves the casual stand-in needs: {} to {}, median {}", t50[0], t50[count - 1], t50[count / 2]);
    for k in 0..3 {
        let mut b: Vec<u32> = made.iter().map(|m| m.tuned.moves[k]).collect();
        b.sort();
        eprintln!("  {:?} budgets: {} to {}, median {}", Difficulty::ALL[k], b[0], b[count - 1], b[count / 2]);
    }
}
