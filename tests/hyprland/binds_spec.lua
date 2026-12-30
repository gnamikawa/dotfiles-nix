local hl = require("hl")

local function systemMenuChordKeys()
	local path = assert(os.getenv("AGS_SYSTEM_MENU_TS"), "AGS_SYSTEM_MENU_TS is not set")
	local source = assert(io.open(path))
	local text = source:read("a")
	source:close()
	local keys = {}
	for key in text:gmatch('keyWithAltShift: "(%w+)"') do
		table.insert(keys, key)
	end
	return keys
end

describe("the Alt-hold window menu", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("lets the Alt keypress through to the focused window, because kitty's Alt-drag needs to see it", function()
		assert.is_true(hl.bindFor(recorded, "Alt_L").options.non_consuming)
	end)

	it("closes on release with ALT in the pattern, because Alt is still held when the release is reported", function()
		local bind = hl.bindFor(recorded, "ALT + Alt_L")
		assert.is_true(bind.options.release)
		assert.matches("window%-menu%-close", hl.commandOf(bind))
	end)

	it(
		"numbers every open and close in press order, because the two requests race and AGS must drop the late one",
		function()
			local function number(keys)
				return tonumber(hl.commandOf(hl.bindFor(recorded, keys)):match("^ags request %S+ (%d+) "))
			end
			local pressed = number("Alt_L")
			local released = number("ALT + Alt_L")
			local withShift = number("ALT + Shift_L")
			assert.is_true(pressed < released and released < withShift)
		end
	)

	it(
		"numbers from the clock, because AGS outlives a Hyprland reload and would drop numbers that start over",
		function()
			local command = hl.commandOf(hl.bindFor(recorded, "Alt_L"))
			assert.is_true(tonumber(command:match("(%d+) ")) > 1700000000 * 1000)
		end
	)

	it("cycles in the overlay's own order through AGS, because the layout tree's order differs", function()
		assert.matches("window%-menu%-next", hl.commandOf(hl.bindFor(recorded, "ALT + TAB")))
		assert.matches("window%-menu%-prev", hl.commandOf(hl.bindFor(recorded, "ALT + SHIFT + TAB")))
	end)
end)

describe("the right Alt key", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")
	local press = hl.bindFor(recorded, "Alt_R")
	local submap = press.action.args[1]
	local release = hl.bindFor(recorded, "Alt_R", submap)

	it("turns every desktop bind off while held, so an app's own Alt shortcuts reach the app", function()
		assert.are.equal("submap", press.action.dispatcher)
		for _, bind in ipairs(recorded.binds) do
			if bind.submap == submap then
				assert.are.equal("Alt_R", bind.keys)
			end
		end
	end)

	it("still reaches the app itself, because the app needs to see Alt go down", function()
		assert.is_true(press.options.non_consuming)
		assert.is_true(release.options.non_consuming)
	end)

	it("gives the binds back on release whatever else is held, so they can never stay off", function()
		assert.are.same({ dispatcher = "submap", args = { "reset" } }, release.action)
		for _, option in ipairs({ "release", "ignore_mods", "transparent", "locked", "dont_inhibit" }) do
			assert.is_true(release.options[option], option)
		end
	end)

	it(
		"releases through a universal bind, because Hyprland matches a release against the submap at the press",
		function()
			assert.is_true(release.options.submap_universal)
		end
	)

	it("never opens an overlay, because only the left Alt does", function()
		for _, bind in ipairs(recorded.binds) do
			if bind.keys:match("Alt_R$") then
				assert.are.equal("submap", bind.action.dispatcher)
			end
		end
	end)
end)

