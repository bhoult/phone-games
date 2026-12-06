//! Shorty's scrapbook: her true story, one page at a time.
//!
//! A page opens after the first level, and then one more at the end of every
//! chapter until the book is full. New pages are shown on the way out of the
//! level that opened them; the whole book so far can be read again from the
//! title screen.
//!
//! Each page is a picture and a few lines. The pictures are not painted one
//! by one: they are staged from what the game already has (the six backdrops
//! in different light, Shorty herself in a mood) plus a handful of props.

use crate::fx::Fx;
use crate::gfx::*;
use crate::shorty::{Mood, Shorty};
use crate::save::Save;
use crate::ui::*;
use crate::{App, Nav};
use macroquad::prelude::{vec2, Rect};
use shorty_core::level::CHAPTER_LEN;
use shorty_core::{Rng, LEVELS};

/// The first page opens after this level, so the book turns up straight away.
pub const FIRST_PAGE_AFTER: usize = 1;
/// After that, a new page every this many levels: one per chapter.
pub const PAGE_EVERY: usize = CHAPTER_LEN;

/// Where to go once the book is shut.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Then {
    Title,
    Map(Option<usize>),
    Play(usize),
}

impl Then {
    fn nav(self) -> Nav {
        match self {
            Then::Title => Nav::Title,
            Then::Map(focus) => Nav::Map(focus),
            Then::Play(level) => Nav::Play(level.min(LEVELS.len() - 1)),
        }
    }
}

#[derive(Clone, Copy, PartialEq)]
enum Pose {
    /// Standing in the picture.
    Stand,
    /// Down in the dust, having a bath.
    Bathe,
    /// Not in the picture.
    Away,
}

/// Something standing in the picture. `x` is its middle and `y` where its
/// feet are, as fractions of the picture; `w` is its width the same way.
struct Prop {
    s: Spr,
    x: f32,
    y: f32,
    w: f32,
    /// In front of Shorty rather than behind her.
    front: bool,
}

const fn back(s: Spr, x: f32, y: f32, w: f32) -> Prop {
    Prop { s, x, y, w, front: false }
}

const fn front(s: Spr, x: f32, y: f32, w: f32) -> Prop {
    Prop { s, x, y, w, front: true }
}

struct Page {
    title: &'static str,
    text: &'static str,
    /// Backdrop, by `Gfx` scene number, and the light it is seen in.
    scene: usize,
    light: u32,
    pose: Pose,
    mood: Mood,
    /// Where Shorty is, across the picture.
    at: f32,
    hold: Option<Spr>,
    /// From before the porcupine: she still has both wings.
    both_wings: bool,
    clucks: bool,
    hearts: bool,
    snow: bool,
    props: &'static [Prop],
}

const PEN: usize = 0;
const COOP: usize = 1;
const SPA: usize = 2;
const GARDEN: usize = 3;
const NIGHT: usize = 4;
const PATCH: usize = 5;

const PLAIN: Page = Page {
    title: "",
    text: "",
    scene: PEN,
    light: 0xffffff,
    pose: Pose::Stand,
    mood: Mood::Idle,
    at: 0.5,
    hold: None,
    both_wings: false,
    clucks: false,
    hearts: false,
    snow: false,
    props: &[],
};

