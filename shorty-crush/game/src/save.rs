//! Progress and settings, kept in the browser's localStorage as one short
//! line of text: `v1|sfx|music|feathers per level|pets|difficulty|story pages seen`.
//! A save that stops early is still read: whatever is missing starts from
//! its default, so fields can be added at the end later.

use crate::platform;
use shorty_core::{Difficulty, LEVELS};

#[derive(Clone)]
pub struct Save {
    /// Best feather rating per level, 0 = not finished yet.
    pub feathers: Vec<u8>,
    pub sfx: bool,
    pub music: bool,
    /// How many times Shorty has been patted on the title screen.
    pub pets: u32,
    /// Easy, Normal or Hard: how many moves each level gives.
    pub difficulty: Difficulty,
    /// How many pages of Shorty's story have been looked at. Which pages are
    /// open is not stored: that follows from the levels finished.
    pub story_seen: u32,
    /// Set when a test switch faked this state: it is then never written.
    pub ephemeral: bool,
}

impl Default for Save {
    fn default() -> Save {
        Save { feathers: vec![0; LEVELS.len()], sfx: true, music: true, pets: 0, difficulty: Difficulty::Normal, story_seen: 0, ephemeral: false }
    }
}

impl Save {
    pub fn load() -> Save {
        Save::parse(&platform::load()).unwrap_or_default()
    }

    fn parse(text: &str) -> Option<Save> {
        let mut parts = text.trim().split('|');
        let version = parts.next()?;
        if version != "v1" {
            return None;
        }
        let sfx = parts.next()? == "1";
        let music = parts.next()? == "1";
        let mut feathers: Vec<u8> = parts.next()?.bytes().map(|b| b.saturating_sub(b'0').min(3)).collect();
        feathers.resize(LEVELS.len(), 0);
        let pets = parts.next().and_then(|b| b.parse().ok()).unwrap_or(0);
        // saves from before the setting existed carry on at Normal
        let difficulty = parts.next().and_then(|d| d.parse().ok()).map(Difficulty::from_index).unwrap_or_default();
        let story_seen = parts.next().and_then(|n| n.parse().ok()).unwrap_or(0);
        Some(Save { feathers, sfx, music, pets, difficulty, story_seen, ephemeral: false })
    }

    pub fn store(&self) {
        if self.ephemeral {
            return;
        }
        let feathers: String = self.feathers.iter().map(|p| (b'0' + p) as char).collect();
        platform::save(&format!("v1|{}|{}|{}|{}|{}|{}", self.sfx as u8, self.music as u8, feathers, self.pets, self.difficulty.index(), self.story_seen));
    }

    /// Index of the furthest level that can be played.
    pub fn frontier(&self) -> usize {
        self.feathers.iter().position(|&p| p == 0).unwrap_or(LEVELS.len() - 1)
    }

    /// A level is open if everything before it is done, or if it has been
    /// beaten already (levels added in the middle later must not lock the
    /// ones after them).
    pub fn unlocked(&self, level: usize) -> bool {
        level <= self.frontier() || self.feathers.get(level).is_some_and(|&p| p > 0)
    }

    pub fn total_feathers(&self) -> u32 {
        self.feathers.iter().map(|&p| p as u32).sum()
    }

    /// Records a finished level. Returns true if this beat the old rating.
    pub fn record(&mut self, level: usize, feathers: u8) -> bool {
        let better = feathers > self.feathers[level];
        if better {
            self.feathers[level] = feathers;
            self.store();
        }
        better
    }
}
