local home = os.getenv("HOME")

dofile(home .. "/.config/generated/hypr/theme.lua")
dofile(home .. "/.config/generated/hypr/monitors.lua")
dofile(home .. "/.config/generated/hypr/env.lua")

dofile(home .. "/.config/hypr/binds.lua")
dofile(home .. "/.config/hypr/rules.lua")

hl.config({
	debug = {
		disable_logs = false,
	},

	general = {
		border_size = 1,
		gaps_in = 10,
		gaps_out = 20,

		col = {
			active_border = borderActive,
			inactive_border = borderDefault,
		},

		layout = "dwindle",
	},

	input = {
		follow_mouse = 0,
		float_switch_override_focus = 0,
	},

	misc = {
		disable_hyprland_logo = true,
		force_default_wallpaper = 0,
		disable_xdg_env_checks = true,
		disable_hyprland_guiutils_check = true,
		disable_watchdog_warning = true,
		disable_scale_notification = true,
		enable_anr_dialog = false,
	},

	ecosystem = {
		no_update_news = true,
		no_donation_nag = true,
	},

	decoration = {
		shadow = {
			enabled = true,
			range = 28,
			render_power = 3,
			offset = { 0, 5 },
			color = 0x38000000,
		},
	},

	animations = {
		enabled = true,
	},
})

hl.curve("ease", { type = "bezier", points = { { 0.16, 1 }, { 0.3, 1 } } })

hl.animation({ leaf = "windows", enabled = true, speed = 3, bezier = "ease", style = "popin 80%" })
hl.animation({ leaf = "workspaces", enabled = true, speed = 4, bezier = "ease", style = "slide" })
hl.animation({ leaf = "layers", enabled = true, speed = 3, bezier = "ease", style = "fade" })
hl.animation({ leaf = "border", enabled = true, speed = 6, bezier = "ease" })
hl.animation({ leaf = "fade", enabled = true, speed = 3, bezier = "ease" })

dofile(home .. "/.config/generated/hypr/animations.lua")
