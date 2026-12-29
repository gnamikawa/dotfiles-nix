local mod = "ALT"
local win = "SUPER"

hl.bind(mod .. " + F4", hl.dsp.window.close())
hl.bind(mod .. " + F3", hl.dsp.exec_cmd("ags request runner-open >/dev/null"))
hl.bind(win .. " + F", hl.dsp.window.float({ action = "toggle" }))
hl.bind(win .. " + T", hl.dsp.exec_cmd("kitty -e bash -lc yazi"))
hl.bind(win .. " + E", hl.dsp.exec_cmd("thunar"))
hl.bind(win .. " + B", hl.dsp.exec_cmd(os.getenv("BROWSER") or "xdg-open about:blank"))
hl.bind(win .. " + SPACE", hl.dsp.exec_cmd("fcitx5-remote -t"))

hl.bind(mod .. " + Shift_L", hl.dsp.exec_cmd("ags request system-menu-open >/dev/null"))
hl.bind(mod .. " + Shift_R", hl.dsp.exec_cmd("ags request system-menu-open >/dev/null"))
hl.bind("SHIFT + Alt_L", hl.dsp.exec_cmd("ags request system-menu-open >/dev/null"))
hl.bind(
	mod .. " + SHIFT + Shift_L",
	hl.dsp.exec_cmd("ags request window-menu-open >/dev/null"),
	{ release = true, transparent = true }
)
hl.bind(
	mod .. " + SHIFT + Shift_R",
	hl.dsp.exec_cmd("ags request window-menu-open >/dev/null"),
	{ release = true, transparent = true }
)
hl.bind(
	mod .. " + SHIFT + Alt_L",
	hl.dsp.exec_cmd("ags request system-menu-close >/dev/null"),
	{ release = true, transparent = true }
)

hl.bind(mod .. " + SHIFT + R", hl.dsp.exec_cmd("systemctl restart --user ags.service && hyprctl reload"))
hl.bind(mod .. " + SHIFT + E", hl.dsp.exit())
hl.bind(mod .. " + SHIFT + W", hl.dsp.exec_cmd("loginctl lock-session"))
hl.bind(mod .. " + SHIFT + F1", hl.dsp.exec_cmd("bash -lc 'nmcli radio wifi off && sleep 0.5 && nmcli radio wifi on'"))
hl.bind(
	mod .. " + SHIFT + F2",
	hl.dsp.exec_cmd("bash -lc 'rfkill block bluetooth && sleep 0.5 && rfkill unblock bluetooth'")
)
hl.bind(mod .. " + SHIFT + F11", hl.dsp.exec_cmd("systemctl hibernate"))
hl.bind(mod .. " + SHIFT + F12", hl.dsp.exec_cmd("systemctl poweroff"))

hl.bind("CTRL + SHIFT + 2", hl.dsp.exec_cmd("grimblast copy output"))
hl.bind("CTRL + SHIFT + 3", hl.dsp.exec_cmd("grimblast copy active"))
hl.bind("CTRL + SHIFT + 4", hl.dsp.exec_cmd("grimblast copy area"))

hl.bind(
	"XF86AudioRaiseVolume",
	hl.dsp.exec_cmd("ags request volume-up >/dev/null"),
	{ locked = true, repeating = true }
)
hl.bind(
	"XF86AudioLowerVolume",
	hl.dsp.exec_cmd("ags request volume-down >/dev/null"),
	{ locked = true, repeating = true }
)
hl.bind(
	"XF86AudioMute",
	hl.dsp.exec_cmd("ags request volume-mute-toggle >/dev/null"),
	{ locked = true, repeating = true }
)

local everyWindow = mod .. " + CTRL"

local function bindAudio(keys, verb, options)
	hl.bind(keys, hl.dsp.exec_cmd("ags request " .. verb .. " >/dev/null"), options)
end

bindAudio(mod .. " + EQUAL", "window-volume-up", { repeating = true })
bindAudio(mod .. " + MINUS", "window-volume-down", { repeating = true })
bindAudio(mod .. " + M", "window-volume-mute-toggle")
bindAudio(mod .. " + XF86AudioRaiseVolume", "window-volume-up", { repeating = true })
bindAudio(mod .. " + XF86AudioLowerVolume", "window-volume-down", { repeating = true })
bindAudio(mod .. " + XF86AudioMute", "window-volume-mute-toggle")

bindAudio(everyWindow .. " + EQUAL", "volume-up", { repeating = true })
bindAudio(everyWindow .. " + MINUS", "volume-down", { repeating = true })
bindAudio(everyWindow .. " + M", "volume-mute-toggle")

