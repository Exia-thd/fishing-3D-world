# Khảo sát bản 6.1.0 (2026-12-26): đọc code và chụp game đang chạy

Phân biệt: [CODE] = đọc trong source; [CHỤP] = nhìn trong ảnh chụp game chạy thật 1480x900, GTX 970M; [ĐO] = số đo.

## Game là gì
Góc nhìn thứ ba, câu trộm cá ở hồ/cảng có bảo vệ đi tuần. Three.js 0.172 WebGLRenderer + Vite + TypeScript, đóng gói Electron 35. Chơi đơn, offline, tiếng Việt. 100 bản đồ / 12 vùng, 262 loài cá, 4 bộ cần, 13 mồi mua thêm. Đơn vị tiền VND.

## Vòng chơi hiện tại [CODE]
1. Ném: giữ chuột để nạp lực, thả ra. Không có đích ngắm, không có thưởng cho ném chính xác vào chỗ cá trú.
2. Chờ: `ecosystem.ts tickInterest` bốc ngẫu nhiên 1 trong 110 con trong bán kính 24 m, xác suất/giây 0.03+0.1*best. Trung vị ~6 s khi hợp mồi, ~15 s khi sai mồi. Cách rê mồi chỉ là hệ số ẩn (`presentationScore01`), người chơi không thấy cá theo mồi, không có phản hồi.
3. Cắn: cửa sổ 0.7–1.6 s, bấm chuột phải.
4. Dòng (`fightSim.ts`): 3 trạng thái Run/Struggle/Tired đổi ngẫu nhiên. Ba việc: thả chuột khi cá chạy, A/D nghiêng ngược hướng, E khi cá lắc đầu. UI nói thẳng phải bấm phím nào ("Cá chạy: thả chuột trái"), nên thành làm theo lệnh. 7 kiểu đánh (PelagicSprinter, BottomRoller, HeadshakeJumper, Tailwalker, ReefDiver, CoverSnagger...) chỉ đổi vài hệ số; không có pha/tuyệt chiêu riêng.
5. Khoe cá: giữ (bán) hoặc thả (XP).
6. Tiền: 13 mồi (160k–650k), nâng cần/máy/dây 3 bậc x 4 bộ. Hết. Một con 5 kg đã ~266k, vốn đầu 1.5 triệu. Mở bản đồ bằng cấp.
7. Nhiệm vụ: 12 mẫu, mỗi ngày 4 cái, đều là đếm số.

## Lén lút [CODE]
2 bảo vệ mỗi map, đi tuần theo điểm cố định. Một thanh cảnh giác 0..1. Tầm nhìn 14 m (cúi 8 m, đêm giảm 28%), quạt 68 độ, bị vật che. Bị bắt = phạt tiền + tịch thu giỏ; thoát = thưởng. Không có: đánh lạc hướng, chỗ nấp, vật tương tác, chó, thuyền tuần tra, camera, mức độ truy nã, hệ quả lâu dài, rủi ro–phần thưởng khi ở lại lâu, khu cấm có cá hiếm.

## Thế giới [CODE]
Không có NPC khác, không cốt truyện, không đối thoại, không chợ cá, không thuyền điều khiển được, không cá trùm (chỉ có morph hiếm: Albino, Melanistic, Xanthic, LegendaryScarred >0.994). Thời tiết chỉ là số (mây, gió, áp suất, `ActiveStormFront`) nhưng KHÔNG có mưa, sấm, sương hiện ra. Ngày dài ~53 phút thực. Thủy triều chỉ là hệ số dòng chảy.

## Hình ảnh [CHỤP]
- Mù sương/haze phủ xám toàn cảnh ban ngày ngay cả vật cách 50–100 m: mất tương phản, mất màu, trời xanh nhợt.
- Ánh sáng phẳng: gần như không có AO/bóng tiếp xúc, tán cây một màu, không có tia nắng hay điểm nhấn.
- Mặt nước ven bờ có mép cắt cứng xanh đậm/nhạt (phản chiếu đồi), sọc bọt trắng to như lưới; rạn san hô ở Hạ Long có mảng màu lạ (cyan/đỏ).
- Đập ở Trị An là khối hộp xám to giữa khung hình.
- Địa hình đồi trơn (Hòa Bình), cỏ thưa, chuyển đất–cỏ gắt.
- Đêm Trị An tối om; đêm cảng Tokyo đẹp nhất trong 12 vùng (cửa sổ sáng soi bóng nước).
- Nhân vật luôn quay lưng giữa khung hình, camera đứng yên; dòng cá không đổi góc máy; không nhìn thấy cá khi dòng.
- HUD dày: nhiệm vụ, sonar, 4 bộ cần, bảng dòng cá che nhân vật, toast to giữa màn.

