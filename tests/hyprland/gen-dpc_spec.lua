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