/// The story, in order. Every fact in it comes from Megan Heikkila's book
/// The Equation for Hope (Shorty's story is in chapter 1, and she turns up
/// twice more later on) or from Shorty's own people. Nothing is made up, and
/// nothing is added about how her story ended: the book does not say.
#[rustfmt::skip]
static PAGES: [Page; 21] = [
    Page {
        title: "Shirley Ann",
        text: "Shorty was Megan's pet chicken. Her real name was Shirley Ann, but she had a short little comb, so she was called Shorty, and Shorty she stayed.",
        mood: Mood::Happy, both_wings: true, hearts: true,
        ..PLAIN
    },
    Page {
        title: "Six Sisters",
        text: "There were six sisters in the pen. One of the others was called Mabel. Remember Mabel.",
        scene: COOP, at: 0.24, both_wings: true,
        props: &[back(spr::HEN, 0.5, 0.86, 0.17), back(spr::HEN, 0.9, 0.87, 0.18), back(spr::HEN, 0.62, 0.93, 0.24), back(spr::HEN, 0.78, 0.9, 0.21), front(spr::HEN, 0.44, 0.97, 0.27)],
        ..PLAIN
    },
    Page {
        title: "The Dog",
        text: "Early in her life Shorty survived a dog attack. Her sister Mabel was hurt in it, and went to a pen of her own to get better.",
        scene: COOP, light: 0x9aa3b8, mood: Mood::Worried, both_wings: true,
        ..PLAIN
    },
    Page {
        title: "Welcome Back",
        text: "When Mabel had healed she went back to her five sisters. Only one of them made her welcome. It was Shorty.",
        scene: COOP, mood: Mood::Happy, at: 0.3, both_wings: true, hearts: true,
        props: &[front(spr::HEN, 0.72, 0.95, 0.36)],
        ..PLAIN
    },
    Page {
        title: "Two to a Pen",
        text: "So the two of them moved into Mabel's recovery pen together, and that was home from then on: Shorty and Mabel, with a pen to themselves.",
        light: 0xffecc4, mood: Mood::Happy, at: 0.3, both_wings: true,
        props: &[front(spr::HEN, 0.72, 0.95, 0.36)],
        ..PLAIN
    },
    Page {
        title: "The Porcupine",
        text: "One night, long afterwards, a porcupine got into the pen. They are rare around there, but this one left quills in the ground, which is how anybody knew. Mabel did not survive it.",
        scene: NIGHT, light: 0xd5dbf0, mood: Mood::Sad, at: 0.34,
        props: &[front(spr::QUILLS, 0.76, 0.975, 0.3)],
        ..PLAIN
    },
    Page {
        title: "One Wing",
        text: "Shorty made it through that night, but she lost a wing. For a while nobody was sure she would live.",
        light: 0xb9c0d6, mood: Mood::Sad,
        ..PLAIN
    },
    Page {
        title: "Gatorade and Cheerios",
        text: "What she got was Gatorade, Cheerios, ointment and a great deal of special attention. It worked. Shorty pulled through.",
        light: 0xfff0d8, at: 0.36,
        props: &[front(spr::BOTTLE, 0.7, 0.975, 0.11), front(spr::CEREAL, 0.87, 0.975, 0.2)],
        ..PLAIN
    },
    Page {
        title: "A Pen of Her Own",
        text: "Her other sisters would not have her back in the main pen. Once she was well, Shorty was her old self again, and she seemed to love having a whole pen to herself.",
        mood: Mood::Proud,
        ..PLAIN
    },
    Page {
        title: "The Trick",
        text: "One day Shorty jumped onto her nesting box, climbed across to her swinging bridge, and jumped right over the pen to land softly on her roost. Chickens do not usually do tricks. She clucked happy little clucks and did it again. And again.",
        mood: Mood::Excited, at: 0.3, clucks: true,
        ..PLAIN
    },
    Page {
        title: "Lap Chicken",
        text: "Shorty was the only one of the hens who would let Megan hold her. When Megan's back was bothering her most she went and found Shorty, who sat on her lap while the two of them talked, until Shorty got restless.",
        light: 0xffecc4, mood: Mood::Happy, hearts: true,
        props: &[back(spr::BLANKET, 0.5, 0.985, 0.66)],
        ..PLAIN
    },
    Page {
        title: "The Bringer of Crickets",
        text: "Megan was the Bringer of Crickets, and Shorty knew it. A hen hunting a cricket means business: if Shorty dropped one she ran it down, and she did not stop until she had it.",
        mood: Mood::Proud, hold: Some(spr::CRICKET),
        ..PLAIN
    },
    Page {
        title: "The Cricket Dance",
        text: "So every time Megan stepped outside, Shorty danced: pacing up and down, bobbing her head, asking. It made no difference if she had been given a bug a few seconds before.",
        mood: Mood::Hopeful,
        ..PLAIN
    },
    Page {
        title: "Even in Winter",
        text: "It made no difference if it was winter, either, and there had not been a cricket in months. Out came Megan, and there was Shorty, dancing, as if Megan could not possibly say no.",
        light: 0xd2e2f6, mood: Mood::Hopeful, snow: true,
        ..PLAIN
    },
    Page {
        title: "The Good Things",
        text: "A short list of what Shorty loved: crickets, blueberries, bread, bananas, and any berry at all. Crickets are first on purpose.",
        scene: PATCH, mood: Mood::Excited, at: 0.36, hold: Some(spr::CRICKET),
        props: &[front(spr::BLUEBERRY, 0.66, 0.975, 0.13), front(spr::BREAD, 0.8, 0.975, 0.14), front(spr::BANANA, 0.92, 0.975, 0.13), front(spr::STRAWBERRY, 0.1, 0.975, 0.12)],
        ..PLAIN
    },
    Page {
        title: "Tomatoes",
        text: "A shorter list, of what Shorty was afraid of: tomatoes. Of all things.",
        scene: GARDEN, mood: Mood::Worried, at: 0.3,
        props: &[front(spr::TOMATO2, 0.76, 0.975, 0.21)],
        ..PLAIN
    },
    Page {
        title: "Spa Day",
        text: "She loved a dirt bath: down in the dust, flapping it through her feathers, eyes shut. Her people called it spa day.",
        scene: SPA, pose: Pose::Bathe,
        ..PLAIN
    },
    Page {
        title: "The Summer of 2019",
        text: "In the summer of 2019 Megan was living with constant back pain. In the middle of her treatments God spoke to her: get your hopes up. She tried, for a week or two. Then she told Him: I am trying to hope, but I can't.",
        light: 0xc4cadc, at: 0.6,
        ..PLAIN
    },
    Page {
        title: "If a Chicken Can",
        text: "The answer was to go outside and watch Shorty. There she was, dancing for a cricket again, hopes all the way up. And Megan heard: If a chicken can get her hopes up, so can you.",
        mood: Mood::Hopeful, hearts: true,
        ..PLAIN
    },
    Page {
        title: "The Hope Chicken",
        text: "Megan learned to hope, and wrote a book about how: The Equation for Hope, by Megan Heikkila. Shorty is in it. It calls her the famous hope chicken, and there is a hen on the cover.",
        light: 0xffecc4, mood: Mood::Proud, at: 0.32,
        props: &[front(spr::BOOK, 0.765, 0.985, 0.36)],
        ..PLAIN
    },
    Page {
        title: "Hopes Up",
        text: "Every time Megan came outside, Shorty got her hopes up. That is the whole of her story, and the reason this game is hers. Good girl, Shorty.",
        light: 0xffecc4, mood: Mood::Happy, hearts: true,
        ..PLAIN
    },
];

