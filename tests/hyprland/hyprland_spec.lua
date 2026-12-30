local hl = require("hl")

describe("hyprland.lua", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("leaves 20px between tiled windows, because gaps_in applies to each window's own edge", function()
		assert.are.equal(10, recorded.config.general.gaps_in)
	end)

	it("never moves focus with the mouse, because the desktop is keyboard-first", function()
		assert.are.equal(0, recorded.config.input.follow_mouse)
		assert.are.equal(0, recorded.config.input.float_switch_override_focus)
	end)

	it(
		"shows none of Hyprland's news, donation or startup popups, because they interrupt the desktop for nothing",
		function()
			assert.is_true(recorded.config.ecosystem.no_update_news)
			assert.is_true(recorded.config.ecosystem.no_donation_nag)
			assert.is_true(recorded.config.misc.disable_xdg_env_checks)
			assert.is_true(recorded.config.misc.disable_hyprland_guiutils_check)
			assert.is_true(recorded.config.misc.disable_watchdog_warning)
			assert.is_true(recorded.config.misc.disable_scale_notification)
		end
	)

	it("still offers to close a frozen app, because that prompt is the one popup worth an interruption", function()
		assert.is_true(recorded.config.misc.enable_anr_dialog)
	end)

	it("colours borders from the generated theme, so the border follows constants", function()
		assert.is_string(recorded.config.general.col.active_border)
		assert.is_string(recorded.config.general.col.inactive_border)
	end)

	it("fades layer surfaces in place by default, so only edge-attached drawers need a slide rule", function()
		assert.are.equal("fade", hl.finalAnimation(recorded, "layers").style)
	end)

	it("slides workspaces, so the motion shows which way you came from", function()
		assert.are.equal("slide", hl.finalAnimation(recorded, "workspaces").style)
	end)
end)

describe("hyprland.lua on GEN-LPC", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GEN_LPC")

	it("lets the host animation slice win, because it is loaded after the shared animations", function()
		assert.is_false(hl.finalAnimation(recorded, "workspaces").enabled)
	end)
end)
