{ ... }:

let
  # Descriptions as `hyprctl monitors` prints them (Hyprland strips commas); a mismatch fails silently.
  cintiqDesc = "Wacom Tech Cintiq Pro 22 4DQ01C1000153";
  ioDataDesc = "I-O Data Device Inc EX-LDGCQ241D GH30106986BW";
  viewteckDesc = "Viewteck Co. Ltd. GFV22CB";
in
{
  xdg.configFile."generated/hypr/monitors.lua".text = ''
    hl.monitor({ output = "desc:${ioDataDesc}", mode = "2560x1440@59.95", position = "-2560x-360", scale = 1 })
    hl.monitor({ output = "desc:${cintiqDesc}",  mode = "3840x2160@120",  position = "1920x0", scale = 1 })
    hl.monitor({ output = "desc:${viewteckDesc}", mode = "1920x1080@144.00", position = "0x0",        scale = 1 })

    hl.workspace_rule({ workspace = "8", monitor = "desc:${cintiqDesc}",  default = true })
    hl.workspace_rule({ workspace = "9", monitor = "desc:${ioDataDesc}", default = true })

    hl.config({
        cursor = {
            default_monitor = "desc:${viewteckDesc}",
        },
        input = {
            tablet = {
                output = "desc:${cintiqDesc}",
            },
        },
    })

    local function bindCintiqTouchToItsConnector()
    	for _, monitor in ipairs(hl.get_monitors()) do
    		if monitor.description == "${cintiqDesc}" then
    			hl.device({ name = "wacom-cintiq-pro-22-finger", output = monitor.name })
    			return
    		end
    	end
    end
    bindCintiqTouchToItsConnector()
    hl.on("monitor.added", bindCintiqTouchToItsConnector)
  '';

  xdg.configFile."generated/ags/window-orchestrator.json".text = builtins.toJSON {
    monitors = {
      satellite = ioDataDesc;
    };
  };

  xdg.configFile."generated/hypr/env.lua".text = ''
    hl.env("LIBVA_DRIVER_NAME",         "nvidia")
    hl.env("__GLX_VENDOR_LIBRARY_NAME", "nvidia")
    hl.env("NVD_BACKEND",               "direct")

    hl.config({
        cursor = {
            no_hardware_cursors = true,
        },
    })
  '';
}
