hl.window_rule({ match = { class = "nm-connection-editor" }, float = true })
hl.window_rule({ match = { class = ".blueman-manager-wrapped" }, float = true })
hl.window_rule({ match = { class = "org.pulseaudio.pavucontrol" }, float = true })
hl.window_rule({ match = { class = "Thunar", title = "^rename.*" }, float = true })
hl.window_rule({
	match = { class = "firefox", title = "Picture-in-Picture", float = true },
	rounding = 20,
})

hl.window_rule({
	match = {
		class = "^firefox$",
		title = "^Picture-in-Picture$",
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

hl.window_rule({
	match = { class = "^clipstudio(paint)?\\.exe$", title = "^$" },
	workspace = "special:_hidden silent",
})

hl.layer_rule({ match = { namespace = "^ags-bar$" }, no_anim = true })
hl.layer_rule({ match = { namespace = "^ags-window-menu$" }, animation = "slide" })
hl.layer_rule({ match = { namespace = "^ags-runner$" }, animation = "slide" })
hl.layer_rule({ match = { namespace = "^ags-ws-viz$" }, animation = "fade" })
