# Kế hoạch nâng cấp fishing-3D-world

Ngày khảo sát: 2026-12-26. Đối tượng: bản đang chơi được `desktop-playable` (Three.js 0.172 + Electron), chạy thật trên GTX 970M ở 1480×900, qua đủ 12 biome.

## 0. Tình trạng (2026-12-26)

Đã làm trên nhánh `feat/upgrade`, bản 6.0.0 rồi 6.1.0. Các mục 1–6 bên dưới là bản khảo sát ban đầu, giữ nguyên để đối chiếu.

| Phase | Tình trạng |
|---|---|
| 0–2 | Xong. Các build cũ chưa xóa vì chưa có đồng ý |
| 3 | Xong. Nhân vật lấy từ Microsoft Rocketbox (MIT), cá dựng bằng code; bản 6.1.0 thay 6 dáng cá bằng model Sketchfab (lóc, chẽm, cờ buồm, marlin, chó, nục heo), dùng cho 11 loài |
| 4 | Xong, cả 12 vùng thay vì 3. Cảnh dựng bằng code cộng Poly Haven, bản 6.1.0 thêm thuyền, nhà sàn, sen, hộp đồ câu và máy câu từ Sketchfab |
| 5 | Xong cửa hàng, cấp, nhiệm vụ, sổ cá, bảo vệ, đóng gói. Bản 6.1.0 thêm nét riêng cho cả 100 bản đồ và texture KTX2 |

Model đề xuất nhưng không dùng: cá tầm (giấy phép cấm thương mại hoặc tư thế cong không dùng được), cá rô phi (game không có loài này), cần câu, tre và đước (bản dựng bằng code hợp hơn hoặc nhẹ hơn).

## 1. Kết luận