describe("the Alt+Shift system menu", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it(
		"opens whichever of Alt and Shift is pressed first, because the pressed key is not yet in the modifier mask",
		function()
			for _, keys in ipairs({ "ALT + Shift_L", "ALT + Shift_R", "SHIFT + Alt_L" }) do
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

describe("the pairing card", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("is answered by desktop binds, because it never takes the keyboard from the window you are typing in", function()
		assert.matches("pairing%-accept", hl.commandOf(hl.bindFor(recorded, "ALT + Y")))
		assert.matches("pairing%-accept%-always", hl.commandOf(hl.bindFor(recorded, "ALT + SHIFT + Y")))
		assert.matches("pairing%-decline", hl.commandOf(hl.bindFor(recorded, "ALT + N")))
	end)
end)

describe("the notification stack", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("is cleared by a key, because a critical message stays until dismissed and must not need the mouse", function()
		assert.matches("notifications%-dismiss", hl.commandOf(hl.bindFor(recorded, "SUPER + N")))
	end)

	it(
		"scrolls its history while Alt+Shift holds it open, because reading old messages must not need the mouse",
		function()
			assert.matches("notifications%-newer", hl.commandOf(hl.bindFor(recorded, "ALT + SHIFT + U")))
			assert.matches("notifications%-older", hl.commandOf(hl.bindFor(recorded, "ALT + SHIFT + D")))
		end
	)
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

describe("Shift on an audio key", function()
	local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	local function verb(keys)
		return hl.commandOf(hl.bindFor(recorded, keys)):match("^ags request (%S+)")
	end

	it("widens it from the focused window to every window", function()
		for key, action in pairs({
			EQUAL = "volume-up",
			MINUS = "volume-down",
			M = "volume-mute-toggle",
			XF86AudioRaiseVolume = "volume-up",
			XF86AudioLowerVolume = "volume-down",
			XF86AudioMute = "volume-mute-toggle",
		}) do
			assert.are.equal("window-" .. action, verb("ALT + " .. key))
			assert.are.equal(action, verb("ALT + SHIFT + " .. key))
		end
		assert.are.equal("window-context-activate", verb("ALT + RETURN"))
		assert.are.equal("global-audio-activate", verb("ALT + SHIFT + RETURN"))
	end)

	it("means the same on the volume keys without Alt", function()
		assert.are.equal("focused-volume-up", verb("XF86AudioRaiseVolume"))
		assert.are.equal("volume-up", verb("SHIFT + XF86AudioRaiseVolume"))
	end)

	it("moves the same highlight in both cards", function()
		assert.are.equal(verb("ALT + UP"), verb("ALT + SHIFT + UP"))
		assert.are.equal(verb("ALT + DOWN"), verb("ALT + SHIFT + DOWN"))
	end)
end)

describe("popping out videos", function()
	it("is one key from anywhere, because switching to each tab in turn was the chore", function()
		local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")
		assert.matches("pips%-pop%-out", hl.commandOf(hl.bindFor(recorded, "SUPER + P")))
	end)

	it("is undone by the same key with Shift", function()
		local recorded = hl.loadFromHomeIn("HYPR_HOME_GENERIC")
		assert.matches("pips%-close", hl.commandOf(hl.bindFor(recorded, "SUPER + SHIFT + P")))
	end)
end)

describe("shared binds", function()
	local shared = hl.loadFromHomeIn("HYPR_HOME_GENERIC")

	it("exist on every host, because a host may add keys its keyboard has but never lose a common one", function()
		for _, home in ipairs({ "HYPR_HOME_GEN_DPC", "HYPR_HOME_GEN_LPC" }) do
			local host = hl.loadFromHomeIn(home)
			for _, bind in ipairs(shared.binds) do
				assert.is_not_nil(hl.bindFor(host, bind.keys, bind.submap))
			end
		end
	end)

	it("are never bound twice in one place, because both would run", function()
		for _, home in ipairs({ "HYPR_HOME_GEN_DPC", "HYPR_HOME_GEN_LPC" }) do
			local seen = {}
			for _, bind in ipairs(hl.loadFromHomeIn(home).binds) do
				local id = bind.keys .. " in " .. (bind.submap or "the default map")
				assert.is_nil(seen[id], id)
				seen[id] = true
			end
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
