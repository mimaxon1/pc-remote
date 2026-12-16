use std::ptr::null;
use windows::{
    Win32::{
        Foundation::RPC_E_CHANGED_MODE,
        Media::Audio::{
            Endpoints::IAudioEndpointVolume, IMMDeviceEnumerator, MMDeviceEnumerator, eConsole,
            eRender,
        },
        System::Com::{
            CLSCTX_ALL, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx, CoUninitialize,
        },
    },
    core::Result,
};

use crate::audio_control::AudioEndpoint;

struct ComApartment(bool);

impl ComApartment {
    fn enter() -> Result<Self> {
        // COM must be entered on the calling thread. If the thread already uses
        // a different apartment, use it without balancing somebody else's init.
        let result = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
        if result == RPC_E_CHANGED_MODE {
            return Ok(Self(false));
        }
        result.ok()?;
        Ok(Self(true))
    }
}

impl Drop for ComApartment {
    fn drop(&mut self) {
        if self.0 {
            unsafe { CoUninitialize() };
        }
    }
}

pub(super) fn with_default_output<T>(
    action: impl FnOnce(&IAudioEndpointVolume) -> Result<T>,
) -> std::result::Result<T, String> {
    (|| -> Result<T> {
        let _apartment = ComApartment::enter()?;
        // Obtain the current default playback device on each operation rather
        // than retaining a stale endpoint after headphones are switched.
        unsafe {
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let device = enumerator.GetDefaultAudioEndpoint(eRender, eConsole)?;
            let endpoint: IAudioEndpointVolume = device.Activate(CLSCTX_ALL, None)?;
            action(&endpoint)
        }
    })()
    .map_err(|error| format!("Windows audio endpoint operation failed: {error}"))
}

impl AudioEndpoint for IAudioEndpointVolume {
    type Error = windows::core::Error;

    fn read(&self) -> Result<(f32, bool)> {
        unsafe {
            Ok((
                self.GetMasterVolumeLevelScalar()?,
                self.GetMute()?.as_bool(),
            ))
        }
    }

    fn set_volume(&self, value: f32) -> Result<()> {
        unsafe { self.SetMasterVolumeLevelScalar(value, null()) }
    }

    fn set_mute(&self, muted: bool) -> Result<()> {
        unsafe { self.SetMute(muted, null()) }
    }
}
