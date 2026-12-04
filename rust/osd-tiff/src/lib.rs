//! OpenSeadragon's TIFF decoder, `osd_tiff.wasm` (on the `tiff` crate).
//!
//! `osd_decode` decodes the first image of the file at its own bit depth (8
//! or 16 bits; grey, grey + alpha, RGB or RGBA), so high-bit-depth data
//! reaches the window/level step (`ImageOps.windowLevel`) intact.
//! Compression: none, LZW, Deflate, PackBits.

use std::io::Cursor;

use osd_abi::image::{DecodedImage, check_size, publish, u16_to_bytes};
use tiff::ColorType;
use tiff::decoder::{Decoder, DecodingResult};

fn tiff_error(error: tiff::TiffError) -> String {
    format!("TIFF: {error}")
}

/// Decodes the first image of a TIFF file.
pub fn decode(bytes: &[u8]) -> Result<DecodedImage, String> {
    let mut decoder = Decoder::new(Cursor::new(bytes)).map_err(tiff_error)?;
    let (width, height) = decoder.dimensions().map_err(tiff_error)?;
    check_size(width, height)?;
    let (channels, bit_depth) = match decoder.colortype().map_err(tiff_error)? {
        ColorType::Gray(depth) => (1, depth),
        ColorType::GrayA(depth) => (2, depth),
        ColorType::RGB(depth) => (3, depth),
        ColorType::RGBA(depth) => (4, depth),
        other => return Err(format!("TIFF: color type {other:?} is not supported")),
    };
    let data = match (decoder.read_image().map_err(tiff_error)?, bit_depth) {
        (DecodingResult::U8(samples), 8) => samples,
        (DecodingResult::U16(samples), 16) => u16_to_bytes(&samples),
        _ => {
            return Err(format!(
                "TIFF: {bit_depth}-bit samples are not supported (8 or 16)"
            ));
        }
    };
    Ok(DecodedImage {
        width,
        height,
        channels,
        bit_depth: bit_depth as u32,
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
