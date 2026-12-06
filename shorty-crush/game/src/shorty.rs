//! Shorty herself: a puppet assembled from separately drawn parts that share
//! one coordinate space (300 x 330 units, feet at y = 322), so her comb can
//! wobble, her wing can flap, her tail can bob and her face can change while
//! she stands there.
//!
//! She has one wing, as she did after the porcupine. The story pages from
//! before that draw the other one by mirroring it.

use crate::fx::{Fx, Particle};
use crate::gfx::*;
use macroquad::prelude::{vec2, Rect, Vec2};
use shorty_core::Rng;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Mood {
    /// Looking about, the way hens do: still, then a quick tilt of the head.
    Idle,
    Happy,
    /// Hopping on the spot, wing going.
    Excited,
    /// Neck up, eyes wide. Something has been SEEN.
    Alert,
    Sad,
    Asleep,
    /// Head tilt. Hens are very good at this one.
    Confused,
    /// Leaning away from whatever it is. (It is a tomato.)
    Worried,
    /// Holding something. Not giving it back.
    Proud,
    /// The cricket dance. Head bobbing, pacing side to side, completely sure
    /// that this time there is a cricket. Nobody has ever said no to it.
    Hopeful,
}

struct Bubble {
    text: String,
    age: f32,
    life: f32,
}

pub struct Shorty {
    mood: Mood,
    base: Mood,
    mood_left: f32,
    t: f32,
    blink_in: f32,
    blink: f32,
    wag: f32,
    clucks: u8,
    cluck: f32,
    tilt: f32,
    hop: f32,
    /// A spring that lags behind hops and clucks: it lifts the wing and
    /// wobbles the comb.
    flop: f32,
    flop_vel: f32,
    /// The quick sideways look hens give things, and when the next one is.
    peek: f32,
    peek_in: f32,
    holding: Option<Spr>,
    hold_left: f32,
    /// Draw both wings: only for the story pages from before she lost one.
    pub two_wings: bool,
    bubble: Option<Bubble>,
    zzz_in: f32,
    rng: Rng,
    // where she was last drawn, for hit tests and for effects to aim at
    pub head: Vec2,
    pub mouth: Vec2,
    pub k: f32,
    bounds: Rect,
}

const NECK: Vec2 = Vec2::new(150.0, 160.0);
const TAIL_PIVOT: Vec2 = Vec2::new(214.0, 242.0);
const WING_PIVOT: Vec2 = Vec2::new(97.0, 202.0);
const COMB_PIVOT: Vec2 = Vec2::new(150.0, 55.0);

fn rot(v: Vec2, a: f32) -> Vec2 {
    let (s, c) = a.sin_cos();
    vec2(v.x * c - v.y * s, v.x * s + v.y * c)
}

fn centre(s: Spr) -> Vec2 {
    vec2(s.vx + s.vw / 2.0, s.vy + s.vh / 2.0)
}

impl Shorty {
    pub fn new(seed: u64) -> Shorty {
        Shorty {
            mood: Mood::Idle,
            base: Mood::Idle,
            mood_left: 0.0,
            t: 0.0,
            blink_in: 2.0,
            blink: 0.0,
            wag: 0.0,
            clucks: 0,
            cluck: 0.0,
            tilt: 0.0,
            hop: 0.0,
            flop: 0.0,
            flop_vel: 0.0,
            peek: 0.0,
            peek_in: 1.5,
            holding: None,
            hold_left: 0.0,
            two_wings: false,
            bubble: None,
            zzz_in: 1.0,
            rng: Rng::new(seed),
            head: Vec2::ZERO,
            mouth: Vec2::ZERO,
            k: 1.0,
            bounds: Rect::new(0.0, 0.0, 0.0, 0.0),
        }
    }

    pub fn mood(&self) -> Mood {
        self.mood
    }

    /// A passing reaction; she drifts back to her resting mood afterwards.
    pub fn react(&mut self, mood: Mood, secs: f32) {
        self.mood = mood;
        self.mood_left = secs;
    }

    /// The mood she settles into between reactions.
    pub fn rest(&mut self, mood: Mood) {
        self.base = mood;
        if self.mood_left <= 0.0 {
            self.mood = mood;
        }
    }

    pub fn cluck(&mut self, times: u8) {
        self.clucks = self.clucks.saturating_add(times).min(4);
    }

    pub fn say(&mut self, text: &str, secs: f32) {
        self.bubble = Some(Bubble { text: text.to_string(), age: 0.0, life: secs });
    }

    pub fn quiet(&mut self) {
        self.bubble = None;
    }

    pub fn speaking(&self) -> bool {
        self.bubble.is_some()
    }

