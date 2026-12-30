{
  description = "Home Manager configuration of genzo";

  nixConfig.extra-experimental-features = [ "pipe-operators" ];

  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
    nixpkgs-bleeding-edge.url = "github:nixos/nixpkgs/nixos-unstable";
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
    ags = {
      url = "github:aylur/ags";
      inputs.nixpkgs.follows = "nixpkgs";
    };
    treefmt-nix = {
      url = "github:numtide/treefmt-nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
    nix-flatpak.url = "github:gmodena/nix-flatpak?ref=refs/tags/v0.8.0";
    vmv = {
      url = "git+ssh://git@github.com/gnamikawa/vmv";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs =
    {
      self,
      nixpkgs,
      nixpkgs-bleeding-edge,
      nur,
      home-manager,
      nixgl,
      ags,
      treefmt-nix,
      nix-flatpak,
      vmv,
      ...
    }:
    let
      system = "x86_64-linux";

      overlays = [
        nur.overlays.default
        (import ./modules/hyprland/overlay.nix)
      ];

      permittedInsecurePackages = [ "fspy-1.0.3" ];

      pkgs = import nixpkgs {
        inherit system overlays;
        config = {
          allowUnfree = true;
          inherit permittedInsecurePackages;
        };
      };

      bleedingEdge = import nixpkgs-bleeding-edge {
        inherit system;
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

      # agsFull, not ags: it already has every Astal library, so nothing is overridden after wrapping.
      moduleArgs = {
        inherit
          constants
          geistdesign
          sessionLock
          nixgl
          nix-flatpak
          bleedingEdge
          ;
        inherit (agsPackages) agsFull;
        vmvExtension = vmv.packages.${system}.extension;
      };

      standalone =
        modules:
        home-manager.lib.homeManagerConfiguration {
          inherit pkgs;
          modules = modules ++ [ ./modules/generic-linux.nix ];
          extraSpecialArgs = moduleArgs;
        };

      hostConfigurations =
        [
          "GEN-DPC"
          "GEN-LPC"
        ]
        |> map (host: {
          name = host;
          value = (standalone [ (./hosts + "/${host}") ]).config;
        })
        |> builtins.listToAttrs;

      blender =
        hostConfigurations."GEN-DPC".home.packages
        |> builtins.filter (package: nixpkgs.lib.getName package == "blender-with-gpu-drivers")
        |> builtins.head;

      fspy =
        hostConfigurations."GEN-DPC".home.packages
        |> builtins.filter (package: nixpkgs.lib.getName package == "fspy")
        |> builtins.head;
    in
    {
      # Store-built programs for surfaces that run outside the user session: the greetd greeter,
      # the session lock, and the Geist design package they are built from.
      packages.${system} = {
        inherit greeter geistdesign;
        session-lock = sessionLock;
      };

      formatter.${system} = treefmtEval.config.build.wrapper;

      # Installs this home environment for the user genzo, choosing the host by
      # networking.hostName. A hostname this repository does not know fails evaluation.
      nixosModules.default =
        { config, ... }:
        {
          nixpkgs.overlays = overlays;
          nixpkgs.config.permittedInsecurePackages = permittedInsecurePackages;
          home-manager.users."genzo".imports = [ (./hosts + "/${config.networking.hostName}") ];
          home-manager.extraSpecialArgs = moduleArgs;
        };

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

        "genzo" = self.homeConfigurations."genzo-graphical-session";
      };

      # Development environments, each a complete shell, named by language or role.
      devShells.${system} =
        ./devshells
        |> builtins.readDir
        |> builtins.attrNames
        |> map (file: {
          name = nixpkgs.lib.removeSuffix ".nix" file;
          value = import (./devshells + "/${file}") pkgs;
        })
        |> builtins.listToAttrs;

      checks.${system} = {
        home-terminal = self.homeConfigurations."genzo-terminal".activationPackage;
        home-apps = self.homeConfigurations."genzo-apps".activationPackage;
        home-graphical-session = self.homeConfigurations."genzo-graphical-session".activationPackage;
        inherit greeter;
        session-lock = sessionLock;
        ags-shell-bundles-with-the-geistdesign-import =
          import ./tests/ags-shell-bundles-with-the-geistdesign-import.nix
            { inherit pkgs geistdesign agsPackages; };
        ags-tests = import ./tests/ags-tests.nix { inherit pkgs; };
        audio-card-stays-on-a-dragged-window = import ./tests/audio-card-stays-on-a-dragged-window.nix {
          inherit pkgs;
        };
        bluetooth-agent-still-answers-after-garbage-collection =
          import ./tests/bluetooth-agent-still-answers-after-garbage-collection.nix
            { inherit pkgs agsPackages; };
        auth-screens-carry-their-tokens-and-icons =
          import ./tests/auth-screens-carry-their-tokens-and-icons.nix
            { inherit pkgs greeter sessionLock; };
        clip-studio-sees-only-english-and-japanese-fonts =
          import ./tests/clip-studio-sees-only-english-and-japanese-fonts.nix
            { inherit pkgs; };
        clip-studio-layer-drags-complete = import ./tests/clip-studio-layer-drags-complete.nix {
          inherit pkgs hostConfigurations;
        };
        clip-studio-tooltips-never-take-focus = import ./tests/clip-studio-tooltips-never-take-focus.nix {
          inherit pkgs hostConfigurations;
        };
        constants-facts = import ./tests/constants-facts.nix { inherit pkgs constants; };
        host-facts = import ./tests/host-facts.nix { inherit pkgs hostConfigurations; };
        hyprland-config = import ./tests/hyprland-config.nix {
          inherit pkgs hostConfigurations;
          genericConfiguration = self.homeConfigurations."genzo-graphical-session".config;
        };
        home-configuration-facts = import ./tests/home-configuration-facts.nix {
          inherit pkgs;
          inherit (self.homeConfigurations."genzo-graphical-session") config;
        };
        blender-looks-for-gpu-drivers-where-nixos-installs-them =
          import ./tests/blender-looks-for-gpu-drivers-where-nixos-installs-them.nix
            { inherit pkgs blender; };
        blender-never-offers-mesas-cpu-vulkan-driver =
          import ./tests/blender-never-offers-mesas-cpu-vulkan-driver.nix
            { inherit pkgs blender; };
        blender-offers-vmv-as-an-extension-you-switch-on =
          import ./tests/blender-offers-vmv-as-an-extension-you-switch-on.nix
            { inherit pkgs blender; };
        firefox-pip-windows-carry-their-tab-title =
          import ./tests/firefox-pip-windows-carry-their-tab-title.nix
            {
              inherit pkgs;
              firefox = self.homeConfigurations."genzo-graphical-session".config.programs.firefox.finalPackage;
            };
        firefox-pips-move-only-through-the-desktop =
          import ./tests/firefox-pips-move-only-through-the-desktop.nix
            {
              inherit pkgs;
              firefox = self.homeConfigurations."genzo-graphical-session".config.programs.firefox.finalPackage;
            };
        firefox-scripts-only-use-typed-globals = import ./tests/firefox-scripts-only-use-typed-globals.nix {
          inherit pkgs;
          inherit (self.homeConfigurations."genzo-graphical-session") config;
        };
        neovim-config-only-uses-typed-globals = import ./tests/neovim-config-only-uses-typed-globals.nix {
          inherit pkgs;
          inherit (self.homeConfigurations."genzo-graphical-session") config;
        };
        firefox-pops-out-every-playing-video = import ./tests/firefox-pops-out-every-playing-video.nix {
          inherit pkgs;
          firefox = self.homeConfigurations."genzo-graphical-session".config.programs.firefox.finalPackage;
        };
        fspy-runs-without-network = import ./tests/fspy-runs-without-network.nix { inherit pkgs fspy; };
        shell-scripts = import ./tests/shell-scripts.nix { inherit pkgs; };
        lucide-icons-carry-their-own-colour = import ./tests/lucide-icons-carry-their-own-colour.nix {
          inherit pkgs geistdesign;
        };
        formatting = treefmtEval.config.build.check self;
      };
    };
}
