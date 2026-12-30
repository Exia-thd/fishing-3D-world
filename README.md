# Câu cá 3D

Game câu cá góc nhìn thứ ba: 103 bản đồ thuộc 12 vùng sinh thái, cá có hành vi và dáng thân theo loài, dòng cá mô phỏng ở 120 Hz, có bảo vệ, drone và ca nô rượt đuổi.

Bản chính là `desktop-playable` (Three.js + Electron). Bản Unity trong `Assets/` đang tạm dừng, xem [docs/UNITY.md](docs/UNITY.md).

## Chơi

Mở `release-win-x64\v8.6.2\AbyssalHorizon3D-win32-x64\AbyssalHorizon3D.exe`. Tiến trình được lưu tự động trong thư mục dữ liệu của người dùng.

## Một chuyến câu trộm

Vào bờ, câu, rồi mang cá ra một trong bốn lối thoát mới bán được. Mỗi chuyến có một lối bị canh. Bản đồ giấy (`M`) ghi lối thoát, chỗ nấp và hốc giấu cá.

- **Bảo vệ** nhìn thấy, nghe thấy, gọi bộ đàm, chạy chặn đầu và lục chỗ nấp quanh nơi mất dấu. Họ không biết vị trí của bạn nếu không thấy và không nghe.
- **Trốn:** khuất mắt họ, chạy thêm một đoạn rồi mới chui vào ống cống, gầm sàn, thuyền úp, hoặc cúi trong bụi rậm. Có người lục thì giữ `Space` nín thở.
- **Drone** soi dọc bờ, ban đêm thấy thân nhiệt xuyên bụi rậm; mái che, tán cây và lặn thì nó không thấy. **Ca nô** không vào được chỗ cạn.
- **Bị níu áo** thì đập `E` để giằng ra, mỗi chuyến một lần. Giằng được thì người gác ngã, chậm tay thì bị ghì xuống. Quẳng bao cá (`Z`) giữ chân người đuổi, ném đá (`R`) dụ họ đi chỗ khác.
- **Tẩu thoát:** giữ `E` ở lối thoát (xe máy thì leo lên nổ máy) tới khi đếm xong. Bị thấy từ xa thì đếm chậm nửa, người gác áp sát dưới 10 m thì đứng đếm. Thoát được là xem đoạn chạy thoát, tổng kết bữa câu, mở hồ mới, rồi về màn hình chính.
- **Mở hồ mới:** lên cấp thì hồ vào danh sách chờ; mỗi chuyến mang được cá ra mở 1 hồ, cả chuyến không ai thấy thì 2 hồ.
- **Mỗi đêm một chỉ tiêu** (18:00 tới 6:00, giờ trong game). Hụt thì nợ, hụt hai đêm liền bị giữ một bộ cần, ba đêm liền vào màn phạt: lao động công ích hoặc chuyến trả nợ. Không bao giờ mất cấp, sổ cá, bản đồ hay đồ đã mua. Không thích thì bật "Câu thong thả" trong Cài đặt.

### Mức khó và nâng cấp (`N`)

| Mức | Người gác (hẹp – rộng) | Giá cá | Chỉ tiêu |
|---|---|---|---|
| Dễ | 4 – 5 | −20% | ×0,7 |
| Vừa | 6 – 8 | thường | ×1 |
| Khó | 8 – 11, ca nô tuần sẵn | +35% | ×1,25 |
| Ác mộng | 10 – 14, ca nô tuần sẵn, drone ra rất sớm | +80% | ×1,5 |

Bản đồ tàu ngoài khơi có 1–2 người. Vùng nóng thêm tối đa 2 người. Giỏ còn cá thì chưa đổi mức được.

Tiền câu trộm mua được chín món: giày chạy, sức bền, đế êm, áo tối màu, buồng phổi, ba lô, khoẻ tay, tai mắt, mối quen. Bậc cao đòi cấp cao hơn. Giá và tác dụng nằm trong `src/progress/perks.ts`.

### Nhân vật (`P`)

23 người, mỗi người một kỹ năng riêng. Ba người có sẵn, mười người mua bằng tiền khi đủ cấp, mười người mở bằng việc làm được trong game (câu đủ loài, cắt đuôi người gác, giằng ra được...). Chín kỹ năng phải bấm `G`, có thời gian hồi; còn lại lúc nào cũng có tác dụng. Danh sách nằm trong `src/character/characters.ts`.

### Bản đồ rượt đuổi và thời tiết

Đất sau bờ của hầu hết bản đồ sâu 150–170 m, có hàng rào nhảy qua được (`Space`) mà người gác phải vòng, vách và đống rơm che mắt, nhà thông hai đầu để lách. Ba bản đồ dựng riêng, mở sẵn từ cấp 1: **Làng Bến Rơm**, **Rừng Già Suối Mây**, **Thung Lũng Mùa Mưa**.

