local hl = require("hl")

describe("GEN-LPC's external display key", function()
	it("un-mirrors the display it mirrored, even though Hyprland stops listing a mirrored monitor", function()
		local fakes = { monitors = { { name = "eDP-1" }, { name = "HDMI-A-1" } } }
		local recorded = hl.loadFromHomeIn("HYPR_HOME_GEN_LPC", fakes)
		local toggle = hl.bindFor(recorded, "XF86Display").action
		local monitorRulesBefore = #recorded.monitors

		toggle()
		fakes.monitors = { { name = "eDP-1" } }
		toggle()

		local mirrored = recorded.monitors[monitorRulesBefore + 1]
		local restored = recorded.monitors[monitorRulesBefore + 2]
		assert.are.same({ "HDMI-A-1", "eDP-1" }, { mirrored.output, mirrored.mirror })
		assert.are.same({ "HDMI-A-1", "none" }, { restored.output, restored.mirror })
	end)

	it("does nothing when no external display is plugged in", function()
		local fakes = { monitors = { { name = "eDP-1" } } }
		local recorded = hl.loadFromHomeIn("HYPR_HOME_GEN_LPC", fakes)
		local monitorRulesBefore = #recorded.monitors

		hl.bindFor(recorded, "XF86Display").action()

		assert.are.equal(monitorRulesBefore, #recorded.monitors)
	end)
end)
