local hl = require("hl")

describe("GEN-DPC's monitors", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GEN_DPC")

	it(
		"start the cursor on the monitor at 0x0, because Hyprland otherwise starts it on the first monitor the driver lists",
		function()
			local primary
			for _, monitor in ipairs(recorded.monitors) do
				if monitor.position == "0x0" then
					primary = monitor
				end
			end

			assert.is_not_nil(primary)
			assert.are.equal(primary.output, (recorded.config.cursor or {}).default_monitor)
		end
	)
end)

describe("GEN-DPC's Cintiq touch", function()
	local cintiqDescription = hl.loadFromHomeIn("HYPR_HOME_GEN_DPC").config.input.tablet.output:gsub("^desc:", "")
	local otherDescription = "I-O Data Device Inc EX-LDGCQ241D GH30106986BW"

	local function touchOutput(recorded)
		local output
		for _, device in ipairs(recorded.devices) do
			if device.name == "wacom-cintiq-pro-22-finger" then
				output = device.output
			end
		end
		return output
	end

	it("follows the Cintiq to whichever connector it is on when the config loads", function()
		local fakes = {
			monitors = {
				{ name = "DP-2", description = otherDescription },
				{ name = "DP-3", description = cintiqDescription },
			},
		}
		local recorded = hl.loadFromHomeIn("HYPR_HOME_GEN_DPC", fakes)

		assert.are.equal("DP-3", touchOutput(recorded))
	end)

	it("moves with the Cintiq when it comes back on a different connector", function()
		local fakes = { monitors = { { name = "DP-2", description = cintiqDescription } } }
		local recorded = hl.loadFromHomeIn("HYPR_HOME_GEN_DPC", fakes)

		fakes.monitors = {
			{ name = "DP-2", description = otherDescription },
			{ name = "DP-3", description = cintiqDescription },
		}
		hl.emit(recorded, "monitor.added", fakes.monitors[2])

		assert.are.equal("DP-3", touchOutput(recorded))
	end)

	it("binds once the Cintiq appears, because at startup the config loads before any monitor exists", function()
		local fakes = { monitors = {} }
		local recorded = hl.loadFromHomeIn("HYPR_HOME_GEN_DPC", fakes)
		assert.is_nil(touchOutput(recorded))

		fakes.monitors = { { name = "DP-1", description = cintiqDescription } }
		hl.emit(recorded, "monitor.added", fakes.monitors[1])

		assert.are.equal("DP-1", touchOutput(recorded))
	end)
end)
