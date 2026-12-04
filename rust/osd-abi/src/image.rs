//! Decoded images, kept by the module until JS has copied them out.
//!
//! A codec module exports `osd_decode(ptr, len) -> u32`, which decodes the
//! encoded bytes JS passed in and returns a handle from [`publish`] (0 on
//! error, with the message in the last error). JS reads the image through
//! the `osd_image_*` exports below and releases it with [`osd_image_free`].
//!
//! The pixels are interleaved, rows top to bottom, with no padding:
//! `channels` samples per pixel (1 grey, 2 grey + alpha, 3 RGB, 4 RGBA;
//! alpha not premultiplied), each `bit_depth` bits (8, or 16 stored as
//! little-endian `u16`, wasm's byte order).

use std::cell::RefCell;

/// A decoded image, in the layout described in the module documentation.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DecodedImage {
    pub width: u32,
    pub height: u32,
    pub channels: u32,
    pub bit_depth: u32,
    pub data: Vec<u8>,
}

impl DecodedImage {
    /// Checks that the fields describe `data`, so JS can trust them.
    pub fn validate(&self) -> Result<(), String> {
        if self.width == 0 || self.height == 0 {
            return Err(format!("empty image ({}x{})", self.width, self.height));
        }
        if !(1..=4).contains(&self.channels) {
            return Err(format!("unsupported channel count {}", self.channels));
        }
        if self.bit_depth != 8 && self.bit_depth != 16 {
            return Err(format!("unsupported bit depth {}", self.bit_depth));
        }
        let expected = (self.width as u64)
            * (self.height as u64)
            * (self.channels as u64)
            * (self.bit_depth as u64 / 8);
        if self.data.len() as u64 != expected {
            return Err(format!(
                "{} bytes of pixels for {}x{}x{} at {} bits",
                self.data.len(),
                self.width,
                self.height,
                self.channels,
                self.bit_depth
            ));
        }
        Ok(())
    }
}

/// The most pixels a decoder accepts (64 Mi, e.g. 8192 x 8192). Tiles are far
/// smaller; the limit keeps a hostile header from exhausting the memory.
pub const MAX_PIXELS: u64 = 1 << 26;

/// Refuses an empty image or one larger than [`MAX_PIXELS`], before a decoder
/// allocates for it.
pub fn check_size(width: u32, height: u32) -> Result<(), String> {
    let pixels = width as u64 * height as u64;
    if pixels == 0 {
        return Err(format!("empty image ({width}x{height})"));
    }
    if pixels > MAX_PIXELS {
        return Err(format!(
            "image too large ({width}x{height}, at most {MAX_PIXELS} pixels)"
        ));
    }
    Ok(())
}

/// Packs 16-bit samples as little-endian bytes, the layout of
/// [`DecodedImage::data`].
pub fn u16_to_bytes(samples: &[u16]) -> Vec<u8> {
    let mut bytes = Vec::with_capacity(samples.len() * 2);
    for sample in samples {
        bytes.extend_from_slice(&sample.to_le_bytes());
    }
    bytes
}

thread_local! {
    static IMAGES: RefCell<Vec<Option<DecodedImage>>> = const { RefCell::new(Vec::new()) };
}

/// Stores a decoder's result and returns its handle (1 or more), or records
/// the error (an invalid image is one) and returns 0.
pub fn publish(result: Result<DecodedImage, String>) -> u32 {
    let image = match result.and_then(|image| image.validate().map(|()| image)) {
        Ok(image) => image,
        Err(message) => {
            crate::set_last_error(&message);
            return 0;
        }
    };
    crate::clear_last_error();
    IMAGES.with(|images| {
        let mut images = images.borrow_mut();
        let index = match images.iter().position(Option::is_none) {
            Some(free) => {
                images[free] = Some(image);
                free
            }
            None => {
                images.push(Some(image));
                images.len() - 1
            }
        };
        index as u32 + 1
    })
}

fn with_image<T>(handle: u32, default: T, read: impl FnOnce(&DecodedImage) -> T) -> T {
    IMAGES.with(|images| {
        let images = images.borrow();
        match handle
            .checked_sub(1)
            .and_then(|index| images.get(index as usize))
        {
            Some(Some(image)) => read(image),
            _ => default,
        }
    })
}

