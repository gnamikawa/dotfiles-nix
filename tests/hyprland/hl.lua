local stub = {}

local function dispatcherPath(path)
	return setmetatable({}, {
		__index = function(_, key)
			return dispatcherPath(path and (path .. "." .. key) or key)
		end,
		__call = function(_, ...)
			return { dispatcher = path, args = { ... } }
		end,
	})
end

local function mergeInto(target, source)
	for key, value in pairs(source) do
		if type(value) == "table" and type(target[key]) == "table" then
			mergeInto(target[key], value)
		else
			target[key] = value
		end
	end
end

function stub.install(fakes)
	fakes = fakes or {}
	local recorded = {
		binds = {},
		config = {},
		curves = {},
		animations = {},
		windowRules = {},
		layerRules = {},
		workspaceRules = {},
		monitors = {},
		devices = {},
		env = {},
		commands = {},
		dispatched = {},
		handlers = {},
	}
	local currentSubmap

	local function append(list, entry)
		table.insert(list, entry)
		return entry
	end

	---@diagnostic disable-next-line: missing-fields
	_G.hl = {
		dsp = dispatcherPath(nil),
		bind = function(keys, action, options)
			return append(
				recorded.binds,
				{ keys = keys, action = action, options = options or {}, submap = currentSubmap }
			)
		end,
		define_submap = function(name, defineBinds)
			currentSubmap = name
			defineBinds()
			currentSubmap = nil
		end,
		dispatch = function(action)
			table.insert(recorded.dispatched, action)
		end,
		config = function(values)
			mergeInto(recorded.config, values)
		end,
		curve = function(name, definition)
			recorded.curves[name] = definition
		end,
		animation = function(definition)
			table.insert(recorded.animations, definition)
		end,
		window_rule = function(rule)
			return append(recorded.windowRules, rule)
		end,
		layer_rule = function(rule)
			return append(recorded.layerRules, rule)
		end,
		workspace_rule = function(rule)
			return append(recorded.workspaceRules, rule)
		end,
		monitor = function(rule)
			table.insert(recorded.monitors, rule)
		end,
		device = function(rule)
			table.insert(recorded.devices, rule)
		end,
		env = function(name, value)
			recorded.env[name] = value
		end,
		exec_cmd = function(command)
			table.insert(recorded.commands, command)
		end,
		on = function(event, handler)
			recorded.handlers[event] = recorded.handlers[event] or {}
			table.insert(recorded.handlers[event], handler)
		end,
		get_monitors = function()
			return fakes.monitors or {}
		end,
		get_active_workspace = function()
			return fakes.activeWorkspace or { id = 1 }
		end,
	}

	return recorded
end

function stub.loadFromHomeIn(homeVariable, fakes)
	local home = assert(os.getenv(homeVariable), homeVariable .. " is not set")
	local recorded = stub.install(fakes)
	local realGetenv = os.getenv
	---@diagnostic disable-next-line: duplicate-set-field
	os.getenv = function(name)
		if name == "HOME" then
			return home
		end
		return realGetenv(name)
	end
	local loaded, failure = pcall(dofile, home .. "/.config/hypr/hyprland.lua")
	os.getenv = realGetenv
	assert(loaded, failure)
	return recorded
end

function stub.bindFor(recorded, keys, submap)
	for _, bind in ipairs(recorded.binds) do
		if bind.keys == keys and bind.submap == submap then
			return bind
		end
	end
	error("no bind for " .. keys)
end

function stub.finalAnimation(recorded, leaf)
	local final
	for _, animation in ipairs(recorded.animations) do
		if animation.leaf == leaf then
			final = animation
		end
	end
	return final
end

function stub.emit(recorded, event, ...)
	for _, handler in ipairs(recorded.handlers[event] or {}) do
		handler(...)
	end
end

function stub.commandOf(bind)
	if type(bind.action) == "function" then
		local command
		local realExecCmd = hl.exec_cmd
		hl.exec_cmd = function(ran)
			command = ran
		end
		bind.action()
		hl.exec_cmd = realExecCmd
		return command
	end
	assert(bind.action.dispatcher == "exec_cmd", bind.keys .. " is not an exec_cmd bind")
	return bind.action.args[1]
end

return stub
