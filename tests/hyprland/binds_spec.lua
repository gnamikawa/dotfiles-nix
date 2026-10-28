local hl = require("hl")

local function systemMenuChordKeys()
	local path = assert(os.getenv("AGS_SYSTEM_MENU_TS"), "AGS_SYSTEM_MENU_TS is not set")
	local source = assert(io.open(path))
	local text = source:read("a")
	source:close()
	local keys = {}
	for key in text:gmatch('chord: "Alt%+Shift%+(%w+)"') do
		table.insert(keys, key)
	end
	return keys
end

describe("the Alt-hold window menu", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("lets the Alt keypress through to the focused window, because kitty's Alt-drag needs to see it", function()
		assert.is_true(hl.bindFor(recorded, "Alt_L").options.non_consuming)
		assert.is_true(hl.bindFor(recorded, "Alt_R").options.non_consuming)
	end)

	it("closes on release with ALT in the pattern, because Alt is still held when the release is reported", function()
		for _, keys in ipairs({ "ALT + Alt_L", "ALT + Alt_R" }) do
			local bind = hl.bindFor(recorded, keys)
			assert.is_true(bind.options.release)
			assert.matches("window%-menu%-close", hl.commandOf(bind))
		end
	end)

	it("cycles in the overlay's own order through AGS, because the layout tree's order differs", function()
		assert.matches("window%-menu%-next", hl.commandOf(hl.bindFor(recorded, "ALT + TAB")))
		assert.matches("window%-menu%-prev", hl.commandOf(hl.bindFor(recorded, "ALT + SHIFT + TAB")))
	end)
end)

describe("the Alt+Shift system menu", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it(
		"opens whichever of Alt and Shift is pressed first, because the pressed key is not yet in the modifier mask",
		function()
			for _, keys in ipairs({ "ALT + Shift_L", "ALT + Shift_R", "SHIFT + Alt_L", "SHIFT + Alt_R" }) do
				assert.matches("system%-menu%-open", hl.commandOf(hl.bindFor(recorded, keys)))
			end
		end
	)

	it("returns to the window menu when Shift is released and Alt is still held", function()
		assert.matches("window%-menu%-open", hl.commandOf(hl.bindFor(recorded, "ALT + SHIFT + Shift_L")))
		assert.matches("window%-menu%-open", hl.commandOf(hl.bindFor(recorded, "ALT + SHIFT + Shift_R")))
	end)

	it("closes entirely when Alt is released", function()
		assert.matches("system%-menu%-close", hl.commandOf(hl.bindFor(recorded, "ALT + SHIFT + Alt_L")))
		assert.matches("system%-menu%-close", hl.commandOf(hl.bindFor(recorded, "ALT + SHIFT + Alt_R")))
	end)

	it("binds every chord the menu shows, in the menu's order, because the menu is only a legend", function()
		local chordKeys = systemMenuChordKeys()
		assert.is_true(#chordKeys > 0)
		local boundInOrder = {}
		for _, bind in ipairs(recorded.binds) do
			local key = bind.keys:match("^ALT %+ SHIFT %+ (%w+)$")
			for _, chordKey in ipairs(chordKeys) do
				if key == chordKey then
					table.insert(boundInOrder, key)
				end
			end
		end
		assert.are.same(chordKeys, boundInOrder)
	end)
end)

describe("audio keys", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("work from the lock screen and ramp when held, as in Hyprland's reference config", function()
		for _, keys in ipairs({ "XF86AudioRaiseVolume", "XF86AudioLowerVolume", "XF86AudioMute" }) do
			local bind = hl.bindFor(recorded, keys)
			assert.is_true(bind.options.locked)
			assert.is_true(bind.options.repeating)
		end
	end)

	it("only ask AGS, which owns the volume change and the OSD", function()
		for _, keys in ipairs({ "XF86AudioRaiseVolume", "XF86AudioLowerVolume", "XF86AudioMute" }) do
			assert.matches("^ags request ", hl.commandOf(hl.bindFor(recorded, keys)))
		end
	end)
end)

describe("window resizing", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("is relative, because without relative Hyprland reads the step as an absolute size and fails", function()
		for _, keys in ipairs({ "SUPER + UP", "SUPER + DOWN", "SUPER + LEFT", "SUPER + RIGHT" }) do
			assert.is_true(hl.bindFor(recorded, keys).action.args[1].relative)
		end
	end)
end)

describe("the workspace layout toggle", function()
	it("flips one workspace between dwindle and monocle and tells AGS, which gets no event for it", function()
		local fakes = { activeWorkspace = { id = 3 } }
		local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC", fakes)
		local toggle = hl.bindFor(recorded, "ALT + GRAVE").action

		toggle()
		toggle()

		assert.are.same({ workspace = "3", layout = "monocle" }, recorded.workspaceRules[1])
		assert.are.same({ workspace = "3", layout = "dwindle" }, recorded.workspaceRules[2])
		assert.matches("workspace%-layout%-changed", recorded.commands[1])
	end)
end)
