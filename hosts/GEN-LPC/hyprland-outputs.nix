{ ... }:

{
  xdg.configFile."generated/hypr/monitors.lua".text = ''
    hl.monitor({ output = "eDP-1", mode = "2560x1440@59.99800", position = "0x0", scale = 1 })

    hl.device({ name = "synaptics-tm3289-002", enabled = false })
  '';

  xdg.configFile."generated/hypr/animations.lua".text = ''
    hl.animation({ leaf = "workspaces", enabled = false })
  '';

  xdg.configFile."generated/hypr/binds-host.lua".text = ''
    hl.bind(
    	"XF86AudioMicMute",
    	hl.dsp.exec_cmd("ags request mic-mute-toggle"),
    	{ locked = true, repeating = true }
    )

    hl.bind(
    	"XF86MonBrightnessDown",
    	hl.dsp.exec_cmd("ags request brightness-down"),
    	{ locked = true, repeating = true }
    )
    hl.bind(
    	"XF86MonBrightnessUp",
    	hl.dsp.exec_cmd("ags request brightness-up"),
    	{ locked = true, repeating = true }
    )

    -- Remember the name: hl.get_monitors() stops listing a monitor once it mirrors.
    local externalDisplayName = nil
    local externalDisplayMirrored = false
    local function toggleExternalDisplayMirroring()
    	if not externalDisplayMirrored then
    		local external = nil
    		for _, monitor in ipairs(hl.get_monitors()) do
    			if monitor.name ~= "eDP-1" then
    				external = monitor
    				break
    			end
    		end
    		if not external then
    			return
    		end
    		externalDisplayName = external.name
    		externalDisplayMirrored = true
    		hl.monitor({
    			output = externalDisplayName,
    			mode = "preferred",
    			position = "auto",
    			scale = "auto",
    			mirror = "eDP-1",
    		})
    	else
    		if not externalDisplayName then
    			return
    		end
    		externalDisplayMirrored = false
    		hl.monitor({
    			output = externalDisplayName,
    			mode = "preferred",
    			position = "auto-right",
    			scale = "auto",
    			mirror = "none",
    		})
    	end
    end
    hl.bind("XF86Display", toggleExternalDisplayMirroring, { locked = true })

    hl.bind("XF86RFKill", hl.dsp.exec_cmd("ags request radio-toggle"), { locked = true })

    hl.bind("XF86Bluetooth", hl.dsp.exec_cmd("ags request bluetooth-toggle"), { locked = true })
  '';
}