## Kỹ thuật hình ảnh [CODE]
- KHÔNG có hậu kỳ (không EffectComposer): render thẳng ra canvas, antialias MSAA, ACESFilmic. Không bloom, AO, color grading, god ray, DOF.
- Một DirectionalLight + bóng PCFSoft vẽ cách khung, HemisphereLight, PMREM từ trời thủ tục. Luôn 2 SpotLight (đèn pin bảo vệ), đổi số đèn sẽ biên dịch lại mọi shader.
- Shader trời thủ tục có mây fBm, sao, trăng, cực quang. Sương + hấp thụ dưới nước + caustic được vá vào ShaderChunk `opaque_fragment` của mọi vật liệu.
- Nước: ShaderMaterial, 3 sóng sin + normal map lăn tăn, phản chiếu phẳng render lại cảnh.
- Cá: InstancedMesh với shader bơi. Texture KTX2.

## Âm thanh [CODE]
100% tổng hợp bằng WebAudio (oscillator + noise): không file ghi âm, KHÔNG có nhạc, không tiếng chim/ếch/côn trùng thật.

## Hiệu năng [ĐO, 1480x900, GTX 970M]
Chrome khoá ở nhịp màn hình hoặc không: Trị An 67–72 FPS với 676 draw call, 2.6 triệu tam giác; Hạ Long 60 FPS / 404 / 1.7 triệu; cảng 98 / 206 / 0.88 triệu; suối 100 / 210 / 1.4 triệu. Lần đo không giới hạn trước đây: thấp nhất 77. Vậy ngân sách còn lại cho hậu kỳ ở cảnh nặng chỉ vài ms nếu giữ 60 FPS: phải tối ưu cây/phản chiếu trước rồi mới thêm hiệu ứng.

## Chi phí từng phần [ĐO, profile.mjs, ép GPU chạy xong mỗi khung bằng readPixels nên chậm hơn lúc chơi; số nhiễu cỡ ±1–3 ms]
| | Trị An | Hạ Long |
|---|---|---|
| Cả khung | ~19–31 ms (dao động) | ~14–15 ms |
| Tắt phản chiếu nước | bớt ~12 ms (30.8→18.6) | bớt ~3 ms (14.2→11.1) |
| Nửa độ phân giải | bớt ~4 ms | bớt ~3 ms |
| Bỏ toàn bộ cảnh (giữ nước, cá, người) | còn 6.8 ms | còn 6.8 ms |
Trị An: cây theo từng nhóm instancing 0.3–2.4 ms mỗi nhóm; cá 205k tam giác ~0.5 ms; nước ~0.8 ms (không kể phản chiếu).
Hạ Long: một nhóm lá 12 tam giác, 51k tổng tốn ~5.7 ms, có vẻ do vẽ chồng (overdraw) chứ không phải tam giác [suy luận].
Kết luận [suy luận]: phản chiếu ở Trị An là khoản cắt được lớn nhất; hình học nặng hơn độ phân giải.

## Kiểm chứng sau nghiên cứu [ĐO/CHỤP, 2026-12-26] — ƯU TIÊN HƠN các phỏng đoán trong 03
Ảnh: docs/upgrade-plan/truoc-7.0/thu-anh-sang.jpg (4 biến thể x 2 bản đồ, 08:12).
- Tắt sương (FOG_D=0): rừng xa Trị An và núi Hạ Long lấy lại màu xanh, độ tương phản; đây là thay đổi rõ nhất. Trái với phỏng đoán "chủ yếu do ánh sáng nền" trong 03.
- Giảm ánh sáng nền (environmentIntensity x0.35, hemi x0.3), giữ sương: bóng và người, cầu gỗ, đất có khối hơn; nhưng nền xa vẫn bạc.
- Cả hai (sương x0.45, nền x0.4, hemi x0.3, nắng x1.35, phơi sáng x1.12): bóng đổ rõ, đất cát ấm hơn, nhưng rừng xa vẫn bạc màu. Vậy phải đổi cả MÀU và ĐƯỜNG CONG sương (lùi xa điểm bắt đầu), không chỉ giảm cường độ.
- Giá trị gốc: FOG_D 0.00166 (Trị An), 0.00122 (Hạ Long); environmentIntensity 1.05; hemi 0.85; nắng 2.7; phơi sáng 0.95.
- Chi phí (trung vị 25 cặp, ép GPU chạy xong): bỏ phản chiếu bớt 4.5 ms (19.2→14.7) Trị An, 10.8 ms (27.4→16.6) Hạ Long. Lần đo trước cho 12 và 3 ms. Vậy phản chiếu tốn khoảng 3–12 ms tuỳ lúc (nhiễu lớn, có thể do laptop hạ xung), vẫn là khoản cắt lớn nhất.
- Nửa độ phân giải: bớt 3.8 ms Trị An, 6.7 ms Hạ Long. Vậy cả điểm ảnh lẫn hình học đều tốn.
- Đá lớn: Trị An có 6 mesh cỡ 54k tam giác, tổng 325k. Ẩn đi KHÔNG nhanh hơn đo được (18.1→19.5, trong khoảng nhiễu). Vẫn nên thay mesh nhẹ, nhưng đừng hứa tăng FPS nhờ nó.
