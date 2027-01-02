//! TinyASR's C API for the browser, plus the two functions JavaScript needs to hand bytes over.
extern crate tinyasr;

use std::alloc::{alloc, dealloc, Layout};

fn layout(size: usize) -> Layout {
    Layout::from_size_align(size, 16).expect("size")
}

#[no_mangle]
pub extern "C" fn web_alloc(size: usize) -> *mut u8 {
    unsafe { alloc(layout(size)) }
}

/// # Safety
/// `ptr` comes from `web_alloc` with the same size.
#[no_mangle]
pub unsafe extern "C" fn web_free(ptr: *mut u8, size: usize) {
    dealloc(ptr, layout(size))
}
