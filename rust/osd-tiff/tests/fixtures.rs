//! Decodes every .tif fixture of test/data/codecs and compares the samples
//! with the SHA-256 that ImageMagick's decoder gave (expected.json, written by
//! make-fixtures.py).

use std::path::PathBuf;

use sha2::{Digest, Sha256};

fn fixtures() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../test/data/codecs")
}

#[test]
fn decodes_like_the_reference_decoder() {
    let expected: serde_json::Value =
        serde_json::from_slice(&std::fs::read(fixtures().join("expected.json")).unwrap()).unwrap();
    let mut checked = 0;
    for (name, want) in expected.as_object().unwrap() {
        if !name.ends_with(".tif") {
            continue;
        }
        let image = osd_tiff::decode(&std::fs::read(fixtures().join(name)).unwrap())
            .unwrap_or_else(|error| panic!("{name}: {error}"));
        assert_eq!(
            image.width as u64,
            want["width"].as_u64().unwrap(),
            "{name}"
        );
        assert_eq!(
            image.height as u64,
            want["height"].as_u64().unwrap(),
            "{name}"
        );
        assert_eq!(
            image.channels as u64,
            want["channels"].as_u64().unwrap(),
            "{name}"
        );
        assert_eq!(
            image.bit_depth as u64,
            want["bitDepth"].as_u64().unwrap(),
            "{name}"
        );
        let digest = format!("{:x}", Sha256::digest(&image.data));
        assert_eq!(digest, want["sha256"].as_str().unwrap(), "{name}");
        checked += 1;
    }
    assert!(checked >= 3, "only {checked} fixtures");
}

#[test]
fn reports_corrupt_and_empty_input() {
    let corrupt = std::fs::read(fixtures().join("corrupt.tif")).unwrap();
    assert!(osd_tiff::decode(&corrupt).is_err());
    assert!(osd_tiff::decode(&[]).is_err());
}

#[test]
fn exports_return_a_handle_or_zero() {
    let bytes = std::fs::read(fixtures().join("rgb8.tif")).unwrap();
    // SAFETY: the pointer and length describe a live Vec.
    let handle = unsafe { osd_tiff::osd_decode(bytes.as_ptr(), bytes.len()) };
    assert_ne!(handle, 0);
    assert_eq!(osd_abi::image::osd_image_width(handle), 64);
    osd_abi::image::osd_image_free(handle);
    // SAFETY: as above.
    let failed = unsafe { osd_tiff::osd_decode(bytes.as_ptr(), 10) };
    assert_eq!(failed, 0);
    assert!(!osd_abi::last_error().is_empty());
}
