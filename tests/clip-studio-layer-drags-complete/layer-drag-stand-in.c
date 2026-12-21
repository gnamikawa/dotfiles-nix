#include <windows.h>
#include <windowsx.h>
#include <stdio.h>
#include <stdlib.h>

static HINSTANCE instance;
static HWND preview;
static BOOL pressed_on_layer_a;
static BOOL dragging;
static POINT press_point;

static BOOL in_upper_row_b(HWND window, int y)
{
    RECT client;
    GetClientRect(window, &client);
    return y < client.bottom / 2;
}

static void report(const char *line)
{
    printf("%s\n", line);
    fflush(stdout);
}

static void end_drag(void)
{
    pressed_on_layer_a = FALSE;
    dragging = FALSE;
    if (preview) {
        DestroyWindow(preview);
        preview = NULL;
    }
    ReleaseCapture();
}

static void cancel_drag(const char *reason)
{
    if (!pressed_on_layer_a && !dragging)
        return;
    char line[128];
    snprintf(line, sizeof line, "drag cancelled: %s", reason);
    end_drag();
    report(line);
}

static void open_drag_preview(HWND owner, LPARAM lparam)
{
    POINT cursor = {GET_X_LPARAM(lparam), GET_Y_LPARAM(lparam)};
    ClientToScreen(owner, &cursor);
    preview = CreateWindowExA(WS_EX_TOOLWINDOW | WS_EX_TOPMOST, "layer-drag-preview", "",
                              WS_POPUP | WS_BORDER, cursor.x + 12, cursor.y + 12, 220, 40, NULL, NULL, instance,
                              NULL);
    ShowWindow(preview, SW_SHOW);
    dragging = TRUE;
    report("drag started");
}

static void follow_cursor(HWND owner, LPARAM lparam)
{
    POINT cursor = {GET_X_LPARAM(lparam), GET_Y_LPARAM(lparam)};
    ClientToScreen(owner, &cursor);
    SetWindowPos(preview, NULL, cursor.x + 12, cursor.y + 12, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
}

static LRESULT CALLBACK main_procedure(HWND window, UINT message, WPARAM wparam, LPARAM lparam)
{
    switch (message) {
    case WM_LBUTTONDOWN:
        if (!in_upper_row_b(window, GET_Y_LPARAM(lparam))) {
            pressed_on_layer_a = TRUE;
            press_point.x = GET_X_LPARAM(lparam);
            press_point.y = GET_Y_LPARAM(lparam);
            SetCapture(window);
            report("pressed on layer A");
        }
        return 0;
    case WM_MOUSEMOVE:
        if (pressed_on_layer_a && !dragging && abs(GET_Y_LPARAM(lparam) - press_point.y) > 8)
            open_drag_preview(window, lparam);
        else if (dragging)
            follow_cursor(window, lparam);
        return 0;
    case WM_LBUTTONUP:
        if (dragging) {
            BOOL over_b = in_upper_row_b(window, GET_Y_LPARAM(lparam));
            end_drag();
            report(over_b ? "drop: A above B" : "drop: outside B");
        } else if (pressed_on_layer_a) {
            end_drag();
            report("released without dragging");
        }
        return 0;
    case WM_CAPTURECHANGED:
        if ((HWND)lparam != window)
            cancel_drag("mouse capture lost");
        return 0;
    case WM_CANCELMODE:
        cancel_drag("cancel mode");
        break;
    case WM_PAINT: {
        PAINTSTRUCT paint;
        HDC context = BeginPaint(window, &paint);
        RECT client;
        GetClientRect(window, &client);
        RECT row_b = {0, 0, client.right, client.bottom / 2};
        RECT row_a = {0, client.bottom / 2, client.right, client.bottom};
        FillRect(context, &row_b, (HBRUSH)GetStockObject(GRAY_BRUSH));
        FillRect(context, &row_a, (HBRUSH)GetStockObject(LTGRAY_BRUSH));
        TextOutA(context, 20, 20, "Layer B", 7);
        TextOutA(context, 20, client.bottom / 2 + 20, "Layer A", 7);
        EndPaint(window, &paint);
        return 0;
    }
    case WM_DESTROY:
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcA(window, message, wparam, lparam);
}

int WINAPI WinMain(HINSTANCE this_instance, HINSTANCE previous, LPSTR command_line, int show)
{
    instance = this_instance;

    WNDCLASSA preview_class = {0};
    preview_class.lpfnWndProc = DefWindowProcA;
    preview_class.hInstance = instance;
    preview_class.hbrBackground = (HBRUSH)GetStockObject(WHITE_BRUSH);
    preview_class.lpszClassName = "layer-drag-preview";
    RegisterClassA(&preview_class);

    WNDCLASSA main_class = {0};
    main_class.lpfnWndProc = main_procedure;
    main_class.hInstance = instance;
    main_class.hCursor = LoadCursor(NULL, IDC_ARROW);
    main_class.lpszClassName = "layer-drag-main";
    RegisterClassA(&main_class);

    HWND main_window = CreateWindowExA(0, "layer-drag-main", "layer drag stand-in main", WS_OVERLAPPEDWINDOW, 100,
                                       100, 800, 600, NULL, NULL, instance, NULL);
    ShowWindow(main_window, show);

    MSG message;
    while (GetMessageA(&message, NULL, 0, 0) > 0) {
        TranslateMessage(&message);
        DispatchMessageA(&message);
    }
    return 0;
}