/// The level (counting from 1) that opens a page when it is finished.
pub fn opens_after(page: usize) -> usize {
    if page == 0 {
        FIRST_PAGE_AFTER
    } else {
        page * PAGE_EVERY
    }
}

/// The page that finishing this level (counting from 0) opens, if it opens one.
pub fn page_at(level: usize) -> Option<usize> {
    (0..PAGES.len()).find(|&p| opens_after(p) == level + 1)
}

/// How many pages this player has opened. It is worked out from the levels
/// they have finished, so progress made before the book existed counts too.
pub fn unlocked(save: &Save) -> usize {
    (0..PAGES.len()).take_while(|&p| save.feathers.get(opens_after(p) - 1).is_some_and(|&feathers| feathers > 0)).count()
}

/// Pages opened but not looked at yet.
pub fn unseen(save: &Save) -> usize {
    unlocked(save).saturating_sub(save.story_seen as usize)
}

pub struct Story {
    /// The pages on show are `first..end`; `page` is the open one.
    first: usize,
    end: usize,
    page: usize,
    then: Then,
    /// Reading the whole book from the title screen, not being shown new pages.
    browsing: bool,
    t: f32,
    page_t: f32,
    shorty: Shorty,
    fx: Fx,
    rng: Rng,
    auto: bool,
    cluck_in: f32,
    heart_in: f32,
}

