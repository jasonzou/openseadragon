//! OpenSeadragon's JPEG 2000 decoder, `osd_jp2.wasm` (on `hayro-jpeg2000`).
//!
//! `osd_decode` decodes a JP2 file or a raw codestream to 8-bit samples:
//! grey or RGB, with alpha when the image has one (the decoder scales other
//! bit depths to 8 bits).

use hayro_jpeg2000::{ColorSpace, DecodeSettings, DecoderContext, Image};
use osd_abi::image::{DecodedImage, check_size, publish};

/// Decodes a JPEG 2000 file (JP2) or codestream (J2K).
pub fn decode(bytes: &[u8]) -> Result<DecodedImage, String> {
    let image = Image::new(bytes, &DecodeSettings::default())
        .map_err(|error| format!("JPEG 2000: {error}"))?;
    let (width, height) = (image.width(), image.height());
    check_size(width, height)?;
    let colors = match image.color_space() {
        ColorSpace::CMYK => return Err("JPEG 2000: CMYK images are not supported".into()),
        other => other.num_channels() as u32,
    };
    if colors != 1 && colors != 3 {
        return Err(format!(
            "JPEG 2000: {colors} color channels are not supported"
        ));
    }
    let channels = colors + image.has_alpha() as u32;
    let mut context = DecoderContext::default();
    let decoded = image
        .decode(&mut context)
        .map_err(|error| format!("JPEG 2000: {error}"))?;
    if decoded.components().len() != channels as usize {
        return Err(format!(
            "JPEG 2000: {} components for {channels} channels",
            decoded.components().len()
        ));
    }
    Ok(DecodedImage {
        width,
        height,
        channels,
        bit_depth: 8,
        data: decoded.data_u8(),
    })
}

/// Decodes the `len` bytes at `ptr`; returns an image handle, or 0 with the
/// reason in the last error.
///
/// # Safety
///
/// `ptr` and `len` must describe bytes JS wrote after [`osd_abi::osd_alloc`].
#[unsafe(no_mangle)]
pub unsafe extern "C" fn osd_decode(ptr: *const u8, len: usize) -> u32 {
    // SAFETY: the caller passes an allocation from osd_alloc.
    publish(decode(unsafe { osd_abi::input(ptr, len) }))
}