/// The number of images not yet freed; for tests.
pub fn live_images() -> usize {
    IMAGES.with(|images| images.borrow().iter().filter(|slot| slot.is_some()).count())
}

/// The width in pixels; 0 for an unknown handle.
#[unsafe(no_mangle)]
pub extern "C" fn osd_image_width(handle: u32) -> u32 {
    with_image(handle, 0, |image| image.width)
}

/// The height in pixels; 0 for an unknown handle.
#[unsafe(no_mangle)]
pub extern "C" fn osd_image_height(handle: u32) -> u32 {
    with_image(handle, 0, |image| image.height)
}

/// Samples per pixel (1 to 4); 0 for an unknown handle.
#[unsafe(no_mangle)]
pub extern "C" fn osd_image_channels(handle: u32) -> u32 {
    with_image(handle, 0, |image| image.channels)
}

/// Bits per sample (8 or 16); 0 for an unknown handle.
#[unsafe(no_mangle)]
pub extern "C" fn osd_image_bit_depth(handle: u32) -> u32 {
    with_image(handle, 0, |image| image.bit_depth)
}

/// The address of the pixels, valid until [`osd_image_free`] (memory growth
/// does not move them, but it detaches JS views: take one after the call).
/// Null for an unknown handle.
#[unsafe(no_mangle)]
pub extern "C" fn osd_image_data_ptr(handle: u32) -> *const u8 {
    with_image(handle, std::ptr::null(), |image| image.data.as_ptr())
}

/// The length of the pixels in bytes; 0 for an unknown handle.
#[unsafe(no_mangle)]
pub extern "C" fn osd_image_data_len(handle: u32) -> usize {
    with_image(handle, 0, |image| image.data.len())
}

/// Releases an image. An unknown or already freed handle does nothing.
#[unsafe(no_mangle)]
pub extern "C" fn osd_image_free(handle: u32) {
    IMAGES.with(|images| {
        let mut images = images.borrow_mut();
        if let Some(slot) = handle
            .checked_sub(1)
            .and_then(|index| images.get_mut(index as usize))
        {
            *slot = None;
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    fn grey(width: u32, height: u32) -> DecodedImage {
        DecodedImage {
            width,
            height,
            channels: 1,
            bit_depth: 8,
            data: vec![7; (width * height) as usize],
        }
    }

    #[test]
    fn publishes_reads_and_frees() {
        let handle = publish(Ok(grey(3, 2)));
        assert_ne!(handle, 0);
        assert_eq!(osd_image_width(handle), 3);
        assert_eq!(osd_image_height(handle), 2);
        assert_eq!(osd_image_channels(handle), 1);
        assert_eq!(osd_image_bit_depth(handle), 8);
        assert_eq!(osd_image_data_len(handle), 6);
        assert!(!osd_image_data_ptr(handle).is_null());
        let before = live_images();
        osd_image_free(handle);
        assert_eq!(live_images(), before - 1);
        assert_eq!(osd_image_width(handle), 0);
        assert!(osd_image_data_ptr(handle).is_null());
        osd_image_free(handle);
        osd_image_free(0);
    }

    #[test]
    fn checks_sizes_and_packs_u16() {
        assert!(check_size(8192, 8192).is_ok());
        assert!(check_size(8193, 8192).unwrap_err().contains("too large"));
        assert!(check_size(0, 1).unwrap_err().contains("empty"));
        assert_eq!(u16_to_bytes(&[0x0102, 0xA0B0]), vec![2, 1, 0xB0, 0xA0]);
    }

    #[test]
    fn reuses_freed_slots() {
        let first = publish(Ok(grey(1, 1)));
        osd_image_free(first);
        let second = publish(Ok(grey(1, 1)));
        assert_eq!(first, second);
        osd_image_free(second);
    }

    #[test]
    fn errors_and_invalid_images_return_zero() {
        assert_eq!(publish(Err("bad header".into())), 0);
        assert_eq!(crate::last_error(), "bad header");
        let mut wrong = grey(2, 2);
        wrong.data.pop();
        assert_eq!(publish(Ok(wrong)), 0);
        assert!(crate::last_error().contains("3 bytes of pixels"));
        assert_eq!(publish(Ok(grey(0, 5))), 0);
        let mut deep = grey(1, 1);
        deep.bit_depth = 32;
        assert_eq!(publish(Ok(deep)), 0);
    }
}
