local hl = require("hl")

local function windowRuleWith(recorded, property)
	for _, rule in ipairs(recorded.windowRules) do
		if rule[property] ~= nil then
			return rule
		end
	end
	error("no window rule sets " .. property)
end

local function layerRuleFor(recorded, namespace)
	for _, rule in ipairs(recorded.layerRules) do
		if rule.match.namespace == "^" .. namespace .. "$" then
			return rule
		end
	end
	error("no layer rule for " .. namespace)
end

describe("Firefox PiP rules", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("rounds a PiP only while it floats, because the rule re-evaluates whenever float flips", function()
		local rounding = windowRuleWith(recorded, "rounding")
		assert.are.equal("^Picture-in-Picture.*", rounding.match.title)
		assert.is_true(rounding.match.float)
	end)

	it(
		"ignores a PiP's own maximize request, because Firefox sends one when YouTube autoplays the next video",
		function()
			assert.are.equal("maximize", windowRuleWith(recorded, "suppress_event").suppress_event)
		end
	)
end)

describe("Firefox focus requests", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it(
		"are honoured, because Firefox ignores Allow and Block on a permission prompt until its window is focused, and a click on the prompt does not focus it",
		function()
			local rule = windowRuleWith(recorded, "focus_on_activate")
			assert.are.equal("^firefox$", rule.match.class)
			assert.is_true(rule.focus_on_activate)
		end
	)
end)

describe("window shadows", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("are only drawn on floating windows, because a shadow means a window sits above the tile plane", function()
		local rule = windowRuleWith(recorded, "no_shadow")
		assert.is_false(rule.match.float)
	end)
end)

describe("Discord's splash window", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("goes to a hidden workspace, matched only by its bare title so the main window is left alone", function()
		local rule = windowRuleWith(recorded, "workspace")
		assert.are.equal("special:_hidden silent", rule.workspace)
		assert.are.equal("^", rule.match.title:sub(1, 1))
		assert.are.equal("$", rule.match.title:sub(-1))
	end)
end)

describe("Clip Studio Paint dialogs", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it(
		"open centred, matched only when they have a title, so Clip Studio's untitled helper windows are left out",
		function()
			local rule = windowRuleWith(recorded, "center")
			assert.are.equal("^clipstudiopaint\\.exe$", rule.match.class)
			assert.are.equal(".+", rule.match.title)
		end
	)
end)

describe("an X11 splash screen or dialog", function()
	local tv = { name = "DP-2", x = -2560, y = -360, width = 2560, height = 1440, scale = 1 }
	local desk = { name = "DP-4", x = 0, y = 0, width = 1920, height = 1080, scale = 1 }

	local function centredAfterOpening(overrides)
		local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC", { monitors = { tv, desk } })
		local window = {
			xwayland = true,
			floating = true,
			monitor = desk,
			at = { x = 725, y = 475 },
			size = { x = 1110, y = 490 },
		}
		for key, value in pairs(overrides or {}) do
			window[key] = value
		end
		hl.emit(recorded, "window.open", window)
		local action = recorded.dispatched[1]
		return action ~= nil and action.dispatcher == "window.center" and action.args[1].window == window
	end

	it(
		"is re-centred when it sits at the middle of another monitor's size, because X11 apps such as Resolve and Steam measure the wrong monitor",
		function()
			assert.is_true(centredAfterOpening())
			assert.is_true(centredAfterOpening({ at = { x = 958, y = 591 }, size = { x = 643, y = 258 } }))
		end
	)

	it("stays put anywhere else, so menus, tooltips and notifications open where the app asked", function()
		assert.is_false(centredAfterOpening({ at = { x = 21, y = 79 }, size = { x = 316, y = 131 } }))
		assert.is_false(centredAfterOpening({ at = { x = 2277, y = 1510 }, size = { x = 283, y = 70 } }))
	end)

	it("stays put when it is already centred on its own monitor", function()
		assert.is_false(centredAfterOpening({ monitor = tv, at = { x = -1835, y = 115 } }))
	end)

	it("is left alone when tiled or native Wayland, which Hyprland places itself", function()
		assert.is_false(centredAfterOpening({ floating = false }))
		assert.is_false(centredAfterOpening({ xwayland = false }))
	end)
end)

describe("AGS layer surfaces", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("keep the bar still, because it is a shelf bolted to the top edge", function()
		assert.is_true(layerRuleFor(recorded, "ags-bar").no_anim)
	end)

	it(
		"never animate a window's audio card, because Hyprland would animate every step of a drag and the card would trail behind its window",
		function()
			assert.is_true(layerRuleFor(recorded, "ags-window-context").no_anim)
		end
	)

	it(
		"never animate the audio card that Hyprland keeps on its window either, because a closing card would fade out over the window you switched to",
		function()
			assert.is_true(layerRuleFor(recorded, "ags-window-context@focused-window").no_anim)
		end
	)

	it("never animate notifications, because fast motion at the edge of sight pulls your eyes off your work", function()
		assert.is_true(layerRuleFor(recorded, "ags-notifications").no_anim)
	end)

	it("slide the runner, because it is a drawer pulled from behind the bar", function()
		assert.are.equal("slide", layerRuleFor(recorded, "ags-runner").animation)
	end)

	it("slide the window menu in from the left, because it is a drawer attached to the monitor's edge", function()
		assert.are.equal("slide left", layerRuleFor(recorded, "ags-window-menu").animation)
	end)

	it(
		"slide the pairing card in from the right, because it is a visitor's card pushed in at the screen's edge",
		function()
			assert.are.equal("slide right", layerRuleFor(recorded, "ags-pairing-card").animation)
		end
	)

	it("fade the workspace preview in place, because it is a HUD attached to no edge", function()
		assert.are.equal("fade", layerRuleFor(recorded, "ags-ws-viz").animation)
	end)
end)