    /// Put something in her beak for a while.
    pub fn hold(&mut self, s: Spr, secs: f32) {
        self.holding = Some(s);
        self.hold_left = secs;
    }

    pub fn hit(&self, p: Vec2) -> bool {
        self.bounds.contains(p)
    }

    pub fn update(&mut self, dt: f32, fx: &mut Fx) {
        self.t += dt;
        if self.mood_left > 0.0 {
            self.mood_left -= dt;
            if self.mood_left <= 0.0 {
                self.mood = self.base;
            }
        }
        // blinking
        if self.blink > 0.0 {
            self.blink -= dt;
        } else {
            self.blink_in -= dt;
            if self.blink_in <= 0.0 {
                self.blink = 0.13;
                self.blink_in = self.rng.range(1.8, 5.0);
            }
        }
        // clucking: a short pulse per cluck
        if self.cluck > 0.0 {
            self.cluck -= dt;
        } else if self.clucks > 0 {
            self.clucks -= 1;
            self.cluck = 0.21;
        }
        // looking about: hold still, then snap the head over for a moment
        self.peek_in -= dt;
        if self.peek_in <= 0.0 {
            self.peek = if self.peek == 0.0 { self.rng.pick(&[-0.2, 0.2, 0.26, -0.14]) } else { 0.0 };
            self.peek_in = if self.peek == 0.0 { self.rng.range(1.6, 4.2) } else { self.rng.range(0.5, 1.1) };
        }
        let (wag_speed, hop_speed, tilt_to) = match self.mood {
            Mood::Idle => (3.0, 0.0, self.peek),
            Mood::Happy => (13.0, 0.0, 0.06 * (self.t * 5.0).sin()),
            Mood::Excited => (20.0, 10.5, 0.07 * (self.t * 9.0).sin()),
            Mood::Alert => (0.0, 0.0, 0.0),
            Mood::Sad => (0.0, 0.0, 0.06),
            Mood::Asleep => (0.0, 0.0, 0.14),
            Mood::Confused => (2.0, 0.0, 0.36),
            Mood::Worried => (1.5, 0.0, -0.08),
            Mood::Proud => (11.0, 0.0, -0.06),
            // the dance has its own head movement: see `draw`
            Mood::Hopeful => (9.0, 0.0, 0.07 * (self.t * 5.2).sin()),
        };
        self.wag += wag_speed * dt;
        if hop_speed > 0.0 {
            self.hop += hop_speed * dt;
        } else {
            // finish the hop in progress rather than snapping to the ground
            let phase = self.hop % std::f32::consts::PI;
            self.hop = if phase > 0.05 { self.hop + 10.5 * dt } else { 0.0 };
            if self.hop % std::f32::consts::PI < phase {
                self.hop = 0.0;
            }
        }
        // a hen's head snaps into place rather than easing there
        self.tilt += (tilt_to - self.tilt) * (1.0 - (-dt * 16.0).exp());
        // the wing and comb are on a spring: they lag behind hops and clucks
        let target = match self.mood {
            Mood::Alert => 0.3,
            Mood::Sad | Mood::Asleep => -0.04,
            Mood::Worried => 0.22,
            Mood::Excited => 0.5 + 0.45 * (self.t * 24.0).sin(),
            Mood::Happy => 0.1,
            Mood::Hopeful => 0.16 + 0.14 * (self.t * 10.4).sin(),
            _ => 0.0,
        } + (self.hop.sin().abs()) * 0.5
            + if self.cluck > 0.0 { 0.35 } else { 0.0 };
        self.flop_vel += ((target - self.flop) * 140.0 - self.flop_vel * 11.0) * dt;
        self.flop += self.flop_vel * dt;

        if self.hold_left > 0.0 {
            self.hold_left -= dt;
            if self.hold_left <= 0.0 {
                self.holding = None;
            }
        }
        if let Some(b) = &mut self.bubble {
            b.age += dt;
            if b.age >= b.life {
                self.bubble = None;
            }
        }
        if self.mood == Mood::Asleep {
            self.zzz_in -= dt;
            if self.zzz_in <= 0.0 {
                self.zzz_in = 0.9;
                fx.text("z", self.head + vec2(34.0, -40.0) * self.k, 26.0 * self.k.max(0.3), rgb(0xffffff), rgb(0x3b4a8a), 1.6).vel =
                    vec2(14.0, -26.0) * self.k.max(0.3);
            }
        }
        if self.mood == Mood::Excited && self.rng.chance(dt * 5.0) {
            fx.add(Particle {
                spr: spr::P_HEART,
                pos: self.head + vec2(self.rng.range(-50.0, 50.0), self.rng.range(-70.0, -30.0)) * self.k,
                vel: vec2(self.rng.range(-20.0, 20.0), -60.0) * self.k,
                gravity: 0.0,
                drag: 1.0,
                rot: self.rng.range(-0.3, 0.3),
                spin: 0.0,
                size: 34.0 * self.k,
                grow: 1.3,
                age: 0.0,
                life: 0.9,
                color: WHITE,
            });
        }
    }

