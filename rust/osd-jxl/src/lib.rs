//! OpenSeadragon's JPEG XL decoder, `osd_jxl.wasm` (on jxl-rs, the `jxl`
//! crate developed inside the libjxl project).
//!
//! `osd_decode` decodes the first frame to 8-bit samples: grey or RGB, with
//! alpha when the image has an alpha channel. The decoded image is read
//! through the `osd_image_*` exports of `osd-abi`.

use jxl::api::{
    Event, ExtraChannel, JxlColorType, JxlDataFormat, JxlDecoder, JxlDecoderOptions,
    JxlOutputBuffer, JxlPixelFormat,
};
use osd_abi::image::{DecodedImage, check_size, publish};

fn jxl_error(error: impl std::fmt::Display) -> String {
    format!("JPEG XL: {error}")
}

/// Decodes a JPEG XL codestream or container.
pub fn decode(bytes: &[u8]) -> Result<DecodedImage, String> {
    let mut decoder = JxlDecoder::new(JxlDecoderOptions::default());
    let mut input: &[u8] = bytes;
    match decoder.process(&mut input, None, None) {
        Ok(Event::BasicInfo) => {}
        Ok(Event::NeedMoreInput { .. }) => return Err("JPEG XL: truncated data".into()),
        Ok(other) => return Err(format!("JPEG XL: unexpected event {other:?}")),
        Err(error) => return Err(jxl_error(error)),
    }
    let info = decoder
        .basic_info()
        .ok_or_else(|| "JPEG XL: no image header".to_string())?;
    let (width, height) = info.size;
    let (width, height) = (
        u32::try_from(width).map_err(jxl_error)?,
        u32::try_from(height).map_err(jxl_error)?,
    );
    check_size(width, height)?;
    let extra_channels = info.extra_channels.len();
    if info
        .extra_channels
        .iter()
        .any(|channel| channel.ec_type == ExtraChannel::Black)
    {
        return Err("JPEG XL: CMYK images are not supported".into());
    }
    let has_alpha = info
        .extra_channels
        .iter()
        .any(|channel| channel.ec_type == ExtraChannel::Alpha);
    let grey = decoder
        .current_pixel_format()
        .is_some_and(|format| format.color_type.is_grayscale());
    let color_type = match (grey, has_alpha) {
        (true, false) => JxlColorType::Grayscale,
        (true, true) => JxlColorType::GrayscaleAlpha,
        (false, false) => JxlColorType::Rgb,
        (false, true) => JxlColorType::Rgba,
    };
    let channels = color_type.samples_per_pixel();
    decoder
        .set_pixel_format(JxlPixelFormat {
            color_type,
            color_data_format: Some(JxlDataFormat::U8 { bit_depth: 8 }),
            extra_channel_format: vec![None; extra_channels],
        })
        .map_err(jxl_error)?;

    let row = width as usize * channels;
    let mut data = vec![0u8; row * height as usize];
    {
        let mut buffer = JxlOutputBuffer::new_with_stride(&mut data, height as usize, row, row);
        loop {
            match decoder.process(&mut input, Some(std::slice::from_mut(&mut buffer)), None) {
                Ok(Event::FrameComplete { .. }) | Ok(Event::Complete) => break,
                Ok(Event::NeedMoreInput { .. }) => {
                    return Err("JPEG XL: truncated data".into());
                }
                Ok(_) => {}
                Err(error) => return Err(jxl_error(error)),
            }
        }
        decoder
            .flush_pixels(std::slice::from_mut(&mut buffer), None)
            .map_err(jxl_error)?;
    }
    Ok(DecodedImage {
        width,
        height,
        channels: channels as u32,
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
