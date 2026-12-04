//! The kernels behind `OpenSeadragon.ImageOps` (`src/imageops.ts`).
//!
//! Every operation is a table lookup: TypeScript computes the table (the
//! arithmetic, in doubles, once per call) and both twins apply it, so the
//! TypeScript and WebAssembly results are identical byte for byte. The
//! buffers are RGBA, 8 bits per sample, as in `ImageData.data`; alpha is
//! never changed. Lookups are gathers, which `simd128` lacks, so the module
//! is built without it.
//!
//! The exports return 0, or -1 with the reason in the last error.

use osd_abi::{clear_last_error, input, input_mut, set_last_error};

/// Grey level of an RGB pixel: Rec. 601 weights in 8-bit fixed point
/// (77 + 150 + 29 = 256), rounded. `luminance` in `src/imageops.ts`.
#[inline]
pub fn luminance(r: u8, g: u8, b: u8) -> u8 {
    ((77 * r as u32 + 150 * g as u32 + 29 * b as u32 + 128) >> 8) as u8
}

/// Applies one 256-entry table per color channel (`lut` holds red, green,
/// then blue) to RGBA pixels.
pub fn apply_lut(pixels: &mut [u8], lut: &[u8; 768]) {
    for pixel in pixels.as_chunks_mut::<4>().0.iter_mut() {
        pixel[0] = lut[pixel[0] as usize];
        pixel[1] = lut[256 + pixel[1] as usize];
        pixel[2] = lut[512 + pixel[2] as usize];
    }
}

/// Replaces each RGBA pixel by the color the table gives for its grey level
/// (`lut` holds 256 RGB triplets).
pub fn colormap(pixels: &mut [u8], lut: &[u8; 768]) {
    for pixel in pixels.as_chunks_mut::<4>().0.iter_mut() {
        let index = 3 * luminance(pixel[0], pixel[1], pixel[2]) as usize;
        pixel[0] = lut[index];
        pixel[1] = lut[index + 1];
        pixel[2] = lut[index + 2];
    }
}

/// Converts raw samples (1 to 4 channels, 8 or 16 bits) to RGBA: each color
/// sample goes through `lut` (one entry per possible sample value), grey is
/// copied to red, green and blue, a 16-bit alpha keeps its high byte, and a
/// missing alpha is opaque.
pub fn raw_to_rgba(
    source: &[u8],
    channels: usize,
    bit_depth: u32,
    lut: &[u8],
    target: &mut [u8],
) -> Result<(), String> {
    if !(1..=4).contains(&channels) {
        return Err(format!("unsupported channel count {channels}"));
    }
    let bytes = match bit_depth {
        8 => 1,
        16 => 2,
        _ => return Err(format!("unsupported bit depth {bit_depth}")),
    };
    if lut.len() != 1 << bit_depth {
        return Err(format!(
            "a {bit_depth}-bit table has {} entries, not {}",
            1usize << bit_depth,
            lut.len()
        ));
    }
    let stride = channels * bytes;
    if !source.len().is_multiple_of(stride) || target.len() != source.len() / stride * 4 {
        return Err(format!(
            "{} source bytes and {} target bytes do not match {channels} channels of {bit_depth} bits",
            source.len(),
            target.len()
        ));
    }
    let sample = |pixel: &[u8], index: usize| -> usize {
        if bytes == 1 {
            pixel[index] as usize
        } else {
            u16::from_le_bytes([pixel[2 * index], pixel[2 * index + 1]]) as usize
        }
    };
    let alpha = |value: usize| -> u8 {
        if bytes == 1 {
            value as u8
        } else {
            (value >> 8) as u8
        }
    };
    for (pixel, out) in source
        .chunks_exact(stride)
        .zip(target.as_chunks_mut::<4>().0.iter_mut())
    {
        match channels {
            1 | 2 => {
                let grey = lut[sample(pixel, 0)];
                out[0] = grey;
                out[1] = grey;
                out[2] = grey;
                out[3] = if channels == 2 {
                    alpha(sample(pixel, 1))
                } else {
                    255
                };
            }
            _ => {
                out[0] = lut[sample(pixel, 0)];
                out[1] = lut[sample(pixel, 1)];
                out[2] = lut[sample(pixel, 2)];
                out[3] = if channels == 4 {
                    alpha(sample(pixel, 3))
                } else {
                    255
                };
            }
        }
    }
    Ok(())
}

fn status(result: Result<(), String>) -> i32 {
    match result {
        Ok(()) => {
            clear_last_error();
            0
        }
        Err(message) => {
            set_last_error(&message);
            -1
        }
    }
}

fn rgba<'a>(ptr: *mut u8, len: usize) -> Result<&'a mut [u8], String> {
    if !len.is_multiple_of(4) {
        return Err(format!("{len} bytes are not RGBA pixels"));
    }
    // SAFETY: the export's caller passes an allocation from osd_alloc.
    Ok(unsafe { input_mut(ptr, len) })
}

fn table<'a>(ptr: *const u8) -> Result<&'a [u8; 768], String> {
    // SAFETY: the export's caller passes 768 bytes from osd_alloc.
    unsafe { input(ptr, 768) }
        .try_into()
        .map_err(|_| "missing table".to_string())
}

