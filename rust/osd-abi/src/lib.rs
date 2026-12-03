//! The raw ABI shared by every OpenSeadragon WebAssembly module.
//!
//! The modules export plain C-ABI functions that take and return numbers, so
//! the TypeScript loader (`src/wasm/loader.ts`) needs no generated glue:
//!
//! - JS allocates input with [`osd_alloc`], copies the bytes in, calls the
//!   module, and releases the input with [`osd_free`].
//! - A function that fails returns its error value (documented per function)
//!   and leaves a UTF-8 message at [`osd_last_error_ptr`] /
//!   [`osd_last_error_len`], valid until the next call.
//! - The loader refuses a module whose [`osd_abi_version`] differs from its
//!   own.
//!
//! A module crate links these exports in with `use osd_abi as _;`.

use std::alloc::{Layout, alloc, dealloc};
use std::cell::RefCell;

/// The version of this ABI. Change it on any incompatible change, together
/// with `ABI_VERSION` in `src/wasm/loader.ts`.
pub const ABI_VERSION: u32 = 1;

thread_local! {
    static LAST_ERROR: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

/// Records `message` as the last error, for [`osd_last_error_ptr`].
pub fn set_last_error(message: &str) {
    LAST_ERROR.with(|error| {
        let mut error = error.borrow_mut();
        error.clear();
        error.extend_from_slice(message.as_bytes());
    });
}

/// Clears the last error.
pub fn clear_last_error() {
    LAST_ERROR.with(|error| error.borrow_mut().clear());
}

/// The last error recorded with [`set_last_error`], or an empty string.
pub fn last_error() -> String {
    LAST_ERROR.with(|error| String::from_utf8_lossy(&error.borrow()).into_owned())
}

fn byte_layout(len: usize) -> Option<Layout> {
    if len == 0 {
        return None;
    }
    Layout::array::<u8>(len).ok()
}

/// Allocates `len` bytes for JS to write input into. Returns null when the
/// memory cannot grow; for `len == 0` returns a dangling, non-null pointer
/// that must not be written to.
#[unsafe(no_mangle)]
pub extern "C" fn osd_alloc(len: usize) -> *mut u8 {
    match byte_layout(len) {
        // SAFETY: the layout has a non-zero size.
        Some(layout) => unsafe { alloc(layout) },
        None => std::ptr::NonNull::<u8>::dangling().as_ptr(),
    }
}

/// Releases memory from [`osd_alloc`].
///
/// # Safety
///
/// `ptr` and `len` must come from one [`osd_alloc`] call, and the memory
/// must not be released twice. A null `ptr` or a zero `len` does nothing.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn osd_free(ptr: *mut u8, len: usize) {
    if ptr.is_null() {
        return;
    }
    if let Some(layout) = byte_layout(len) {
        // SAFETY: the caller passes a pointer and length from osd_alloc.
        unsafe { dealloc(ptr, layout) };
    }
}

/// The address of the last error message (UTF-8, [`osd_last_error_len`]
/// bytes), valid until the next call into the module.
#[unsafe(no_mangle)]
pub extern "C" fn osd_last_error_ptr() -> *const u8 {
    LAST_ERROR.with(|error| error.borrow().as_ptr())
}

/// The length in bytes of the last error message; 0 if there is none.
#[unsafe(no_mangle)]
pub extern "C" fn osd_last_error_len() -> usize {
    LAST_ERROR.with(|error| error.borrow().len())
}

/// The ABI version the module was built with ([`ABI_VERSION`]).
#[unsafe(no_mangle)]
pub extern "C" fn osd_abi_version() -> u32 {
    ABI_VERSION
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn alloc_and_free_round_trip() {
        let len = 1024;
        let ptr = osd_alloc(len);
        assert!(!ptr.is_null());
        // SAFETY: ptr points to len writable bytes from osd_alloc.
        unsafe {
            std::ptr::write_bytes(ptr, 0xAB, len);
            assert_eq!(*ptr.add(len - 1), 0xAB);
            osd_free(ptr, len);
        }
    }

    #[test]
    fn zero_length_and_null_are_harmless() {
        let ptr = osd_alloc(0);
        assert!(!ptr.is_null());
        // SAFETY: zero length and null pointers are documented no-ops.
        unsafe {
            osd_free(ptr, 0);
            osd_free(std::ptr::null_mut(), 16);
        }
    }

    #[test]
    fn last_error_is_set_read_and_cleared() {
        set_last_error("bad tile: é");
        assert_eq!(osd_last_error_len(), "bad tile: é".len());
        // SAFETY: the pointer and length describe the stored message.
        let bytes =
            unsafe { std::slice::from_raw_parts(osd_last_error_ptr(), osd_last_error_len()) };
        assert_eq!(bytes, "bad tile: é".as_bytes());
        assert_eq!(last_error(), "bad tile: é");
        clear_last_error();
        assert_eq!(osd_last_error_len(), 0);
    }

    #[test]
    fn reports_the_abi_version() {
        assert_eq!(osd_abi_version(), ABI_VERSION);
    }
}