impl Story {
    /// The new pages, if there are any; otherwise the whole book so far.
    pub fn new(app: &mut App, then: Then) -> Story {
        if app.debug {
            macroquad::logging::info!("SHORTY SCREEN story");
        }
        let end = unlocked(&app.save);
        let seen = (app.save.story_seen as usize).min(end);
        let browsing = seen == end;
        let first = if browsing { 0 } else { seen };
        let mut story = Story {
            first,
            end,
            page: first,
            then,
            browsing,
            t: 0.0,
            page_t: 0.0,
            shorty: Shorty::new(app.rng.next_u64()),
            fx: Fx::new(app.rng.next_u64()),
            rng: Rng::new(app.rng.next_u64()),
            auto: app.q.num("auto").unwrap_or(0.0) > 0.0,
            cluck_in: 1.2,
            heart_in: 0.5,
        };
        story.open(app);
        story
    }

    /// Turns to `self.page`: sets the scene and remembers it has been seen.
    fn open(&mut self, app: &mut App) {
        self.page_t = 0.0;
        self.cluck_in = 1.2;
        self.heart_in = 0.5;
        let Some(page) = PAGES.get(self.page).filter(|_| self.page < self.end) else { return };
        self.shorty = Shorty::new(self.rng.next_u64());
        self.shorty.rest(page.mood);
        self.shorty.two_wings = page.both_wings;
        if let Some(s) = page.hold {
            self.shorty.hold(s, 9999.0);
        }
        if app.debug {
            macroquad::logging::info!("SHORTY STORY page {} of {}", self.page + 1, PAGES.len());
        }
        if self.page as u32 + 1 > app.save.story_seen {
            app.save.story_seen = self.page as u32 + 1;
            app.save.store();
        }
    }