    /// Draws her standing with her feet at (`cx`, `ground`), `height` tall.
    pub fn draw(&mut self, g: &Gfx, cx: f32, ground: f32, height: f32) {
        let k = height / 330.0;
        self.k = k;
        let dancing = self.mood == Mood::Hopeful;
        // the cricket dance: pace from foot to foot, a small step each way
        let (sway, step) = if dancing { ((self.t * 5.2).sin() * 12.0, (self.t * 10.4).sin().abs() * 5.0) } else { (0.0, 0.0) };
        let hop = self.hop.sin().abs() * 20.0 + step;
        // rig space -> screen
        let w = |p: Vec2| vec2(cx + (p.x - 150.0 + sway) * k, ground + (p.y - 322.0 - hop) * k);
        let part = |s: Spr, at: Vec2, angle: f32, flip: bool, sx: f32, sy: f32| {
            let p = w(at);
            g.spr_ex(s, p.x, p.y, s.vw * k * sx, s.vh * k * sy, angle, WHITE, flip);
        };

        // shadow stays on the ground and shrinks as she leaves it
        let sh = 1.0 - hop / 60.0;
        g.spr(spr::P_DOT, cx + sway * k, ground - 2.0 * k, 200.0 * k * sh, 24.0 * k * sh, 0.0, alpha(rgb(0x000000), 0.2 * sh));

        // tail feathers
        let (wag_amp, droop) = match self.mood {
            Mood::Idle => (0.05, 0.0),
            Mood::Happy | Mood::Proud => (0.14, -0.08),
            Mood::Excited => (0.2, -0.14),
            Mood::Sad | Mood::Asleep => (0.0, 0.34),
            Mood::Worried => (0.03, 0.22),
            Mood::Alert => (0.0, -0.2),
            Mood::Confused => (0.04, 0.0),
            Mood::Hopeful => (0.16, -0.12),
        };
        let ta = self.wag.sin() * wag_amp + droop;
        part(spr::SHORTY_TAIL, TAIL_PIVOT + rot(centre(spr::SHORTY_TAIL) - TAIL_PIVOT, ta), ta, false, 1.0, 1.0);

        // body, breathing from the feet up
        let breath = if self.mood == Mood::Asleep { 0.02 * (self.t * 1.6).sin() } else { 0.012 * (self.t * 4.2).sin() };
        let bc = centre(spr::SHORTY_BODY);
        let body_bottom = spr::SHORTY_BODY.vy + spr::SHORTY_BODY.vh;
        part(spr::SHORTY_BODY, vec2(bc.x, body_bottom - (body_bottom - bc.y) * (1.0 + breath)), 0.0, false, 1.0, 1.0 + breath);

        // the wing lifts away from her side, hinged at the shoulder
        let wa = self.flop.max(-0.06) + 0.02 * (self.t * 2.7).sin();
        let wc = centre(spr::SHORTY_WING);
        part(spr::SHORTY_WING, WING_PIVOT + rot(wc - WING_PIVOT, wa), wa, false, 1.0, 1.0);
        if self.two_wings {
            let mirror = |p: Vec2| vec2(300.0 - p.x, p.y);
            part(spr::SHORTY_WING, mirror(WING_PIVOT) + rot(mirror(wc) - mirror(WING_PIVOT), -wa), -wa, true, 1.0, 1.0);
        }

        // head group: everything rotates about the neck
        let jolt = if self.cluck > 0.0 { (self.cluck / 0.21 * std::f32::consts::PI).sin() } else { 0.0 };
        let lower = match self.mood {
            Mood::Sad => 7.0,
            Mood::Asleep => 13.0,
            Mood::Alert => -9.0,
            Mood::Worried => -4.0,
            _ => 0.0,
        };
        // the dance: her head goes up and down twice for every step
        let bob = if dancing { (self.t * 10.4).sin() * 9.0 } else { 0.0 };
        // worry comes with a very slight tremble
        let tremble = if self.mood == Mood::Worried { (self.t * 31.0).sin() * 0.8 } else { 0.0 };
        let head_off = vec2(tremble, -breath * 150.0 - jolt * 9.0 + lower + bob);
        let ha = self.tilt - jolt * 0.07;
        let head = |p: Vec2| NECK + rot(p - NECK, ha) + head_off;

        // the comb goes on first so the head covers where it joins
        let cc = centre(spr::SHORTY_COMB);
        let ca = (-self.flop_vel * 0.02).clamp(-0.3, 0.3) + 0.03 * (self.t * 3.1).sin();
        part(spr::SHORTY_COMB, head(COMB_PIVOT + rot(cc - COMB_PIVOT, ca)), ha + ca, false, 1.0, 1.0);
        part(spr::SHORTY_HEAD, head(centre(spr::SHORTY_HEAD)), ha, false, 1.0, 1.0);

        let eyes = match self.mood {
            Mood::Asleep => spr::SHORTY_EYES_CLOSED,
            Mood::Happy | Mood::Excited | Mood::Proud => spr::SHORTY_EYES_HAPPY,
            Mood::Sad => spr::SHORTY_EYES_SAD,
            Mood::Hopeful => spr::SHORTY_EYES_HOPEFUL,
            Mood::Alert | Mood::Worried => spr::SHORTY_EYES_WIDE,
            _ if self.blink > 0.0 => spr::SHORTY_EYES_CLOSED,
            _ => spr::SHORTY_EYES_OPEN,
        };
        part(eyes, head(centre(eyes)), ha, false, 1.0, 1.0);

        let beak = if self.cluck > 0.0 {
            spr::SHORTY_BEAK_CLUCK
        } else {
            match self.mood {
                Mood::Sad | Mood::Worried => spr::SHORTY_BEAK_SAD,
                Mood::Happy | Mood::Excited => spr::SHORTY_BEAK_OPEN,
                // asking, out loud, in time with the dance
                Mood::Hopeful if (self.t * 5.2).sin() > 0.0 => spr::SHORTY_BEAK_OPEN,
                _ => spr::SHORTY_BEAK_SHUT,
            }
        };
        part(beak, head(centre(beak)), ha, false, 1.0, 1.0);

        if let Some(item) = self.holding {
            let p = w(head(vec2(150.0, 140.0)));
            g.spr_fit(item, p.x, p.y, 70.0 * k, ha + 0.25, WHITE);
        }

        self.head = w(head(vec2(150.0, 100.0)));
        self.mouth = w(head(vec2(150.0, 130.0)));
        self.bounds = Rect::new(cx - 105.0 * k, ground - 300.0 * k, 210.0 * k, 300.0 * k);
    }

