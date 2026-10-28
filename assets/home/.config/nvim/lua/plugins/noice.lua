return {
  {
    "folke/noice.nvim",
    opts = {
      messages = {
        enabled = true,
        view = "mini",
        view_error = "mini",
        view_warn = "mini",
        view_history = "messages",
        view_search = "virtualtext",
      },
      redirect = {
        view = "popup",
        filter = { event = "msg_show" },
      },
    },
  },
}
