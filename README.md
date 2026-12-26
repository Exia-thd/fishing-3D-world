# PROJECT ABYSSAL HORIZON — Game Câu Cá 3D Siêu Thực 100 Map Phong Cách Điều Khiển Naraka (Unity 6 HDRP)

Tựa game mô phỏng câu cá 3D góc nhìn thứ ba siêu thực trên **Unity 6 (`6000.1.4f1` HDRP)**, kết hợp cảm giác điều khiển cơ động – leo trèo – đọc nhịp – phản xạ dòng cá kiểu *Naraka: Bladepoint*, động cơ vật lý bộ câu **120 Hz** chuẩn cơ học thực tế, hệ sinh thái **262 loài cá chuẩn kỷ lục IGFA**, **100 bản đồ thực tế chia theo 12 Quần Xã Sinh Thái Gốc**, và **LiveScope Sonar** quét không gian thật (không dùng timer ẩn hay tín hiệu giả).

## Tính Năng Cốt Lõi Đã Triển Khai
1. **Điều Khiển & 5 Camera Rigs Phong Cách Naraka (`Assets/Scripts/Character/`)**:
   - Di chuyển 8 hướng, lội suối nông, leo trèo ghềnh đá parkour (`Space`), bước né giữ trụ (`Shift`), cúi ẩn nấp/trượt dốc (`C`/`Ctrl`), khóa điểm ngắm tam giác (`Q`), nhìn tự do 360° (`Alt`), và tùy chọn **Camera-Only Lock-on** (`~`/`Mouse5`).
   - 5 Camera Rigs chuyển mượt: `CR_Exploration` (có thanh trượt **FOV 75°–110°**), `CR_StealthSight` (kính phân cực giảm chói mặt nước), `CR_CastAimOTS` (vòng cung ném mồi tính gió thực), `CR_DynamicFight` (tự lùi boom theo độ cong cần Elastica), và `CR_UnderwaterCam` (`U`).
   - Nhịp tác chiến: **Giữ LMB** nạp lực Focus Cast (`C`/`Shift` để **Focus-Cancel** tức thì), **RMB** giật đóng lưỡi/bẩy cần, và phím phản xạ độc lập **`E` / `Mouse4`** cho **Counter-Surge / Bow-to-the-Fish** khi cá nhảy lắc đầu.
2. **Động Cơ Vật Lý Bộ Câu 120 Hz (`Assets/Scripts/Physics/`)**:
   - **Elastica Phôi Cần (`N=40` đốt)**: Hỗ trợ đủ 8 nhóm cần (Ultralight, Baitcasting, Carp Test Curve lb, Surfcasting, Fly AFFTA wt, Ice, Jigging/Popping, Offshore IGFA) và 5 Action (`ExtraFast` → `Slow`); tính năng lượng đàn hồi tích trữ $U = \frac{1}{2}\int \frac{M^2}{EI}\,ds$ giảm xóc cho lưỡi ba tiêu.
   - **Khí Động Học Ném Mồi & Phanh Máy Ngang**: Lực cản bậc hai trong gió ngược 3D (góc tối ưu hạ xuống 15°–31° trong gió ngược 9 m/s), quán tính ống dây $\omega = v/r$, 3 cơ chế phanh **Magnetic ($\propto \omega$)**, **Centrifugal ($\propto \omega^2$)**, **DC 1000 Hz**, nút siết rơ ống dây và hãm ngón cái thủ công.
   - **Hiệu Ứng Cạn Ống Dây**: $D_{\text{curr}} = \sqrt{D_{\text{core}}^2 + f(D_{\text{full}}^2 - D_{\text{core}}^2)}$, tốc độ thu dây IPT thực và lực côn hiệu dụng $F_{\text{eff}} = F_{\text{base}} \cdot (D_{\text{full}} / D_{\text{curr}})$ (+61,2% tại 25% dây trên máy cỡ 8000) kèm cảnh báo quá nhiệt côn.
   - **Quang Học Dây & Cơ Chế Lưỡi**: Chiết suất Fluorocarbon (1.42) / PE Braid (1.51) / Mono (1.53), độ bền nút thắt (FG/PR Knot vs Simple Clinch), J-Hook giật chủ động vs **Circle Hook** tự đóng khi thu đều (cấm giật mạnh).