    pub fn frame(&mut self, app: &mut App) -> Option<Nav> {
        let dt = app.dt;
        let u = app.u;
        self.t += dt;
        self.page_t += dt;
        let cx = app.x0 + app.pw / 2.0;
        let g = &app.g;
        let ink = rgb(0x5a3a1a);

        // the page: warm paper, a few faded hen tracks
        g.vgrad(Rect::new(0.0, 0.0, app.w, app.h), rgb(0xfdf1d6), rgb(0xf0d7a6));
        for k in 0..11 {
            let fx = (k as f32 * 0.618_034 + 0.21).fract();
            let fy = (k as f32 * 0.29 + 0.07).fract();
            g.spr(spr::P_TRACK, app.x0 + fx * app.pw, fy * app.h, 34.0 * u, 34.0 * u, k as f32 * 1.7, alpha(rgb(0xb98a5a), 0.1));
        }
        if app.x0 > 1.0 {
            g.rect(Rect::new(0.0, 0.0, app.x0, app.h), alpha(rgb(0x000000), 0.28));
            g.rect(Rect::new(app.x0 + app.pw, 0.0, app.w - app.x0 - app.pw, app.h), alpha(rgb(0x000000), 0.28));
        }

        // heading
        let head_y = app.top + 34.0 * u;
        g.label("SHORTY'S STORY", cx, head_y, 21.0 * u, 0.5, rgb(0xd2401f), None, 0.0);
        let count = if self.end == 0 { String::new() } else { format!("page {} of {}", self.page + 1, PAGES.len()) };
        g.label(&count, cx, head_y + 22.0 * u, 12.5 * u, 0.5, rgb(0xb98a5a), None, 0.0);

        // the photograph: a white border with the picture inside
        let border = 9.0 * u;
        let photo_w = app.pw - 40.0 * u;
        // a little shorter on a short screen, so the words always fit
        let photo_h = (photo_w * 0.94).min(app.h * 0.43);
        let photo = Rect::new(cx - photo_w / 2.0, head_y + 42.0 * u, photo_w, photo_h);
        let pic = Rect::new(photo.x + border, photo.y + border, photo.w - border * 2.0, photo.h - border * 2.0);
        g.rect(Rect::new(photo.x + 3.0 * u, photo.y + 5.0 * u, photo.w, photo.h), alpha(rgb(0x5a3a1a), 0.22));
        g.rect(photo, WHITE);

        let mut title = "Not Yet";
        let mut text = "Shorty's story starts once the first level is done. Go on. She's waiting.";
        if let Some(page) = PAGES.get(self.page).filter(|_| self.page < self.end) {
            title = page.title;
            text = page.text;
            self.picture(app, page, pic);
        } else {
            app.g.rect(pic, rgb(0xe9dcc0));
            app.g.spr_fit(spr::IC_LOCK, pic.x + pic.w / 2.0, pic.y + pic.h / 2.0, 70.0 * u, 0.0, alpha(rgb(0xb98a5a), 0.8));
        }
        let g = &app.g;
        // a new page arrives with a sticker on it
        if !self.browsing && self.end > 0 {
            let pop = (self.page_t * 5.0).min(1.0);
            let s = 15.0 * u * (0.6 + 0.4 * pop) * (1.0 + 0.04 * (self.t * 5.0).sin());
            g.label("NEW PAGE!", photo.x + photo.w - 14.0 * u, photo.y + 6.0 * u, s, 1.0, rgb(0xff5a3c), Some((WHITE, 2.4 * u)), -0.08);
        }

        // the words
        let mut y = photo.y + photo.h + 32.0 * u;
        g.label(title, cx, y, 26.0 * u, 0.5, ink, None, 0.0);
        y += 26.0 * u;
        let room = app.h - app.bot - 86.0 * u - y;
        let wide = app.pw - 52.0 * u;
        // shrink the words rather than let them run under the buttons
        let mut size = 17.0 * u;
        while size > 11.0 * u && g.para_height(text, size, wide) > room {
            size -= 0.5 * u;
        }
        y += g.para(text, cx, y, size, wide, ink);

        // what opens the next page, when this is as far as the book goes
        if self.browsing && self.page + 1 >= self.end && self.end < PAGES.len() && self.end > 0 {
            let note = format!("The next page opens after level {}.", opens_after(self.end));
            g.label(&note, cx, (y + 16.0 * u).min(app.h - app.bot - 92.0 * u), 12.5 * u, 0.5, rgb(0xb98a5a), None, 0.0);
        }

        // buttons: shut the book, back a page, on a page
        let by = app.h - app.bot - 72.0 * u;
        let bh = 52.0 * u;
        let last = self.page + 1 >= self.end;
        let next_label = match (last, self.browsing, self.then) {
            (false, _, _) => "NEXT",
            (true, true, _) => "DONE",
            (true, false, Then::Play(_)) => "PLAY ON",
            (true, false, _) => "DONE",
        };
        let ready = self.page_t > 0.35;
        let next = Rect::new(cx - 38.0 * u, by, 190.0 * u, bh);
        let prev = Rect::new(cx - 152.0 * u, by, 104.0 * u, bh);
        let close = Rect::new(app.x0 + 8.0 * u, app.top + 9.0 * u, 40.0 * u, 40.0 * u);
        app.mark("story_next", next);
        app.mark("story_close", close);
        let mut nav = None;
        let mut turn: Option<usize> = None;
        if app.ui.button(&app.g, &mut app.au, 40, next, GREEN, next_label, Some(spr::IC_NEXT), ready) || (self.auto && self.page_t > 1.2) {
            if last {
                nav = Some(self.then.nav());
            } else {
                turn = Some(self.page + 1);
            }
        }
        if self.page > self.first {
            app.mark("story_back", prev);
            if app.ui.button(&app.g, &mut app.au, 41, prev, BLUE, "BACK", None, ready) {
                turn = Some(self.page - 1);
            }
        }
        if app.ui.button(&app.g, &mut app.au, 42, close, BLUE, "", Some(spr::IC_X), true) {
            nav = Some(self.then.nav());
        }
        if let Some(p) = turn {
            self.page = p;
            self.open(app);
        }
        // each page fades up from the paper
        let fade = 1.0 - (self.page_t / 0.3).min(1.0);
        app.g.rect(pic, alpha(rgb(0xfdf1d6), fade));
        nav
    }

