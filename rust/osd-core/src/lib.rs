//! OpenSeadragon's core WebAssembly module, `osd_core.wasm`.
//!
//! For now it only reports its version, which proves the build, the loader
//! and the fallback end to end. Image operations and tile math come later,
//! each next to its TypeScript twin.

// Links the shared exports (memory, errors, ABI version) into this module.
use osd_abi as _;

const fn parse_component(text: &str) -> u32 {
    let bytes = text.as_bytes();
    let mut value = 0;
    let mut i = 0;
    while i < bytes.len() {
        value = value * 10 + (bytes[i] - b'0') as u32;
        i += 1;
    }
    value
}

/// The crate version, packed as `major << 16 | minor << 8 | patch`.
pub const VERSION: u32 = (parse_component(env!("CARGO_PKG_VERSION_MAJOR")) << 16)
    | (parse_component(env!("CARGO_PKG_VERSION_MINOR")) << 8)
    | parse_component(env!("CARGO_PKG_VERSION_PATCH"));

/// The module version, packed as `major << 16 | minor << 8 | patch`
/// (`0.1.0` is `0x000100`).
#[unsafe(no_mangle)]
pub extern "C" fn version() -> u32 {
    VERSION
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn version_matches_the_crate_version() {
        let unpacked = format!(
            "{}.{}.{}",
            version() >> 16,
            (version() >> 8) & 0xff,
            version() & 0xff
        );
        assert_eq!(unpacked, env!("CARGO_PKG_VERSION"));
    }
}
