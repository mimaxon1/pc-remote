#[derive(Clone, Copy)]
pub enum VolumeChange {
    Absolute(f32),
    Step(i8),
}

impl VolumeChange {
    pub fn target(self, current: f32) -> f32 {
        match self {
            Self::Absolute(value) => value.clamp(0.0, 1.0),
            Self::Step(direction) => (current + f32::from(direction) * 0.05).clamp(0.0, 1.0),
        }
    }
}

#[cfg(any(test, target_os = "windows"))]
pub trait AudioEndpoint {
    type Error;

    fn read(&self) -> Result<(f32, bool), Self::Error>;
    fn set_volume(&self, value: f32) -> Result<(), Self::Error>;
    fn set_mute(&self, muted: bool) -> Result<(), Self::Error>;
}

#[cfg(any(test, target_os = "windows"))]
pub fn change_volume<E: AudioEndpoint>(
    endpoint: &E,
    change: VolumeChange,
) -> Result<(f32, bool), E::Error> {
    let current = match change {
        VolumeChange::Absolute(_) => 0.0,
        VolumeChange::Step(_) => endpoint.read()?.0,
    };
    endpoint.set_volume(change.target(current))?;
    endpoint.read()
}

#[cfg(any(test, target_os = "windows"))]
pub fn toggle_mute<E: AudioEndpoint>(endpoint: &E) -> Result<(f32, bool), E::Error> {
    endpoint.set_mute(!endpoint.read()?.1)?;
    endpoint.read()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;

    struct MockAudio {
        state: Cell<(f32, bool)>,
        failed: bool,
    }

    impl AudioEndpoint for MockAudio {
        type Error = &'static str;

        fn read(&self) -> Result<(f32, bool), Self::Error> {
            Ok(self.state.get())
        }

        fn set_volume(&self, value: f32) -> Result<(), Self::Error> {
            if self.failed {
                return Err("no audio endpoint");
            }
            // Model a device that reports whole percentage points.
            self.state
                .set(((value * 100.0).round() / 100.0, self.state.get().1));
            Ok(())
        }

        fn set_mute(&self, muted: bool) -> Result<(), Self::Error> {
            self.state.set((self.state.get().0, muted));
            Ok(())
        }
    }

    #[test]
    fn steps_read_the_current_endpoint_and_preserve_mute() {
        let endpoint = MockAudio {
            state: Cell::new((0.42, true)),
            failed: false,
        };
        assert_eq!(
            change_volume(&endpoint, VolumeChange::Step(1)),
            Ok((0.47, true))
        );
        // A hardware key or another application changed volume in between.
        endpoint.state.set((0.70, true));
        assert_eq!(
            change_volume(&endpoint, VolumeChange::Step(-1)),
            Ok((0.65, true))
        );
    }

    #[test]
    fn volume_stays_in_range_and_reads_back_the_endpoint() {
        let endpoint = MockAudio {
            state: Cell::new((0.97, false)),
            failed: false,
        };
        assert_eq!(
            change_volume(&endpoint, VolumeChange::Step(1)),
            Ok((1.0, false))
        );
        assert_eq!(
            change_volume(&endpoint, VolumeChange::Absolute(0.014)),
            Ok((0.01, false))
        );
        assert_eq!(
            change_volume(&endpoint, VolumeChange::Step(-1)),
            Ok((0.0, false))
        );
    }

    #[test]
    fn toggles_actual_mute_and_propagates_write_errors() {
        let endpoint = MockAudio {
            state: Cell::new((0.32, true)),
            failed: true,
        };
        assert_eq!(toggle_mute(&endpoint), Ok((0.32, false)));
        assert_eq!(toggle_mute(&endpoint), Ok((0.32, true)));
        assert_eq!(
            change_volume(&endpoint, VolumeChange::Step(1)),
            Err("no audio endpoint")
        );
        assert_eq!(endpoint.state.get(), (0.32, true));
    }
}
