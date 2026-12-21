#include <windows.h>
#include <commctrl.h>
#include <stdio.h>
#include <string.h>

enum { show_popup_timer = 1, hide_popup_timer = 2 };

static const char *variant;
static HWND popup;
static HWND tooltip;
static TOOLINFOA tool;

static LRESULT CALLBACK popup_procedure(HWND window, UINT message, WPARAM wparam, LPARAM lparam)
{
    return DefWindowProcA(window, message, wparam, lparam);
}

static void create_plain_popup(HINSTANCE instance)
{
    WNDCLASSA popup_class = {0};
    popup_class.lpfnWndProc = popup_procedure;
    popup_class.hInstance = instance;
    popup_class.hbrBackground = (HBRUSH)GetStockObject(WHITE_BRUSH);
    popup_class.lpszClassName = "tooltip-stand-in-popup";
    RegisterClassA(&popup_class);

    popup = CreateWindowExA(WS_EX_TOOLWINDOW | WS_EX_TOPMOST, "tooltip-stand-in-popup", "",
                            WS_POPUP | WS_BORDER, 300, 300, 160, 28, NULL, NULL, instance, NULL);
}

static void create_tooltip_control(HWND owner, HINSTANCE instance)
{
    INITCOMMONCONTROLSEX controls = {sizeof controls, ICC_WIN95_CLASSES};
    InitCommonControlsEx(&controls);

    tooltip = CreateWindowExA(WS_EX_TOPMOST, TOOLTIPS_CLASSA, NULL, WS_POPUP | TTS_NOPREFIX | TTS_ALWAYSTIP,
                              CW_USEDEFAULT, CW_USEDEFAULT, CW_USEDEFAULT, CW_USEDEFAULT, owner, NULL,
                              instance, NULL);

    memset(&tool, 0, sizeof tool);
    tool.cbSize = TTTOOLINFOA_V1_SIZE;
    tool.uFlags = TTF_TRACK | TTF_ABSOLUTE;
    tool.hwnd = owner;
    tool.lpszText = "Tooltip stand-in";
    SendMessageA(tooltip, TTM_ADDTOOLA, 0, (LPARAM)&tool);
}

static void show_tooltip_like_popup(void)
{
    if (strcmp(variant, "show") == 0)
        ShowWindow(popup, SW_SHOW);
    else if (strcmp(variant, "show-no-activate") == 0)
        ShowWindow(popup, SW_SHOWNOACTIVATE);
    else {
        SendMessageA(tooltip, TTM_TRACKPOSITION, 0, MAKELPARAM(300, 300));
        SendMessageA(tooltip, TTM_TRACKACTIVATE, TRUE, (LPARAM)&tool);
    }
}

static void hide_tooltip_like_popup(void)
{
    if (tooltip)
        SendMessageA(tooltip, TTM_TRACKACTIVATE, FALSE, (LPARAM)&tool);
    else
        ShowWindow(popup, SW_HIDE);
}

static LRESULT CALLBACK main_procedure(HWND window, UINT message, WPARAM wparam, LPARAM lparam)
{
    if (message == WM_TIMER && wparam == show_popup_timer) {
        KillTimer(window, show_popup_timer);
        show_tooltip_like_popup();
        printf("popup visible: %d\n", IsWindowVisible(tooltip ? tooltip : popup) ? 1 : 0);
        fflush(stdout);
        SetTimer(window, hide_popup_timer, 2000, NULL);
        return 0;
    }
    if (message == WM_TIMER && wparam == hide_popup_timer) {
        KillTimer(window, hide_popup_timer);
        hide_tooltip_like_popup();
        return 0;
    }
    if (message == WM_DESTROY) {
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcA(window, message, wparam, lparam);
}

int WINAPI WinMain(HINSTANCE instance, HINSTANCE previous, LPSTR command_line, int show)
{
    variant = command_line && *command_line ? command_line : "show";

    WNDCLASSA main_class = {0};
    main_class.lpfnWndProc = main_procedure;
    main_class.hInstance = instance;
    main_class.hbrBackground = (HBRUSH)GetStockObject(LTGRAY_BRUSH);
    main_class.hCursor = LoadCursor(NULL, IDC_ARROW);
    main_class.lpszClassName = "tooltip-stand-in-main";
    RegisterClassA(&main_class);

    HWND main_window = CreateWindowExA(0, "tooltip-stand-in-main", "tooltip stand-in main",
                                       WS_OVERLAPPEDWINDOW, 100, 100, 800, 600, NULL, NULL, instance, NULL);

    if (strcmp(variant, "tooltip-control") == 0)
        create_tooltip_control(main_window, instance);
    else
        create_plain_popup(instance);

    ShowWindow(main_window, show);
    SetTimer(main_window, show_popup_timer, 5000, NULL);

    MSG message;
    while (GetMessageA(&message, NULL, 0, 0) > 0) {
        TranslateMessage(&message);
        DispatchMessageA(&message);
    }
    return 0;
}
