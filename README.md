# My CodexBar

Mở khay hệ thống Windows, chọn **Dashboard** để xem từng tài khoản còn bao nhiêu phần trăm và khi nào hạn mức được đặt lại.

![Dashboard với dữ liệu mẫu](docs/images/my-codexbar.png)

## Cách dùng

1. Vào **Settings → Providers** để bật dịch vụ và thêm tài khoản.
2. Xem hai cột **5h** và **Weekly**. Giờ hiển thị theo máy tính. Viền vàng báo còn tối đa 24 giờ trước khi hạn mức tuần được đặt lại.
3. Bấm **Refresh** hoặc **Ctrl+R** để lấy số liệu mới. Nếu vừa thêm tài khoản mà chưa thấy hạn mức, hãy thử bước này trước.

## Build trên Windows

Cần Rust, Node.js 24, pnpm và Visual Studio Build Tools có **Desktop development with C++**. Chạy trong PowerShell tại thư mục gốc của repo.

```powershell
. .\scripts\worktree-env.ps1 -RepoRoot (Get-Location).Path
pnpm --dir apps/desktop-tauri install --frozen-lockfile
pnpm --dir apps/desktop-tauri run tauri:build
& "$env:CARGO_TARGET_DIR\release\codexbar-desktop-tauri.exe"
```

Bản này phát triển từ [Win-CodexBar](https://github.com/nesszer/Win-CodexBar), bản Windows của [CodexBar](https://github.com/steipete/CodexBar). Xem [giấy phép MIT](LICENSE) và [ghi nhận tác giả](NOTICE).
