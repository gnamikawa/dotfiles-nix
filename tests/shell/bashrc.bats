setup() {
  export HOME="$BATS_TEST_TMPDIR/home"
  mkdir -p "$HOME"
  stubs="$BATS_TEST_TMPDIR/stubs"
  mkdir -p "$stubs"
  printf '#!/bin/sh\n' >"$stubs/fzf"
  chmod +x "$stubs/fzf"
  export PATH="$stubs:$PATH"
  git config --global user.name test
  git config --global user.email test@example.invalid
  # shellcheck source=/dev/null
  source "$BASHRC"
}

@test "an edit helper exists for each editable path, so one word opens it" {
  declare -F editbashrc
  declare -F editnixos
  declare -F editdotfiles
}

@test "mkrepo creates a committed repository whose README names it" {
  mkrepo example
  [ "$(cat "$HOME/repositories/example/README.md")" = "example" ]
  git -C "$HOME/repositories/example" log --oneline | grep -q "Initial Commit"
}

@test "mkrepo refuses a name that already exists, so it never overwrites a project" {
  mkdir -p "$HOME/repositories/example"
  run mkrepo example
  [[ "$output" == *"refusing"* ]]
}

@test "mkrepo without a name prints its usage and fails" {
  run mkrepo
  [ "$status" -eq 1 ]
  [[ "$output" == Usage:* ]]
}