/// [`apply_lut`] on the `len` bytes at `pixels`, in place.
///
/// # Safety
///
/// `pixels`/`len` and `lut` (768 bytes) must be allocations from
/// [`osd_abi::osd_alloc`].
#[unsafe(no_mangle)]
pub unsafe extern "C" fn osd_apply_lut(pixels: *mut u8, len: usize, lut: *const u8) -> i32 {
    status(rgba(pixels, len).and_then(|pixels| {
        apply_lut(pixels, table(lut)?);
        Ok(())
    }))
}

/// [`colormap`] on the `len` bytes at `pixels`, in place.
///
/// # Safety
///
/// As for [`osd_apply_lut`].
#[unsafe(no_mangle)]
pub unsafe extern "C" fn osd_colormap(pixels: *mut u8, len: usize, lut: *const u8) -> i32 {
    status(rgba(pixels, len).and_then(|pixels| {
        colormap(pixels, table(lut)?);
        Ok(())
    }))
}

/// [`raw_to_rgba`] from `source_len` bytes at `source` to `pixels * 4` bytes
/// at `target`; `lut` has `1 << bit_depth` entries.
///
/// # Safety
///
/// `source`, `lut` and `target` must be allocations from
/// [`osd_abi::osd_alloc`] of the sizes given.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn osd_raw_to_rgba(
    source: *const u8,
    source_len: usize,
    channels: u32,
    bit_depth: u32,
    lut: *const u8,
    target: *mut u8,
    target_len: usize,
) -> i32 {
    let lut_len = match bit_depth {
        8 | 16 => 1usize << bit_depth,
        _ => 0,
    };
    // SAFETY: the caller passes allocations of the sizes given.
    let (source, lut, target) = unsafe {
        (
            input(source, source_len),
            input(lut, lut_len),
            input_mut(target, target_len),
        )
    };
    status(raw_to_rgba(
        source,
        channels as usize,
        bit_depth,
        lut,
        target,
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn identity() -> [u8; 768] {
        std::array::from_fn(|i| (i % 256) as u8)
    }

    #[test]
    fn luminance_spans_the_range() {
        assert_eq!(luminance(0, 0, 0), 0);
        assert_eq!(luminance(255, 255, 255), 255);
        assert_eq!(luminance(255, 0, 0), 77);
        assert_eq!(luminance(0, 255, 0), 149);
    }

    #[test]
    fn lut_changes_color_but_not_alpha() {
        let mut lut = identity();
        lut[10] = 99;
        lut[256 + 20] = 98;
        lut[512 + 30] = 97;
        let mut pixels = [10, 20, 30, 40, 10, 10, 10, 10];
        apply_lut(&mut pixels, &lut);
        assert_eq!(pixels, [99, 98, 97, 40, 99, 10, 10, 10]);
    }

    #[test]
    fn colormap_uses_the_grey_level() {
        let mut lut = [0u8; 768];
        lut[3 * 255..].copy_from_slice(&[1, 2, 3]);
        let mut pixels = [255, 255, 255, 9, 0, 0, 0, 8];
        colormap(&mut pixels, &lut);
        assert_eq!(pixels, [1, 2, 3, 9, 0, 0, 0, 8]);
    }

    #[test]
    fn raw_16_bit_grey_alpha() {
        let lut: Vec<u8> = (0..65536).map(|v| (v >> 8) as u8).collect();
        let source = [0x00, 0x80, 0xFF, 0x7F];
        let mut target = [0u8; 4];
        raw_to_rgba(&source, 2, 16, &lut, &mut target).unwrap();
        assert_eq!(target, [0x80, 0x80, 0x80, 0x7F]);
    }

    #[test]
    fn raw_8_bit_rgb_is_opaque() {
        let lut: Vec<u8> = (0..256).map(|v| 255 - v as u8).collect();
        let mut target = [0u8; 8];
        raw_to_rgba(&[0, 1, 2, 255, 254, 253], 3, 8, &lut, &mut target).unwrap();
        assert_eq!(target, [255, 254, 253, 255, 0, 1, 2, 255]);
    }

    #[test]
    fn raw_rejects_bad_shapes() {
        let lut = vec![0u8; 256];
        let mut target = [0u8; 4];
        assert!(raw_to_rgba(&[0, 0], 3, 8, &lut, &mut target).is_err());
        assert!(raw_to_rgba(&[0], 5, 8, &lut, &mut target).is_err());
        assert!(raw_to_rgba(&[0], 1, 12, &lut, &mut target).is_err());
        assert!(raw_to_rgba(&[0, 0], 1, 16, &lut, &mut target).is_err());
    }

    #[test]
    fn exports_report_errors() {
        let lut = identity();
        let mut pixels = [1u8, 2, 3];
        // SAFETY: the pointers describe live arrays of the sizes given.
        unsafe {
            assert_eq!(osd_apply_lut(pixels.as_mut_ptr(), 3, lut.as_ptr()), -1);
            assert!(osd_abi::last_error().contains("RGBA"));
            assert_eq!(osd_colormap(pixels.as_mut_ptr(), 0, lut.as_ptr()), 0);
        }
    }
}
