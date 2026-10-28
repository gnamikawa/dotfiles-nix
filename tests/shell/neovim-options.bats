setup() {
  export HOME="$BATS_TEST_TMPDIR/home"
  mkdir -p "$HOME"
}

@test "Neovim reads a project's own config file, but only in secure mode, so it cannot run shell commands" {
  run nvim --headless --clean \
    -c "luafile $NEOVIM_OPTIONS_LUA" \
    -c 'lua io.write(tostring(vim.o.exrc) .. " " .. tostring(vim.o.secure))' \
    -c 'qa!'
  [[ "$output" == *"true true"* ]]
}
