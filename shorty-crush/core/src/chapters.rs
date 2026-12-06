//! The chapters: six levels each, one after another down the map.
//!
//! The first six are Shorty's first day and were built by hand. After that
//! every day goes the same way (her pen, the coop, the berry patch, a dust
//! bath, the garden, bed), so each later chapter is a new name on one of
//! those six places. The very last chapter is a short one: bedtime.

/// Where a chapter happens. Decides its backdrop, its colours and which
/// obstacles its levels lean on.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Place {
    Pen,
    Coop,
    Patch,
    Spa,
    Garden,
    Night,
}

impl Place {
    pub const ALL: [Place; 6] = [Place::Pen, Place::Coop, Place::Patch, Place::Spa, Place::Garden, Place::Night];

    pub const fn index(self) -> usize {
        self as usize
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Chapter {
    pub name: &'static str,
    pub place: Place,
}

pub const CHAPTER_LEN: usize = 6;
/// Chapters in a day: one for each place.
pub const DAY_LEN: usize = 6;

const FIRST_DAY: [&str; 6] = ["The Pen", "The Coop", "The Berry Patch", "Spa Day", "The Garden", "Bedtime"];

// One name per later day, for each place. Keep them under about 22
// characters: they have to fit on the ribbon across the chapter banner.
const PEN: [&str; 28] = [
    "The Front of the Pen",
    "The Scratching Spot",
    "Sprinkler Avoidance",
    "The Fence Line",
    "The Sunny Corner",
    "Cricket Country",
    "The Compost Heap",
    "Under the Bridge",
    "The Water Dish",
    "Lawnmower Day",
    "The Feed Scoop",
    "The Clover Patch",
    "Gate Watch",
    "The Back Door Opens",
    "The Shady Side",
    "Leaf Pile Season",
    "The Top of the Box",
    "The Whole Pen (Hers)",
    "Grasshopper Weather",
    "The Windy Day",
    "Dandelion Patrol",
    "The Wheelbarrow",
    "Worm After Rain",
    "The Apple Tree",
    "Cheerios on the Step",
    "The Corner Post",
    "The Lap",
    "The Whole Pen, Again",
];

const COOP: [&str; 28] = [
    "The Nest Boxes",
    "Fresh Straw Day",
    "The Ramp",
    "Egg Song Practice",
    "The Feed Bin",
    "The Top Perch",
    "Morning Collection",
    "The Hay Bale",
    "Spring Cleaning",
    "The Favourite Box",
    "Double Yolker",
    "The Pop Hole",
    "The Egg Basket",
    "Rainy Day In",
    "The Rafters",
    "New Bedding",
    "The Second-Best Box",
    "The Grain Scoop",
    "Pine Shavings",
    "The Window Ledge",
    "Breakfast Rush",
    "The Squeaky Lid",
    "Straw Inspection",
    "The Oyster Shell",
    "Egg Count",
    "The Long Lie-In",
    "The Warm Corner",
    "A Dozen and One",
];

const PATCH: [&str; 28] = [
    "Blueberry Row",
    "The Raspberry Canes",
    "Bramble Corner",
    "Strawberry Bed",
    "The Low Branches",
    "Windfall",
    "Mulberry Shade",
    "The Picking Basket",
    "Under the Net",
    "Ripe Today",
    "The Back Row",
    "Purple Beak Season",
    "Jam Day",
    "The Dropped Ones",
    "Berry Thief",
    "The Tall Bush",
    "Second Flush",
    "The Wild Patch",
    "Hedgerow",
    "Morning Dew",
    "The Last of Summer",
    "Blackberry Arch",
    "The Good Bush",
    "Elderberry Lane",
    "Thorns (Worth It)",
    "One for the Basket",
    "Picnic Crusts",
    "Every Berry There Is",
];

const SPA: [&str; 28] = [
    "The Good Dust",
    "Deep Clean",
    "The Hollow",
    "Under the Sunflowers",
    "Dry Spell",
    "The Fluffing",
    "Sand Delivery",
    "The Warm Patch",
    "Wood Ash Day",
    "Full Treatment",
    "The Long Soak",
    "Dust Cloud Rising",
    "The Shake-Off",
    "Waiting for It to Dry",
    "Second Hollow",
    "The Flowerbed (Oops)",
    "Members Only",
    "The Sunny Spell",
    "Exfoliation",
    "The Loose Earth",
    "Under the Porch",
    "Fresh Diggings",
    "The Garden Bed (Hers)",
    "Afternoon Appointment",
    "Mud? No Thank You",
    "The Deluxe Package",
    "Spa Weekend",
    "Not Getting Up",
];

const GARDEN: [&str; 27] = [
    "The Tomato Row",
    "Cherry Tomatoes",
    "The Greenhouse Door",
    "Staking Day",
    "The Red Ones",
    "Beefsteak Corner",
    "The Vine Has Eyes",
    "Harvest Basket",
    "The Windowsill",
    "Green Ones Too",
    "Salad Day",
    "The Raised Bed",
    "One Rolled Off",
    "Sauce Season",
    "The Compost Tomatoes",
    "Too Many Tomatoes",
    "The Garden Gate",
    "Heirloom Trouble",
    "The Trellis",
    "Somebody Left a Bowl",
    "Roma Row",
    "The Kitchen Step",
    "Ketchup (Suspicious)",
    "The Wheelbarrow Load",
    "A Tomato Too Far",
    "The Bean Row (Safe)",
    "The Last Tomato",
];

const NIGHT: [&str; 27] = [
    "Dusk",
    "Up on the Roost",
    "Cricket Song",
    "Full Moon",
    "The Porch Light",
    "Fireflies",
    "One Eye Open",
    "Fluffed Up",
    "Stargazing",
    "The Late Snack",
    "Warm Night",
    "The Moth",
    "Lights Out",
    "The Long Twilight",
    "Summer Evening",
    "The Quiet Pen",
    "Moonlit Dust",
    "Shooting Stars",
    "The Night Cricket",
    "Dreaming of Berries",
    "Second Wind",
    "The Back Door, Late",
    "Harvest Moon",
    "Counting Crickets",
    "The Cool Side",
    "Midsummer Night",
    "Before Dawn",
];

/// The short last chapter.
const FINALE: &str = "Bedtime, For Real";

/// Whole later days, then one more that stops after the dust bath and goes to bed.
const FULL_DAYS: usize = 27;
pub const CHAPTER_COUNT: usize = DAY_LEN + FULL_DAYS * DAY_LEN + 5;

pub static CHAPTERS: [Chapter; CHAPTER_COUNT] = build();

const fn build() -> [Chapter; CHAPTER_COUNT] {
    let mut out = [Chapter { name: "", place: Place::Pen }; CHAPTER_COUNT];
    let mut i = 0;
    while i < DAY_LEN {
        out[i] = Chapter { name: FIRST_DAY[i], place: Place::ALL[i] };
        i += 1;
    }
    let mut day = 0;
    while day <= FULL_DAYS {
        let at = DAY_LEN + day * DAY_LEN;
        out[at] = Chapter { name: PEN[day], place: Place::Pen };
        out[at + 1] = Chapter { name: COOP[day], place: Place::Coop };
        out[at + 2] = Chapter { name: PATCH[day], place: Place::Patch };
        out[at + 3] = Chapter { name: SPA[day], place: Place::Spa };
        if day < FULL_DAYS {
            out[at + 4] = Chapter { name: GARDEN[day], place: Place::Garden };
            out[at + 5] = Chapter { name: NIGHT[day], place: Place::Night };
        } else {
            out[at + 4] = Chapter { name: FINALE, place: Place::Night };
        }
        day += 1;
    }
    out
}

/// Which day of Shorty's life a chapter belongs to, counting from 1.
pub fn day_of(chapter: usize) -> usize {
    chapter / DAY_LEN + 1
}
