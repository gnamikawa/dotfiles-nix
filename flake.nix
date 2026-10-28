{
  description = "Home Manager configuration of genzo";

  # Declare pipe-operators here so a fresh checkout evaluates with only the
  # `flakes` feature pre-enabled. Users must either be in `trusted-users` or
  # pass `--accept-flake-config`; otherwise Nix warns and ignores this block.
  nixConfig.extra-experimental-features = [ "pipe-operators" ];

  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
    home-manager = {
      url = "github:nix-community/home-manager";
      inputs.nixpkgs.follows = "nixpkgs";
    };
    nur = {
      url = "github:nix-community/NUR";
      inputs.nixpkgs.follows = "nixpkgs";
    };
    nixgl = {
      url = "github:nix-community/nixGL";
      inputs.nixpkgs.follows = "nixpkgs";
    };
    # AGS v3, the desktop shell (ADR-0008). Upstream rather than nixpkgs,
    # which carries v2.3.0 only and lost its maintainer on 2026-07-21.
    ags = {
      url = "github:aylur/ags";
      inputs.nixpkgs.follows = "nixpkgs";
    };
    # Repo-wide formatter. `nix fmt` and the pre-commit hook both go
    # through the evaluated module (see ./treefmt.nix).
    treefmt-nix = {
      url = "github:numtide/treefmt-nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  # A table of contents: each output points at the files that build it.
  outputs =
    {
      self,
      nixpkgs,
      nur,
      home-manager,
      nixgl,
      ags,
      treefmt-nix,
      ...
    }:
    let
      system = "x86_64-linux";

      # NUR supplies the Firefox add-ons. Shared by both modes: standalone
      # takes it through `pkgs`, NixOS through `nixpkgs.overlays`.
      overlays = [ nur.overlays.default ];

      pkgs = import nixpkgs {
        inherit system overlays;
        # NixOS mode inherits this from the system; standalone must allow
        # unfree packages (vscode, obsidian, unrar, ...) itself.
        config.allowUnfree = true;
      };

      constants = import ./constants;
      agsPackages = ags.packages.${system};
      treefmtEval = treefmt-nix.lib.evalModule pkgs ./treefmt.nix;

      geistdesign = import ./packages/geistdesign.nix { inherit pkgs constants; };
      greeter = import ./packages/greeter.nix {
        inherit
          pkgs
          constants
          geistdesign
          agsPackages
          ;
      };
      sessionLock = import ./packages/session-lock.nix {
        inherit
          pkgs
          constants
          geistdesign
          agsPackages
          ;
      };

      # Values every module receives, in both modes. agsFull rather than the
      # bare `ags`: it sets extraPackages at construction (every Astal library
      # plus libadwaita), so no `.override` is applied after nixGL wrapping —
      # the silent-drop failure of #37.
      moduleArgs = {
        inherit
          constants
          geistdesign
          sessionLock
          nixgl
          ;
        inherit (agsPackages) agsFull;
      };

      # A standalone (non-NixOS) setup: the given profile and modules, on a
      # distribution other than NixOS.
      standalone =
        modules:
        home-manager.lib.homeManagerConfiguration {
          inherit pkgs;
          modules = modules ++ [ ./modules/generic-linux.nix ];
          extraSpecialArgs = moduleArgs;
        };
    in
    {
      # The greeter is the one surface outside the user session: it runs as
      # its own system user, under greetd, from system-nix — which cannot
      # import a home-manager module and must be handed a bin instead.
      packages.${system} = {
        inherit greeter geistdesign;
        session-lock = sessionLock;
      };

      # `nix fmt` in this repo; the pre-commit hook calls it in --ci mode.
      formatter.${system} = treefmtEval.config.build.wrapper;

      # What system-nix imports. The host directory chooses its own profile;
      # a host without a directory here fails at evaluation on purpose.
      nixosModules.default =
        { config, ... }:
        {
          nixpkgs.overlays = overlays;
          home-manager.users."genzo".imports = [ (./hosts + "/${config.networking.hostName}") ];
          home-manager.extraSpecialArgs = moduleArgs;
        };

      # Standalone profiles for non-NixOS distributions (e.g. Debian). The
      # graphical ones add nixGL so their GUI packages find the host's drivers.
      homeConfigurations = {
        "genzo-terminal" = standalone [ ./profiles/terminal.nix ];
        "genzo-apps" = standalone [
          ./profiles/apps.nix
          ./modules/nixgl.nix
        ];
        "genzo-graphical-session" = standalone [
          ./profiles/graphical-session.nix
          ./modules/nixgl.nix
        ];

        # `home-manager switch --flake .` on the `genzo` account falls
        # through to homeConfigurations.<user>, which resolves here.
        "genzo" = self.homeConfigurations."genzo-graphical-session";
      };

      # Development environments (see CONTEXT.md), one complete shell per
      # file under devshells/, named after the file.
      devShells.${system} =
        ./devshells
        |> builtins.readDir
        |> builtins.attrNames
        |> map (file: {
          name = nixpkgs.lib.removeSuffix ".nix" file;
          value = import (./devshells + "/${file}") pkgs;
        })
        |> builtins.listToAttrs;

      # Standalone mode is invisible to system-nix, so its setups are built
      # here; NixOS-module mode is covered by system-nix's VM tests instead
      # (docs/adr/0002).
      checks.${system} = {
        home-terminal = self.homeConfigurations."genzo-terminal".activationPackage;
        home-apps = self.homeConfigurations."genzo-apps".activationPackage;
        home-graphical-session = self.homeConfigurations."genzo-graphical-session".activationPackage;
        # Catches a greeter or lock screen that will not bundle — a .tsx typo,
        # a bad import — before it reaches a machine.
        inherit greeter;
        session-lock = sessionLock;
        ags-alias = import ./tests/ags-alias.nix { inherit pkgs geistdesign agsPackages; };
        ags-tests = import ./tests/ags-tests.nix { inherit pkgs; };
        formatting = treefmtEval.config.build.check self;
      };
    };
}
