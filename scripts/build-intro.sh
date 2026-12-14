#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
# Use Zig's bundled Clang and wasm-ld, without a WASI runtime or C++ library.
"${ZIG:-zig}" c++ -std=c++17 -target wasm32-freestanding -Oz -nostdlib -fno-exceptions -fno-rtti \
  -Wl,--no-entry -Wl,--export=begin_scene,--export=advance,--export=camera_x,--export=camera_y,--export=zoom,--export=emphasis,--export=timeline,--export=offset,--export=direction -Wl,--strip-all motion/intro.cpp -o dist/intro/motion.wasm
