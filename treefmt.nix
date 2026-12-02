{
  projectRootFile = "flake.nix";

  programs.nixfmt.enable = true;

  programs.prettier.enable = true;

  programs.prettier.settings.overrides = [
    {
      files = [ "*.md" ];
      options.proseWrap = "always";
    }
  ];

  programs.stylua.enable = true;

  programs.shfmt.enable = true;

  programs.ruff-format.enable = true;

  settings.global.excludes = [
    "flake.lock"
    ".gitignore"
    "assets/home/.config/ags/@girs/**"
    "tests/ags/node_modules/**"
    "tests/ags/package-lock.json"
    ".claude/**"
    ".codex/**"
    ".agents/**"
  ];
}