- Game không crash và FPS ổn (khoảng 55–100). Cái hỏng là **vòng lặp câu cá, lưu game, nhân vật và cảnh**.
- Thứ tự nên làm: sửa lỗi → làm lại trận dòng cá → thay nhân vật và cá → nước, trời, cảnh → chiều sâu gameplay.
- **Giữ Three.js, tạm đóng băng bản Unity.** Hai codebase chép cùng một ý tưởng; chỉ bản web có asset và chơi được. HDRP cũng nặng với GTX 970M.
- **Giữ `WebGLRenderer`, chưa chuyển WebGPU.** Nước hiện là `ShaderMaterial`, thứ WebGPURenderer không hỗ trợ, phải viết lại bằng TSL. [Tài liệu Three.js](https://threejs.org/manual/pages/webgpurenderer)
- **Làm sâu 3 biome trước khi quay lại 100 map**: Hồ Trị An, Vịnh Hạ Long, Cảng. 100 map hiện chỉ là 12 công thức địa hình đổi seed.

## 2. Lỗi tìm thấy

"Đã chạy" = tái hiện trong game. "Đọc code" = thấy rõ trong source, chưa dựng test riêng.

### P0: hỏng trải nghiệm chính

| # | Lỗi | Bằng chứng | Vị trí | Cách sửa |
|---|---|---|---|---|
| 1 | **Mất save mỗi lần mở lại exe** | Đã chạy: hai lần mở ra port 61207 rồi 64904, dữ liệu ghi lần đầu không còn ở lần sau. `localStorage` gắn với port | `electron/main.cjs`, `server.listen(0)` | Dùng protocol riêng `app://` cố định; lưu file JSON trong `userData`, có version và bản sao |
| 2 | **2/3 nhân vật ngã ngửa** | Đã chạy: thân nghiêng 77° và 78° (Ranger 4°). Bỏ track xoay Hips thì đứng lại | `assetManager.ts:107` | Retarget theo rest pose của từng rig, bù góc armature. Bỏ track Hips chỉ là vá tạm (còn nghiêng 17°) |
| 3 | **Dây câu tính sai khoảng cách** | Đã chạy: HUD báo dây ra 136 m khi cá cách 64 m. Mô phỏng cá 60 kg với cần 1: 11/12 lần "cạn dây" sau khoảng 7 giây | `fishingPhysics.ts:866-881` | Dây ra phải bám theo khoảng cách thật từ đầu cần tới cá |
| 4 | **Cá mệt hết sức vẫn không kéo vào được** | Đã chạy: cá tra 26 kg, thể lực 0, vẫn cách 68 m sau 22 giây giữ thu. Mô phỏng 25 kg với cần 1: 4/12 trận quá 180 giây | `ecosystem.ts:467-474` | Lực cá giảm mạnh khi mệt; tốc độ kéo do máy câu quyết định |
| 5 | **Cá cắn rồi chờ mãi** | Đã chạy: bỏ mặc hơn 14 giây vẫn giật được | `ecosystem.ts:391-400` | Cửa sổ cắn 0,6–1,8 giây tùy loài, trễ thì cá nhả |
| 6 | **Ném được lên đất** | Đã chạy: ném ra sau, mồi nằm ở cao độ 9,1 m trên đồi mà game báo `LureInWater` | `fishingPhysics.ts:773` | Kiểm tra va chạm địa hình khi mồi bay |

### P1: lỗi thấy ngay khi chơi

| # | Lỗi | Bằng chứng | Vị trí |
|---|---|---|---|
| 7 | Rò rỉ GPU khi đổi map: nạp lại **cùng một map** 8 lần, texture 161→305, geometry 132→198 | Đã chạy | `worldBuilder.ts:191`, `ecosystem.ts:174`, `patrolGuardSystem.ts:47` |
| 8 | 80/110 con cá **không có hình** nhưng vẫn cắn câu | Đã chạy | `ecosystem.ts:185` |
| 9 | 69/110 con bị ép về cỡ 0,95 m hoặc 2,35 m, nên cá bé cũng to gần 1 m | Đã chạy | `ecosystem.ts:203` |
| 10 | Nửa đêm vẫn sáng như ban ngày | Đã chạy | `main.ts:556` |
| 11 | Camera chui vào lá cây lúc vào map suối núi; chỉ tránh địa hình, không tránh vật thể | Đã chạy | `anglerController.ts:619` |
| 12 | Phím kẹt khi Alt-Tab, nhân vật tự chạy | Đã chạy | `main.ts:203`, thiếu xử lý `blur` |
| 13 | Nhấn Shift để chạy luôn bị lộn nhào và mất 12 thể lực | Đã chạy | `anglerController.ts:315` |
| 14 | Mở menu giữa trận: dây và phím E dừng nhưng cá vẫn chạy | Đọc code | `main.ts:561` và `580` |
| 15 | Bấm 1–4 khi đang dòng cá là mất cá | Đọc code | `fishingPhysics.ts:579` |
| 16 | Tắt "Giữ chuột để thu dây" thì gần như không thu được | Đọc code | `anglerController.ts:286` |
| 17 | Độ sâu và bọt nước tính theo tọa độ Z, không theo đáy thật, nên sai ở vịnh và mũi đá | Đọc code | `worldBuilder.ts:320`, `328` |
| 18 | Mép mặt nước cắt thẳng, sọc moiré; Cảng Tokyo có nền rừng cây | Đã chạy | `worldBuilder.ts:271`, `665` |
| 19 | Bụi cây ở Hồ Trị An là cây cảnh còn nguyên chậu trắng | Đã chạy | `shrub_realistic_1k.glb` |
| 20 | Nón đèn pin bảo vệ là khối nón mờ khổng lồ, che màn hình | Đã chạy | `patrolGuardSystem.ts:73` |

### P2: tính năng chỉ có vỏ (đọc code)

- "Nhiệm vụ hằng ngày" không bao giờ làm mới.
- Tiền kiếm được không tiêu vào đâu. Lịch sử cá không được lưu.
- Spot-Lock không có tác dụng; sonar Down chỉ bỏ lọc góc.
- Nhân vật `male_realistic` thực ra là nữ.
- **262 loài dùng 6 model; 136 loài (52%) rơi về model cá chẽm**, gồm cả cá mập, lươn, cá đuối.
- Năm bản build cũ chiếm 1,8 GB trong `release-win-x64`.
- Repo chưa có file nào được git theo dõi.

### License: phải xử lý trước khi phát hành

`ASSET_LICENSES.csv` đang ghi sai:

| Asset | Đang ghi | Thực tế |
|---|---|---|
| `brunette.glb` | MIT, được thương mại | **CC BY-NC 4.0, cấm thương mại** ([README gốc](https://github.com/met4citizen/TalkingHead)) |
| `avaturn.glb` | MIT, được thương mại | README gốc ghi file mẫu Avaturn là **phi thương mại**; muốn thương mại phải báo Avaturn |
| `moss_rock_2k.glb` | Không có trong sổ | **CC BY-SA 4.0**: bản chỉnh sửa phải giữ cùng license. Nên thay |
| San hô, khúc gỗ, cọ, đá, bụi cây, 2 cây lớn | Không có trong sổ | CC BY 4.0, thiếu ghi công |

## 3. Model 3D đề xuất

Đã kiểm tra license, số tam giác và khả năng tải qua API Sketchfab ngày 2026-12-26, và xem ảnh đại diện. **Chưa tải file về kiểm tra mesh.** Ảnh tổng hợp: ![Model ứng viên](upgrade-plan/model-ung-vien.png)

### Nhân vật và animation

| Dùng cho | Nguồn | License | Ghi chú |
|---|---|---|---|
| Người chơi nam, nữ | [MPFB / MakeHuman](https://static.makehumancommunity.org/mpfb.html) | CC0 (phần asset cốt lõi) | Tự tạo mặt, dáng, đồ. Cần Blender; máy chưa thấy cài ở thư mục mặc định |
| Phương án nhanh | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) | MIT | Người có sẵn, phải chỉnh rig |
| Bảo vệ | [Security Guard](https://sketchfab.com/3d-models/security-guard-rigged-3d-model-1e3307732bbf4453b30f021bfec5bcaf) | CC BY | 13k tam giác. Mô tả nói lấy từ rigmodels.com: **phải xác minh nguồn gốc** |
| Animation câu cá | [Quaternius UAL 2](https://quaternius.com/packs/universalanimationlibrary2.html) | CC0 | 130+ clip, có nhóm fishing. Bản miễn phí chỉ là một phần, cần xem có clip fishing không |
| Animation câu cá dự phòng | [KayKit Character Animations](https://kaylousberg.itch.io/kaykit-character-animations) | CC0 | Có Cast, Idle, Bite, Reeling, Struggling, Tug, Catch. Làm cho nhân vật cách điệu nên phải retarget |

### Cá

| Loài | Model | License | Tam giác | Đánh giá |
|---|---|---|---|---|
| Cá lóc | [Spotted Snakehead](https://sketchfab.com/3d-models/cc0-spotted-snakehead-channa-argus-59c93009e7b04e2484a5774c1c0ddb1d) | CC0 | 53k | **Lấy trước.** Bản scan thật, hợp Hồ Trị An; giảm còn khoảng 8k |
| Cá chẽm | [Barramundi](https://sketchfab.com/3d-models/barramundi-fish-699ae7b41ed14962a4d1afa008a8ba2a) | CC BY | 4k | Tốt, thay file 12,5 MB hiện tại |
| Cá cờ buồm | [Sailfish](https://sketchfab.com/3d-models/sailfish-5c7b14e21fba4eefad77c84edccfc9d2) | CC BY | 5k | Tốt, có 3 animation |
| Cá tầm | [Atlantic Sturgeon](https://sketchfab.com/3d-models/atlantic-sturgeon-ac7a0b99c8c64c65802e8a3d3fa12c11) | CC BY | 22k | Tốt, có animation. Là bản đăng lại của DigitalLife3D: kiểm tra bản gốc |
| Cá chó | [Northern Pike](https://sketchfab.com/3d-models/northern-pike-esox-lucius-925bde79283242cf98b93d281259aa20) | CC BY | 128k | Dùng được sau khi giảm mesh |
| Marlin | [Blue Marlin](https://sketchfab.com/3d-models/blue-marlin-7d5e0636ff5e4d41820b30aefc0669ba) | CC BY | 8k | Ảnh chưa đủ rõ, cần xem file |
| Mahi-mahi | [Mahi mahi](https://sketchfab.com/3d-models/mahi-mahi-f19912cf44df4e0a8aa4890790e27b52) | CC BY | 40k | Ảnh chưa đủ rõ, cần xem file |
| Rô phi | [Tilapia](https://sketchfab.com/3d-models/tillapia-buttikoferi-fish-4868f44cc73642c380fa5b8eb530a8d3) | CC BY | 2k | Có animation, hợp cá nhỏ |

**Loại:** `salmon Fish` là khúc cá trên thớt, `Mahi Mahi` của JuanyIgual kiểu hoạt hình, `Swimming Stingray` ảnh hiển thị lỗi.

**Còn thiếu:** tìm không ra model miễn phí phù hợp cho cá tra dầu, cá hô, tai tượng, hải tượng, cá mú, cá hồng, GT. Hai cách:
1. Dựng khoảng **14 thân cá gốc** (da trơn, lóc, chép, chẽm, mú, ngừ/khế, cờ, tầm, chó, lươn/chạch, thác lác, đuối, mập, bẹt) rồi đổi tỷ lệ và texture theo loài. Em khuyên cách này.
2. Mua gói, ví dụ [CGTrader Pack 6](https://www.cgtrader.com/3d-models/animal/fish/fish-collection-animated-game-ready-pack-6), giá thấy trong kết quả tìm kiếm là 77 USD. Kiểm tra lại giá và điều khoản trước khi mua.

### Đồ câu và cảnh

| Dùng cho | Model | License | Tam giác |
|---|---|---|---|
| Cần câu | [Fishing Rod, Rigged](https://sketchfab.com/3d-models/fishing-rod-rigged-and-animated-78991bf44cf54acb8660bef317d72c7a) | CC BY | 23k |
| Máy đứng | [Spinning Reel](https://sketchfab.com/3d-models/spinning-reel-1761a2fbf3314970a7b12bc09d4d3098) | CC BY | 11k |
| Hộp đồ câu | [Tackle Box](https://sketchfab.com/3d-models/fishing-tackle-box-cdadbdff6b2c48c394d0120ec0e2370b) | CC BY | 4k |
| Xuồng ba lá | [Viet Boat](https://sketchfab.com/3d-models/viet-boat-0c84f61608354ea6bf5606b4490aa057) | CC BY | 4k |
| Thuyền chèo | [Old Boat](https://sketchfab.com/3d-models/old-boat-a9ce4ca0cac14f448c72bb94ad193437) | CC BY | 8k |
| Nhà sàn Cần Thơ | [Stilt house](https://sketchfab.com/3d-models/stilt-house-in-denhung-cantho-vietnam-73b917a1b8564feaad1583dfe263c40b) | CC BY | 7k |
| Tre | [Free Bamboo Set](https://sketchfab.com/3d-models/free-bamboo-set-e9f9fa5397814f81bf85ad06acf5bf30) | CC BY | 38k |
| Cây ngập mặn | [Mangrove Tree](https://sketchfab.com/3d-models/mangrove-tree-5d4542431caa46f0b6f1feb089fc19dd) | CC BY | 4k |
| Hoa sen | [Lotus](https://sketchfab.com/3d-models/stylized-lotus-flower-12768caa111f446b8796e70f9cc53a23) | CC BY | 5k |
| Đá rêu, vách đá, đèn pin, đèn đường | [Poly Haven](https://polyhaven.com/models): `rock_moss_set_01`, `rock_face_01`, `vintage_flashlight`, `street_lamp_02` | CC0 | 63k / 20k / 11k / 20k |
| Trời theo giờ và biome | [Poly Haven HDRI](https://polyhaven.com/hdris): `qwantani_dawn_puresky`, `qwantani_noon_puresky`, `qwantani_sunset_puresky`, `qwantani_night_puresky`, `small_harbor_01` | CC0 | – |

Nhiều cây của Poly Haven quá nặng (`pine_tree_01` khoảng 17 triệu tam giác), không dùng thẳng được.

## 4. Lộ trình

### Phase 0: Nền an toàn
- Tạo commit đầu tiên; chỉ giữ bản build mới nhất **sau khi anh đồng ý xóa**.
- Đưa các test hành vi đã dùng để khảo sát vào repo.
- Sửa sổ license, bỏ hai avatar phi thương mại và `moss_rock`.

**Xong khi:** một lệnh chạy được test, và mọi file asset đều có dòng trong sổ license.

### Phase 1: Sửa lỗi
- Lỗi 1, 2, 5, 6, 7 và 10–16.
- Đổi điều khiển: giữ Shift để chạy, nhấn đúp để lộn.
- Dừng toàn bộ mô phỏng khi mở menu.

**Xong khi:** save còn sau 3 lần mở exe; đổi map 20 lần thì texture không tăng; cả 3 nhân vật nghiêng dưới 10°.

### Phase 2: Làm lại trận dòng cá
- Một nguồn sự thật: vị trí cá, chiều dài dây và lực căng tính cùng một bước 120 Hz (lỗi 3, 4).
- Trận đấu có nhịp: **cá chạy** (nhả dây) → **giằng co** (nghiêng cần ngược hướng cá) → **cá mệt** (thu dây) → **vớt cá**.
- Đây là kiểu "threshold fight": quản lý độ căng, làm cá mệt, tránh đứt dây. [Phân loại minigame câu cá](https://gamedeveloper.com/disciplines/taxonomy-of-fishing-mini-games)
- Cá dò mồi, rỉa thử rồi mới cắn thật; mồi đúng loài và cách rê mồi quyết định.
- Sáu kiểu đánh của cá phải khác nhau rõ. Âm thanh và rung camera báo dây sắp đứt.
- Thêm màn khoe cá: cầm cá, cân, đo, kỷ lục cá nhân.

**Mục tiêu cân bằng ban đầu:** cá nhỏ 10–20 giây, vừa 30–60 giây, khủng 2–4 phút. Dùng đúng cần thắng khoảng 70–85%, sai cần thì khó rõ rệt. Không trận nào bị treo.

### Phase 3: Nhân vật và cá
- Nhân vật mới, đủ clip ném, chờ, thu, giằng, vớt; tay bám cần bằng IK.
- 14 thân cá gốc. Cá xa dùng instancing với shader bơi; chỉ cá gần dùng xương.
- Mọi con cá đều nhìn thấy, đúng kích thước theo cân nặng. Bỏ vòng tròn mặc định, thay bằng gợn nước và bóng cá.

**Xong khi:** không loài nào dùng nhầm dáng cá chẽm; 110 con cá đều có hình; FPS không dưới 60 trên GTX 970M ở 1480×900.

### Phase 4: Nước, ánh sáng, cảnh
- Nước dùng độ sâu thật: nông thì trong, bờ có bọt; phản chiếu nửa độ phân giải; mặt nước kéo tới chân trời.
- Ngày và đêm thật, đèn pin là spotlight thật. Đêm dễ trốn hơn nhưng khó nhìn hơn.
- Làm tay 3 biome:
  - **Hồ Trị An:** xuồng, nhà sàn, tre, sen, lục bình.
  - **Hạ Long:** núi đá vôi dựng riêng, không phóng to hòn đá.
  - **Cảng:** cầu cảng, container, đèn đường, trời đêm.
- Camera tránh vật thể. HUD gọn: chỉ hiện thông số khi cần, chi tiết kỹ thuật chuyển vào menu.

**Xong khi:** 3 biome nhìn ảnh là nhận ra ngay; không còn mép nước hay sọc.

### Phase 5: Chiều sâu và đóng gói
- Cửa hàng cần, máy, mồi để tiền có ý nghĩa; mở khóa map theo cấp.
- Nhiệm vụ làm mới theo ngày; sổ cá lưu kỷ lục từng loài.
- Bảo vệ có tầm nhìn bị cây và đá che; giỏ cá có thể bị tịch thu.
- Nâng dần 9 biome còn lại, rồi mới tạo khác biệt cho 100 map.
- Nén texture KTX2 và mesh Meshopt, tải theo biome. Hiện `dist` là 108 MB và nạp gần hết từ đầu.

## 5. Việc cần anh quyết

1. **Bản nào là chính?** Em khuyên Three.js, đóng băng Unity.
2. **Có định bán hay phát hành công khai không?** Nếu có, hai avatar kia bắt buộc phải bỏ.
3. **Cá: tự dựng 14 thân gốc hay mua gói?** Em khuyên tự dựng, chỉ mua khi thiếu.

## 6. Giới hạn của khảo sát

- Số liệu thắng/thua đến từ mô phỏng 12 trận mỗi mức cân, người chơi giả luôn giữ thu dây và không chỉnh côn. Nó cho thấy lỗi, chưa phản ánh tỷ lệ thắng của người thật.
- Chưa kiểm tra bản Unity bằng cách mở Editor.
- Không đọc được FAQ chính thức của Adobe về Mixamo, nên kế hoạch ưu tiên animation CC0.
