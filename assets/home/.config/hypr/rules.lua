hl.window_rule({ match = { class = "nm-connection-editor" }, float = true })
hl.window_rule({ match = { class = ".blueman-manager-wrapped" }, float = true })
hl.window_rule({ match = { class = "org.pulseaudio.pavucontrol" }, float = true })
hl.window_rule({ match = { class = "Thunar", title = "^rename.*" }, float = true })
hl.window_rule({
	match = { class = "firefox", title = "^Picture-in-Picture.*", float = true },
	rounding = 20,
})

hl.window_rule({
	match = {
		class = "^firefox$",
		title = "^Picture-in-Picture.*",
	},
	suppress_event = "maximize",
})

hl.window_rule({ match = { class = "^firefox$" }, focus_on_activate = true })

hl.window_rule({ match = { float = false }, no_shadow = true })

hl.window_rule({
	match = { class = "^com\\.discordapp\\.Discord$", title = "^Discord( Updater)?$" },
	workspace = "special:_hidden silent",
})

hl.window_rule({ match = { class = "^clipstudiopaint\\.exe$", title = ".+" }, center = true })
hl.window_rule({ match = { class = "^clipstudiopaint\\.exe$", title = "^$" }, no_initial_focus = true })

local function isMiddleOf(monitor, x, y)
	return math.abs(x - monitor.width / monitor.scale / 2) <= 2
		and math.abs(y - monitor.height / monitor.scale / 2) <= 2
end

local function recentreIfCentredForAnotherMonitor(window)
	local shownOn = window.monitor
	if not (window.xwayland and window.floating and shownOn) then
		return
	end
	local x = window.at.x + window.size.x / 2 - shownOn.x
	local y = window.at.y + window.size.y / 2 - shownOn.y
	for _, monitor in ipairs(hl.get_monitors()) do
		if monitor.name ~= shownOn.name and isMiddleOf(monitor, x, y) then
			hl.dispatch(hl.dsp.window.center({ window = window }))
			return
		end
	end
end
hl.on("window.open", recentreIfCentredForAnotherMonitor)

hl.layer_rule({ match = { namespace = "^ags-bar$" }, no_anim = true })
hl.layer_rule({ match = { namespace = "^ags-window-context$" }, no_anim = true })
hl.layer_rule({ match = { namespace = "^ags-window-context@focused-window$" }, no_anim = true })
hl.layer_rule({ match = { namespace = "^ags-notifications$" }, no_anim = true })
hl.layer_rule({ match = { namespace = "^ags-window-menu$" }, animation = "slide left" })
hl.layer_rule({ match = { namespace = "^ags-runner$" }, animation = "slide" })
hl.layer_rule({ match = { namespace = "^ags-ws-viz$" }, animation = "fade" })
hl.layer_rule({ match = { namespace = "^ags-pairing-card$" }, animation = "slide right" })