Trời đổi giữa quang mây, nhiều mây, mưa, giông, sương mù và tuyết, tuỳ vùng. Mưa át tiếng chân, sương che mắt người gác, giông thì drone không bay nhưng chớp làm lộ mình. Đất ướt và tuyết in dấu chân, người gác mất dấu sẽ lần theo; lội nước thì đứt dấu.

## Rê mồi

Cá không cắn ngẫu nhiên. Một con để ý mồi sẽ quay đầu, bám theo, ngắm rồi mới táp hoặc bỏ đi. Mỗi kiểu cá thích một nhịp: thu đều tay, thu rồi dừng, nhấp cách quãng, hoặc nhấp cho nước bắn. Giật dồn dập làm cá sợ. Nhìn bóng đen và vệt rẽ nước quanh phao, hoặc bấm `U` để nhìn dưới nước.

Khi dòng, cá ra dấu khoảng 0,7 giây trước khi phóng chạy, đổi hướng hoặc lắc đầu: nước sôi lên, ngọn cần rung, dây đổi tiếng. Chỉ dẫn phím chỉ hiện mấy lần đầu; muốn hiện mãi thì bật trong Cài đặt (`O`).

## Phím

| Phím | Tác dụng |
|---|---|
| `W A S D`, `Space` | Đi, nhảy; ra chỗ sâu thì bơi; đang nấp thì `Space` là nín thở |
| `Shift` | Giữ để chạy, bấm đúp để lộn |
| `C` | Cúi, đi êm và khó bị thấy; đang bơi thì lặn |
| `X` | Cất hoặc rút cần. Dây còn ngoài nước thì thu thật nhanh rồi cất, đang mắc cá thì cắt dây |
| `Shift` + chạy | Dây còn ngoài nước thì tự thu nhanh, cần vẫn cầm trên tay |
| Chuột trái | Giữ rồi thả để ném; giữ để thu dây |
| Chuột phải | Nhấp mồi, giật đóng lưỡi, ghì cần |
| `A` / `D` khi dòng cá | Ghì cần ngược hướng cá |
| `E` | Đỡ cú lắc đầu, vớt cá, chui nấp, lên xuồng, giấu cá; giữ để thoát |
| `Z` / `R` | Quẳng bao cá, ném đá |
| Lăn chuột | Tăng giảm côn máy |
| `1`–`4` | Đổi bộ cần |
| `L` / `V` / `K` / `[` `]` | Sonar: bật, đổi chế độ, khoá chỗ, đổi tầm quét |
| `U` | Nhìn dưới nước theo mồi |
| `G` | Dùng kỹ năng của nhân vật |
| `P` | Chọn và mở khoá nhân vật |
| `M` / `B` / `N` / `H` / `O` | Bản đồ, cửa hàng, nâng cấp và mức khó, sổ cá, cài đặt |
| `I` | Ẩn hiện bảng phím nhanh bên phải màn hình |
| `J` / `Esc` | Ẩn hiện nhiệm vụ, tạm dừng |

## Phát triển

Chạy trong `desktop-playable`:

| Lệnh | Tác dụng |
|---|---|
| `npm install` | Cài thư viện |
| `npm run assets` | Tải model và texture CC0 (Poly Haven) không nằm trong git, rồi nén mọi ảnh sang KTX2 vào `public/assets/gpu`. Phải chạy một lần sau khi clone |
| `npm run dev` | Chạy ở http://localhost:4200, thêm `?debug` để mở `window.__g` |
| `npm test` | Test vật lý, cá, tiến trình |
| `npm run test:e2e` | Chơi thử tự động trong Chrome thật, cần khoảng 15 phút |
| `node tests/e2e/atlas.mjs <ra.jpg> 1 12` | Chụp nhiều bản đồ ghép thành một tấm để soi hình |
| `node tests/e2e/chase.mjs SEAsiaMekong 20` | Bot rượt đuổi: đếm tỉ lệ bị tóm và thoát |
| `node tests/e2e/pace.mjs MAP_001,MAP_028` | Đo phân bố thời gian khung hình khi đang chơi |
| `npm run pack:win` | Đóng gói exe vào `release-win-x64/v<phiên bản>` |

Nét riêng của từng bản đồ (địa hình, màu nước, công trình) nằm trong `src/world/mapTraits.ts`, mỗi bản đồ một dòng. Model Sketchfab đã xử lý nằm sẵn trong git; muốn làm lại thì đặt biến môi trường `SKETCHFAB_TOKEN` và chạy `tools/assets/fetch-sketchfab.mjs`.

Nguồn và giấy phép của mọi asset: [ASSET_LICENSES.csv](ASSET_LICENSES.csv).