    /// Stages one page's picture inside `pic`.
    fn picture(&mut self, app: &mut App, page: &Page, pic: Rect) {
        let (dt, u, t) = (app.dt, app.u, self.t);
        let g = &app.g;
        let light = rgb(page.light);
        g.scene(page.scene, pic, light);
        if page.snow {
            // winter: the grass is under snow, lying in soft drifts along the fence
            let snow = rgb(0xf4f8ff);
            let top = pic.y + pic.h * 0.76;
            g.rect(Rect::new(pic.x, top, pic.w, pic.y + pic.h - top), snow);
            for i in 0..7 {
                let x = pic.x + pic.w * (i as f32 + 0.5) / 7.0;
                let lift = 0.5 + 0.5 * ((i * 37 % 11) as f32 / 10.0);
                g.spr(spr::P_DOT, x, top + 2.0 * u, pic.w * 0.24, pic.h * 0.05 * lift + 10.0 * u, 0.0, snow);
            }
        } else {
            // nothing flutters about in the snow
            crate::ambient::draw(g, page.scene, pic, t, u);
        }
        let prop = |p: &Prop| {
            let w = p.w * pic.w;
            let h = w * p.s.h / p.s.w;
            // hens are white whatever the light: Shorty is drawn untinted, so her sisters are too.
            // The book keeps its printed colours for the same reason: it is a real cover.
            let same = |a: Spr| p.s.x == a.x && p.s.y == a.y;
            let tint = if same(spr::HEN) || same(spr::BOOK) { WHITE } else { light };
            g.spr(p.s, pic.x + p.x * pic.w, pic.y + p.y * pic.h - h / 2.0, w, h, 0.0, tint);
        };
        for p in page.props.iter().filter(|p| !p.front) {
            prop(p);
        }
        let ground = pic.y + pic.h * 0.94;
        let x = pic.x + page.at * pic.w;
        self.fx.update(dt);
        match page.pose {
            Pose::Away => {}
            Pose::Bathe => {
                // down in the hollow, wriggling the dust through her feathers
                let sx = pic.x + pic.w * 0.5 + 4.0 * u * (t * 7.0).sin();
                let sy = pic.y + pic.h * 0.72 + 2.0 * u * (t * 3.0).sin();
                let frame = if (t * 5.0) as u32 % 2 == 0 { spr::SHORTY_BATHE1 } else { spr::SHORTY_BATHE2 };
                let w = pic.w * 0.6;
                g.spr_ex(frame, sx, sy, w, w * frame.h / frame.w, 0.0, WHITE, false);
                // and the dust that comes off her
                if self.rng.chance(dt * 7.0) {
                    let from = vec2(sx + self.rng.range(-0.2, 0.2) * w, sy - 0.05 * w);
                    self.fx.puff(from, 26.0 * u, vec2(self.rng.range(-18.0, 18.0), -24.0) * u, alpha(rgb(0xf3e2bd), 0.8));
                }
            }
            Pose::Stand => {
                let tall = pic.h * 0.62;
                self.shorty.update(dt, &mut self.fx);
                self.shorty.draw(g, x, ground, tall);
                if page.clucks {
                    self.cluck_in -= dt;
                    if self.cluck_in <= 0.0 {
                        self.cluck_in = 2.2;
                        self.shorty.cluck(2);
                    }
                }
            }
        }
        for p in page.props.iter().filter(|p| p.front) {
            prop(p);
        }
        if page.hearts {
            self.heart_in -= dt;
            if self.heart_in <= 0.0 {
                self.heart_in = 1.1;
                let from = if page.pose == Pose::Away { vec2(pic.x + pic.w * 0.5, pic.y + pic.h * 0.4) } else { self.shorty.head };
                self.fx.hearts(from, 2, u);
            }
        }
        if page.snow {
            for i in 0..26 {
                let h = |k: u32| ((i * 7919 + k * 104_729) as f32 * 0.618_034).fract();
                let fall = (h(1) + t * (0.05 + 0.05 * h(2))).fract();
                let sway = 0.02 * (t * (0.8 + h(3)) + h(4) * 6.28).sin();
                let s = (3.0 + 4.0 * h(5)) * u;
                g.spr(spr::P_DOT, pic.x + (h(6) + sway).clamp(0.02, 0.98) * pic.w, pic.y + fall * pic.h, s, s, 0.0, alpha(WHITE, 0.9 * (1.0 - fall).min(1.0).min(fall * 8.0)));
            }
        }
        self.fx.draw(g);
    }
}
