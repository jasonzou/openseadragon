//! The raw ABI shared by every OpenSeadragon WebAssembly module.
//!
//! The modules export plain C-ABI functions that take and return numbers, so
//! the TypeScript side (`src/wasm/loader.ts` loads, `src/wasm/call.ts` calls)
//! needs no generated glue.
//!
//! # Conventions
//!
//! - **Input.** JS allocates input with [`osd_alloc`], copies the bytes in,
//!   calls the module, and releases the input with [`osd_free`] in a
//!   `finally`: wasm memory never shrinks, so a skipped free leaks for the
//!   life of the page. A function reads its input through [`input`] or
//!   [`input_mut`], which accept the dangling pointer of an empty allocation.
//! - **Output.** A function that writes into a buffer of known size takes a
//!   destination that JS allocated, like its input. A function whose output
//!   size is only known after the work (a decoder) keeps the output itself
//!   and returns a handle: [`image`] holds decoded images until JS calls
//!   `osd_image_free`. JS copies the output out before it frees it.
//! - **Memory growth.** Any call may grow the memory, which detaches every
//!   view JS holds on the old `memory.buffer`: JS takes a fresh view after
//!   each call, never before.
//! - **Errors.** A function that fails returns its error value (documented
//!   per function: 0 for a handle, a negative number for a status) and
//!   leaves a UTF-8 message at [`osd_last_error_ptr`] /
//!   [`osd_last_error_len`], valid until the next call.
//! - **No panics.** The modules are built with `panic = "abort"`, so a panic
//!   traps: JS sees a `RuntimeError`, the call's allocations leak, and the
//!   instance is dropped. Exports validate their arguments and return errors
//!   instead of panicking (no `unwrap`, no unchecked indexing on untrusted
//!   sizes); a panic left inside a third-party decoder costs one instance,
//!   not the page.
//! - **Versions.** The loader refuses a module whose [`osd_abi_version`]
//!   differs from its own. Adding exports is compatible; changing the
//!   meaning of one bumps [`ABI_VERSION`].
//!
//! A module crate links these exports in with `use osd_abi as _;`.

#[cfg(feature = "image")]
pub mod image;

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

/// The `len` bytes at `ptr`, as JS passed them; empty for a zero `len` (whose
/// pointer may be the dangling one [`osd_alloc`] returns) or a null `ptr`.
///
/// # Safety
///
/// Unless `len` is 0 or `ptr` is null, `ptr` must point to `len` readable
/// bytes that stay valid and unmodified for `'a`.
pub unsafe fn input<'a>(ptr: *const u8, len: usize) -> &'a [u8] {
    if ptr.is_null() || len == 0 {
        return &[];
    }
    // SAFETY: the caller guarantees ptr points to len readable bytes.
    unsafe { std::slice::from_raw_parts(ptr, len) }
}

/// Like [`input`], for a buffer the function writes to.
///
/// # Safety
///
/// Unless `len` is 0 or `ptr` is null, `ptr` must point to `len` writable
/// bytes that nothing else accesses for `'a`.
pub unsafe fn input_mut<'a>(ptr: *mut u8, len: usize) -> &'a mut [u8] {
    if ptr.is_null() || len == 0 {
        return &mut [];
    }
    // SAFETY: the caller guarantees ptr points to len writable bytes.
    unsafe { std::slice::from_raw_parts_mut(ptr, len) }
}

/// Allocates `len` bytes for JS to write input into. Returns null when the
/// memory cannot grow or `len` exceeds `isize::MAX`; for `len == 0` returns a
/// dangling, non-null pointer that must not be written to.
#[unsafe(no_mangle)]
pub extern "C" fn osd_alloc(len: usize) -> *mut u8 {
    if len == 0 {
        return std::ptr::NonNull::<u8>::dangling().as_ptr();
    }
    match byte_layout(len) {
        // SAFETY: the layout has a non-zero size.
        Some(layout) => unsafe { alloc(layout) },
        None => std::ptr::null_mut(),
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
    fn impossible_sizes_are_null() {
        assert!(osd_alloc(isize::MAX as usize + 1).is_null());
        assert!(osd_alloc(usize::MAX).is_null());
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
    fn input_accepts_empty_and_null() {
        // SAFETY: null and zero-length inputs are documented as empty.
        unsafe {
            assert!(input(std::ptr::null(), 4).is_empty());
            assert!(input(osd_alloc(0), 0).is_empty());
            assert!(input_mut(std::ptr::null_mut(), 4).is_empty());
        }
        let bytes = [1u8, 2, 3];
        // SAFETY: bytes outlives the slice.
        assert_eq!(unsafe { input(bytes.as_ptr(), 3) }, &bytes);
    }

    #[test]
    fn reports_the_abi_version() {
        assert_eq!(osd_abi_version(), ABI_VERSION);
    }
}