    /// Her speech bubble, drawn in a later pass so it sits above the scene.
    /// `left`/`right` are the screen edges it must stay inside.
    pub fn draw_bubble(&self, g: &Gfx, u: f32, left: f32, right: f32) {
        let Some(b) = &self.bubble else { return };
        let fade_in = ease_back((b.age / 0.2).min(1.0));
        let fade_out = ((b.life - b.age) / 0.2).clamp(0.0, 1.0);
        let scale = fade_in * (0.6 + 0.4 * fade_out);
        if scale <= 0.01 {
            return;
        }
        let size = 15.0 * u;
        let max_w = 150.0 * u;
        let lines = g.wrap(&b.text, size, max_w);
        let tw = lines.iter().map(|l| g.text_w(l, size)).fold(0.0, f32::max);
        let (bw, bh) = ((tw + 24.0 * u).max(46.0 * u) * scale, (lines.len() as f32 * size * 1.15 + 18.0 * u) * scale);
        // sits up and to the right of her head, tail pointing back at her
        let anchor = self.head + vec2(52.0, -58.0) * self.k;
        let x = (anchor.x - 14.0 * u).clamp(left + 4.0 * u, (right - bw - 4.0 * u).max(left + 4.0 * u));
        let y = anchor.y - bh;
        let a = fade_out;
        g.nine(spr::BUBBLE, Rect::new(x, y, bw, bh), 30.0, 13.0 * u * scale, alpha(WHITE, a));
        // the tail's flat top covers the bubble's outline where they join
        let tail = 15.0 * u * scale;
        g.spr(spr::BUBBLE_TAIL, anchor.x.clamp(x + 14.0 * u, (x + bw - 14.0 * u).max(x + 14.0 * u)), y + bh + tail * 0.28, tail, tail, 0.0, alpha(WHITE, a));
        for (i, line) in lines.iter().enumerate() {
            let ly = y + (9.0 * u + size * 1.15 * (i as f32 + 0.5)) * scale;
            g.text_c(line, x + bw / 2.0, ly, size * scale, alpha(rgb(0x22283f), a));
        }
    }
}