for _, ctrlKey in ipairs({ "Control_L", "Control_R" }) do
	bindAudio(mod .. " + " .. ctrlKey, "global-audio-open", { non_consuming = true })
	bindAudio(everyWindow .. " + " .. ctrlKey, "global-audio-close", { release = true, transparent = true })
end
bindAudio("CTRL + Alt_L", "global-audio-open", { non_consuming = true })
bindAudio(everyWindow .. " + Alt_L", "window-menu-close", { release = true, transparent = true })
bindAudio(everyWindow .. " + SHIFT + Alt_L", "window-menu-close", { release = true, transparent = true })

local workspaceLayouts = {}
local function toggleWorkspaceLayout()
	local ws = hl.get_active_workspace()
	local id = ws.id
	local next = workspaceLayouts[id] == "monocle" and "dwindle" or "monocle"
	workspaceLayouts[id] = next
	hl.workspace_rule({ workspace = tostring(id), layout = next })
	hl.exec_cmd("ags request workspace-layout-changed >/dev/null")
end
hl.bind(mod .. " + GRAVE", toggleWorkspaceLayout)

for i = 1, 9 do
	hl.bind(mod .. " + " .. i, hl.dsp.focus({ workspace = i }))
end

hl.bind(mod .. " + H", hl.dsp.focus({ direction = "left" }))
hl.bind(mod .. " + J", hl.dsp.focus({ direction = "down" }))
hl.bind(mod .. " + K", hl.dsp.focus({ direction = "up" }))
hl.bind(mod .. " + L", hl.dsp.focus({ direction = "right" }))
hl.bind(mod .. " + TAB", hl.dsp.exec_cmd("ags request window-menu-next >/dev/null"))
hl.bind(mod .. " + SHIFT + TAB", hl.dsp.exec_cmd("ags request window-menu-prev"))

hl.bind("Alt_L", hl.dsp.exec_cmd("ags request window-menu-open >/dev/null"), { non_consuming = true })
hl.bind(
	mod .. " + Alt_L",
	hl.dsp.exec_cmd("ags request window-menu-close >/dev/null"),
	{ release = true, transparent = true }
)

local rightAltBelongsToApps = "right-alt-belongs-to-apps"
hl.bind("Alt_R", hl.dsp.submap(rightAltBelongsToApps), { non_consuming = true, ignore_mods = true })
hl.define_submap(rightAltBelongsToApps, function()
	hl.bind("Alt_R", hl.dsp.submap("reset"), {
		release = true,
		non_consuming = true,
		transparent = true,
		ignore_mods = true,
		submap_universal = true,
		locked = true,
		dont_inhibit = true,
	})
end)

for _, scope in ipairs({ mod, everyWindow }) do
	bindAudio(scope .. " + UP", "window-context-cursor-up")
	bindAudio(scope .. " + DOWN", "window-context-cursor-down")
end
bindAudio(mod .. " + RETURN", "window-context-activate")
bindAudio(everyWindow .. " + RETURN", "global-audio-activate")

hl.bind(mod .. " + SHIFT + H", hl.dsp.window.move({ direction = "l" }))
hl.bind(mod .. " + SHIFT + J", hl.dsp.window.move({ direction = "d" }))
hl.bind(mod .. " + SHIFT + K", hl.dsp.window.move({ direction = "u" }))
hl.bind(mod .. " + SHIFT + L", hl.dsp.window.move({ direction = "r" }))

for i = 1, 9 do
	hl.bind(win .. " + " .. i, hl.dsp.window.move({ workspace = i, silent = true }))
end

hl.bind(win .. " + H", hl.dsp.workspace.move({ monitor = "l" }))
hl.bind(win .. " + J", hl.dsp.workspace.move({ monitor = "d" }))
hl.bind(win .. " + K", hl.dsp.workspace.move({ monitor = "u" }))
hl.bind(win .. " + L", hl.dsp.workspace.move({ monitor = "r" }))

hl.bind(win .. " + UP", hl.dsp.window.resize({ x = 0, y = 50, relative = true }), { repeating = true })
hl.bind(win .. " + DOWN", hl.dsp.window.resize({ x = 0, y = -50, relative = true }), { repeating = true })
hl.bind(win .. " + RIGHT", hl.dsp.window.resize({ x = 50, y = 0, relative = true }), { repeating = true })
hl.bind(win .. " + LEFT", hl.dsp.window.resize({ x = -50, y = 0, relative = true }), { repeating = true })

hl.bind(win .. " + PLUS", hl.dsp.layout("preselect r"))
hl.bind(win .. " + MINUS", hl.dsp.layout("preselect d"))

hl.bind(win .. " + mouse:272", hl.dsp.window.drag(), { mouse = true })
hl.bind(win .. " + mouse:273", hl.dsp.window.resize(), { mouse = true })

dofile(os.getenv("HOME") .. "/.config/generated/hypr/binds-host.lua")