3. **Hệ Sinh Thái 262 Loài Cá IGFA, Môi Trường Khoa Học & LiveScope Sonar (`Assets/Scripts/Ecosystem/`, `Assets/Scripts/Sonar/`)**:
   - `Assets/Resources/Data/fish_species_250.json`: **262 loài cá thực tế** (gồm đầy đủ đặc trưng Việt Nam & ĐNÁ: Cá Tra Dầu, Cá Hô, Cá Lóc Hoàng Đế, Cá Lóc Bông, Cá Chẽm, GT... + biến thể hiếm Albino/Melanistic/Xanthic/Legendary).
   - **EcoWeatherSubsystem**: Tầng chuyển nhiệt Thermocline 3D, Oxy hòa tan DO (suy giảm trước bình minh), xu hướng khí áp 3–6h điều phối mây/ánh sáng/gió, Thủy triều đổi bản đồ dòng chảy 2D, và lịch Solunar.
   - **AI Cá Hai Tầng**: Tầng 1 render cả đàn bằng GPU Instancing + Vertex Shader (`FishSwimWPO.shader` kỹ thuật *ABZU*); Tầng 2 Hoán đổi sang Cá Hero với FSM đầy đủ và 6 phong cách chiến đấu (`HeadshakeJumper`, `Tailwalker`, `ReefDiver`, `PelagicSprinter`, `BottomRoller`, `CoverSnagger`).
   - **LiveScope Sonar Thật**: Quét địa hình đáy, chướng ngại vật chìm, vị trí mồi và cá thật theo thời gian thực (`Forward` 152m ngọt / 107m mặn, `Down`, `Perspective` + `GPS Spot-Lock`).
4. **100 Bản Đồ Thực Tế / 12 Master Biomes & Pipeline Tự Động Hóa (`Assets/Scripts/World/`, `Tools/`)**:
   - `Assets/Resources/Data/100_maps_manifest.csv`: Đủ **100 địa danh thực tế** (Hồ Trị An, Sông Tiền/Hậu, U Minh, Đất Mũi Cà Mau, Vịnh Hạ Long, Phú Quốc, Côn Đảo, Sông Đà, Ghềnh Đá Nha Trang, Amazon, Everglades, Lofoten, Cabo Blanco...) kèm ghi công Copernicus DEM GLO-30.
   - `Tools/GIS/preprocess_dem_bathymetry.py` & `Tools/Blender/batch_optimize_fish_assets.py`: Pipeline tự động hóa dữ liệu DEM/Bathymetry và tối ưu mesh cá 3D.

## Cách Chơi Ngay Bằng File `.exe` (Windows x64)
1. Nhấn đúp trực tiếp file: `release-win-x64\AbyssalHorizon3D-win32-x64\AbyssalHorizon3D.exe` để vào chơi ngay không cần cài Unity!
2. Muốn build lại `.exe` sau khi chỉnh sửa mã nguồn trong `desktop-playable/`:
   ```powershell
   cd desktop-playable
   npm run pack:win
   ```

## Hướng Dẫn Mở & Build Bằng Unity 6 HDRP
1. Cài **Unity 6 (`6000.1.4f1` hoặc bản 6000.1+ tương đương)** qua **Unity Hub**.
2. Trong Unity Hub, chọn **Add -> Add project from disk** và trỏ tới thư mục `e:\GameDEV\fishing-3D-world`.
3. Mở scene `Assets/Scenes/VerticalSlice_HoTriAn.unity` (hoặc bấm menu **`Abyssal Horizon -> 1. Build & Open Vertical Slice Scene (Ho Tri An)`**).
4. Nhấn **Play** để trải nghiệm ngay bản Vertical Slice **Hồ Trị An (Việt Nam)** và bấm **`M`** để dịch chuyển thử sang bất kỳ bản đồ nào trong 100 bản đồ!
5. Chạy bộ kiểm định vật lý tại **Window -> General -> Test Runner -> EditMode** (`FishingPhysicsTests`).

## Phím Điều Khiển Nhanh
| Phím | Chức năng |
|---|---|
| `WASD` / `Space` | Di chuyển 8 hướng, lội suối / Nhảy & giữ để leo ghềnh đá parkour |
| `Shift` / `C` (`Ctrl`) | Giữ chạy nhanh hoặc nhấn bước né đổi trụ / Cúi ẩn nấp hoặc trượt dốc |
| `Giữ LMB` (`C`/`Shift` hủy) | Tụ lực ném mồi (Focus Cast) / Thu dây khi mồi dưới nước |
| `RMB` / `E` (`Mouse4`) | Giật đóng lưỡi hoặc bẩy cần / **Phản xạ Counter-Surge (Bow-to-the-Fish)** |
| `Con lăn chuột` / `1-4` | Chỉnh phanh máy ngang hoặc lực côn / Đổi nhanh 4 bộ cần |
| `Q` / `Alt` / `~` (`Mouse5`) | Khóa điểm ném tam giác / Nhìn tự do 360° / Bật tắt Camera-Only Lock-on |
| `L` / `U` / `Tab` / `M` / `F` | LiveScope Sonar / Camera dưới nước / Hộp đồ & FOV / 100 Map / Fishpedia 262 loài |
