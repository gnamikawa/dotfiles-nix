local hl = require("hl")

local function windowRuleWith(recorded, property)
	for _, rule in ipairs(recorded.windowRules) do
		if rule[property] ~= nil then
			return rule
		end
	end
	error("no window rule sets " .. property)
end

local function windowRuleFor(recorded, class, property)
	for _, rule in ipairs(recorded.windowRules) do
		if rule.match.class == class and rule[property] ~= nil then
			return rule
		end
	end
	error("no window rule for " .. class .. " sets " .. property)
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
		assert.are.equal("Picture-in-Picture", rounding.match.title)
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

describe("Clip Studio's helper windows", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it(
		"go to a hidden workspace, because Wine maps them as windows although on Windows they are fully transparent, and Hyprland would otherwise show them as white boxes that catch clicks",
		function()
			local rule = windowRuleFor(recorded, "^clipstudio(paint)?\\.exe$", "workspace")
			assert.are.equal("special:_hidden silent", rule.workspace)
			assert.are.equal("^$", rule.match.title)
		end
	)
end)

describe("AGS layer surfaces", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("keep the bar still, because it is a shelf bolted to the top edge", function()
		assert.is_true(layerRuleFor(recorded, "ags-bar").no_anim)
	end)

	it("slide the window menu and runner, because they are drawers pulled from behind the bar", function()
		assert.are.equal("slide", layerRuleFor(recorded, "ags-window-menu").animation)
		assert.are.equal("slide", layerRuleFor(recorded, "ags-runner").animation)
	end)

	it("fade the workspace preview in place, because it is a HUD attached to no edge", function()
		assert.are.equal("fade", layerRuleFor(recorded, "ags-ws-viz").animation)
	end)
end)
