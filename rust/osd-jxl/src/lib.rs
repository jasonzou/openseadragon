//! OpenSeadragon's JPEG XL decoder, `osd_jxl.wasm` (on `jxl-oxide`).
//!
//! `osd_decode` renders the first frame to 8-bit samples: grey or RGB, with
//! alpha when the image has one. The decoded image is read through the
//! `osd_image_*` exports of `osd-abi`.

use jxl_oxide::JxlImage;
use osd_abi::image::{DecodedImage, check_size, publish};

/// Decodes a JPEG XL codestream or container.
pub fn decode(bytes: &[u8]) -> Result<DecodedImage, String> {
    let image = JxlImage::builder()
        .read(bytes)
        .map_err(|error| format!("JPEG XL: {error}"))?;
    check_size(image.width(), image.height())?;
    if image.pixel_format().has_black() {
        return Err("JPEG XL: CMYK images are not supported".into());
    }
    let render = image
        .render_frame(0)
        .map_err(|error| format!("JPEG XL: {error}"))?;
    let mut stream = render.stream();
    let (width, height, channels) = (stream.width(), stream.height(), stream.channels());
    check_size(width, height)?;
    if !(1..=4).contains(&channels) {
        return Err(format!("JPEG XL: {channels} channels are not supported"));
    }
    let mut data = vec![0u8; width as usize * height as usize * channels as usize];
    stream.write_to_buffer(&mut data);
    Ok(DecodedImage {
        width,
        height,
        channels,
        bit_depth: 8,
        data,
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
