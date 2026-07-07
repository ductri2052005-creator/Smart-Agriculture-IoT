# 🌱 Smart Agriculture IoT System

Chào mừng bạn đến với kho lưu trữ dự án **Smart Agriculture IoT System** (Hệ thống Nông nghiệp Thông minh IoT). Dự án này được phát triển nhằm mục đích giám sát và điều khiển tự động các thông số môi trường nông nghiệp thông qua vi điều khiển ESP32 và ứng dụng Web Dashboard.

## 📁 Cấu trúc thư mục

Kho lưu trữ bao gồm 2 thành phần chính:

1. **`Smart_Agri_Gateway/`**: Chứa toàn bộ mã nguồn C++ (viết trên nền tảng PlatformIO) cho vi điều khiển ESP32. Đặc biệt, thư mục này đã tích hợp sẵn thiết kế mạch mô phỏng **Wokwi** (`diagram.json`).
2. **`lab1/`**: Chứa mã nguồn của ứng dụng Web Dashboard (HTML, CSS, JavaScript) được kết nối trực tiếp với **Firebase Realtime Database** để hiển thị dữ liệu trực quan và điều khiển thiết bị từ xa.
3. Các tệp báo cáo PDF/Word được đặt ở ngoài cùng để giảng viên tiện theo dõi.

## 🚀 Các tính năng chính

* **Thu thập dữ liệu**: Đọc dữ liệu từ cảm biến Nhiệt độ - Độ ẩm (DHT22), độ ẩm đất, và cảm biến ánh sáng.
* **Điều khiển tự động**: Tích hợp các module điều khiển như Máy bơm (Pump), Quạt thông gió (Fan).
* **Đồng bộ thời gian thực**: Sử dụng Firebase Realtime Database để đồng bộ trạng thái giữa phần cứng (ESP32) và Web Dashboard với độ trễ cực thấp.
* **Lưu trữ đám mây**: Dữ liệu cảm biến được đẩy lên nền tảng **ThingSpeak** để vẽ biểu đồ và phân tích thống kê.

## 🛠 Hướng dẫn cài đặt và sử dụng

### 1. Chạy phần cứng (Mô phỏng Wokwi trên VS Code)
Dự án đã được thiết lập sẵn để mô phỏng hoàn chỉnh mà không cần mạch thật.
* **Bước 1**: Tải và cài đặt phần mềm **Visual Studio Code** cùng với extension **PlatformIO** và extension **Wokwi Simulator**.
* **Bước 2**: Mở thư mục `Smart_Agri_Gateway` bằng VS Code.
* **Bước 3**: Mở file `diagram.json`.
* **Bước 4**: Nhấn nút **Play** của Wokwi (hoặc nhấn `F1` -> Gõ `Wokwi: Start Simulator`) để bắt đầu chạy mô phỏng mạch điện.

### 2. Chạy Web Dashboard
* **Bước 1**: Mở thư mục `lab1`.
* **Bước 2**: Chạy file `index.html` bằng trình duyệt web của bạn (Khuyên dùng tiện ích **Live Server** trên VS Code để mở).
* **Bước 3**: Giao diện Web sẽ hiện lên, tự động lấy dữ liệu từ Firebase và cho phép bạn theo dõi cũng như điều khiển các thiết bị trong mạch Wokwi đang chạy.

## 📌 Lưu ý
- Đảm bảo máy tính có kết nối Internet ổn định để ESP32 trong Wokwi có thể giao tiếp được với Firebase và ThingSpeak.
- Dự án này là bài tập môn Thực tập IoT.

---
## 👨‍🎓 Thông tin thực hiện
- **Sinh viên thực hiện:** 
  - Nguyễn Đức Trí - 23161202
  - Suntiphap Souphaphone - 23161L01
- **Giảng viên hướng dẫn:** TS. Trương Quang Phúc

*Dự án được xây dựng với ❤️ bằng PlatformIO, Wokwi, và Firebase.*
