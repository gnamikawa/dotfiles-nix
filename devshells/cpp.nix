# A C/C++ toolchain where cc and c++ are gcc, with build systems, debuggers, and common library
# headers that the compiler wrappers and pkg-config find.
pkgs:
let
  compilersGccFirst = with pkgs; [
    gcc
    clang
  ];

  buildTools = with pkgs; [
    gnumake
    binutils
    pkg-config
    patchelf
    autoconf
    automake
    libtool
    cmake
    meson
    ninja
  ];

  debuggersAndProfilers = with pkgs; [
    gdb
    valgrind
  ];
in
pkgs.mkShell {
  name = "dotfiles-cpp";
  packages = compilersGccFirst ++ buildTools ++ debuggersAndProfilers;

  buildInputs = with pkgs; [
    openssl
    zlib
    libffi
    readline
    ncurses
    sqlite
    libxml2
    curl
    glib
    pcre
  ];
}
