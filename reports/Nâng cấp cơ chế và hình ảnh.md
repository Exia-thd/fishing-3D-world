# Làm Hồ Trị An đáng chơi trước

**Game nhạt vì người chơi không thấy và không tác động được vào phần hay nhất.** Cá thật sự bơi tới mồi, bảo vệ thật sự đi tuần, nhưng cá thì khuất, cách rê mồi là một con số ẩn, còn trận dòng cá là làm theo dòng chữ trên màn hình. Về hình, sương bạc phủ mất màu và khối của cảnh. Em đề nghị làm bản 7.0 trên **một bản đồ duy nhất, Hồ Trị An**: sửa sương và ánh sáng, giảm chi phí phản chiếu nước, cho thấy cá theo mồi, làm góc máy dòng cá, thay chữ ra lệnh bằng dấu hiệu, dùng tiếng ghi âm thật. Bản này phải qua chơi thử rồi mới làm tiếp chiêu riêng của cá, lén lút, thời tiết, nhân vật và cá trùm. Nhân ra 100 bản đồ là bước cuối. Việc cần anh quyết nằm ở mục 7.

Bốn từ dùng nhiều trong bản này:

- **Khung hình (ms)**: thời gian vẽ một hình. Muốn 60 FPS thì mỗi hình không quá 16,7 ms.
- **HUD**: chữ và bảng đè lên màn hình.
- **Hậu kỳ**: hiệu ứng áp lên ảnh sau khi vẽ xong cảnh.
- **Giá trị khởi điểm**: con số để bắt đầu thử rồi chỉnh. Không phải số có nguồn.

## 1. Cá và bảo vệ đã có, người chơi chưa đọc được

Phần lõi không hỏng. Trong `ecosystem.ts`, mỗi con cá có vị trí riêng, bơi tới mồi, rỉa rồi táp. `fightSim.ts` đã có lực căng, dây chùng, vướng chướng ngại và cá nhảy. Bảo vệ đã có tầm nhìn, đèn pin và ba trạng thái. Việc cần làm là **đưa những thứ đó ra trước mắt và cho người chơi lựa chọn**.

Các game câu cá được khen đi theo hướng này. Sega Bass Fishing cho thấy bóng cá để chọn chỗ ném ([sách hướng dẫn Sega](https://archive.org/download/SEGADreamcastManuals_201812/Sega%20Bass%20Fishing%20%28USA%29_text.pdf)). Zelda: Twilight Princess bắt rê mồi theo nhịp, rê liên tục thì cá sợ ([Zelda Central](https://zeldacentral.com/games/twilight-princess/fishing-guide/)). Ngược lại, The Angler bị chê vì vị trí cần câu không ảnh hưởng gì tới trận đấu ([TheXboxHub](https://www.thexboxhub.com/?p=144692)).

![Hiện trạng bản 6.1.0: tám cảnh chụp khi game đang chạy](../docs/upgrade-plan/truoc-7.0/hien-trang-6.1.0.jpg)

*Bản 6.1.0. Nhân vật luôn quay lưng giữa khung, bảng dòng cá che người, cảnh ngày bạc màu, đêm Trị An gần như đen.*

## 2. Mười điểm yếu và cách sửa

| Điểm yếu | Bằng chứng trong game | Cách sửa | Bản |
|---|---|---|---|
| Cảnh ngày bạc màu | Tắt sương là thay đổi rõ nhất trong ảnh thử | Đổi màu sương và điểm bắt đầu, giảm ánh sáng nền | 7.0 |
| Phản chiếu nước tốn nhất | Tắt đi bớt khoảng 3–12 ms tuỳ lần đo | Chỉ phản chiếu vật cần thấy | 7.0 |
| Không thấy cá theo mồi | Game bốc ngẫu nhiên một con cá trong bán kính 24 m | Cá quay đầu, bám theo, ngắm, táp hoặc bỏ | 7.0 |
| Giật mồi liên tục luôn tốt nhất | `presentationScore01` cộng 0,25 mỗi lần giật, không bị trừ | Mỗi loài thích một nhịp, giật quá tay thì cá sợ | 7.0 |
| Dòng cá là làm theo lệnh | HUD ghi "Cá chạy: thả chuột trái" | Dấu hiệu ở dây, cần, nước và tiếng | 7.0 |
| Cá đánh giống nhau | Ba trạng thái đổi ngẫu nhiên, 6 kiểu đánh chỉ khác hệ số | Mỗi kiểu có mục tiêu, dấu hiệu và chiêu riêng | 7.1 |
| Ném chính xác không được thưởng | Phím Q chỉ đặt một vòng đánh dấu | Vòng rơi mồi và chỗ cá trú | 7.1 |
| Lén lút tách khỏi câu cá | Tiếng động chỉ tính từ bước chân | Ném, cá quẫy, máy rít đều gây tiếng | 7.2 |
| Ở lại lâu không có gì để mất | Mở cửa hàng bằng phím B là bán được giỏ ở bất cứ đâu | Cá chỉ thành tiền khi rút lui an toàn | 7.2 |
| Thế giới vắng, tiền sớm hết nghĩa | 12 mẫu nhiệm vụ đều đếm số; không có người, không có cá trùm | Nhờ vả, tin đồn, cá trùm, đồ mở khả năng mới | 7.4 |

Nguồn của bảng: [khảo sát bản 6.1.0](<../research_notes/Nâng cấp cơ chế và hình ảnh/00_khao_sat_game_hien_tai.md>), cộng phần em đọc lại mã nguồn khi viết kế hoạch này. Hai chỗ em đính chính so với ghi chú: game có **6** kiểu đánh chứ không phải 7, và bảo vệ đã có 3 trạng thái chứ không chỉ một thanh cảnh giác.

## 3. Sáu bản, mỗi bản có điều kiện để đi tiếp

Tên file dưới đây nằm trong `desktop-playable/src/`, trừ khi ghi khác. Mọi con số là **giá trị khởi điểm, phải chỉnh khi chơi thử**.

| Bản | Nội dung | Cỡ việc |
|---|---|---|
| 7.0 | Bản mẫu Hồ Trị An | Lớn |
| 7.1 | Chiêu riêng từng kiểu cá, ném có đích | Vừa |
| 7.2 | Lén lút sâu hơn, chuyến câu đêm "ở lại hay rút" | Lớn |
| 7.3 | Thời tiết, nước, hậu kỳ | Vừa đến lớn |
| 7.4 | Người nhờ vả, tin đồn, cá trùm, kinh tế | Lớn |
| 7.5 | Nhân ra các bản đồ khác | Vừa |

### 7.0: Chứng minh cả game vui hơn trên một bản đồ

> **Trạng thái 2026-12-26:** đã làm xong ở bản 7.0.0, điều 1–4 bên dưới đạt khi đo tự động. Điều 5 và 6 chờ người chơi thử. Còn thiếu so với kế hoạch: tiếng máy câu, dây và bước chân vẫn là tiếng tổng hợp, vì chưa có bản ghi nào tải tự động được đúng luật của trang.

**Mục tiêu:** ném, dụ, đấu và bắt một con cá ở Trị An phải thấy rõ, nghe rõ và có quyết định. Làm với 3 loài sẵn có, thuộc 3 kiểu đánh khác nhau.

**Sương và ánh sáng** (`world/atmosphere.ts`, `world/water.ts`)

![Thử bốn cách chỉnh sáng ở Trị An và Hạ Long](../docs/upgrade-plan/truoc-7.0/thu-anh-sang.jpg)

*Mỗi bản đồ có bốn ô: hiện tại, tắt sương, giảm ánh sáng nền, và giảm cả hai kèm tăng nắng.*

Em đo thêm một mảng rừng xa ở Trị An ngay trên ảnh này. Độ đậm màu tăng từ **0,13 lên 0,48** khi tắt sương. Nếu chỉ giảm sương và nền theo cường độ thì mới được 0,16. Vì vậy phải đổi màu và đường cong của sương, không chỉ vặn nhỏ. Em suy ra màu sương hiện quá sáng so với tán cây, nên lớp mỏng cũng đủ làm bạc.

| Việc | Hiện tại | Giá trị khởi điểm |
|---|---|---|
| Sương bắt đầu từ | 0 m | 60 m |
| Mật độ sương Trị An | 0,00166 | 0,0008 |
| Màu sương | Bằng màu chân trời | Tối hơn khoảng 40%, ngả xanh; ấm hơn về phía mặt trời |
| Ánh sáng môi trường | 1,05 | 0,5 |
| Đèn trời phụ (hemisphere) | 0,85 | 0,3 ban ngày |
| Nắng, phơi sáng | 2,7 và 0,95 | 3,4 và 1,05 |

Công thức sương tách phần che và phần thêm màu có sẵn để tham khảo ([Inigo Quilez](https://iquilezles.org/articles/fog/)). `water.ts` tự tính sương riêng, nên phải sửa cùng lúc; nếu không, chân trời sẽ có vết nối. Đêm Trị An cần ánh trăng sáng hơn và vài điểm sáng ấm bằng vật liệu tự phát sáng. Không thêm đèn thật, vì đổi số đèn làm game khựng vài giây.

**Phản chiếu nước** (`world/water.ts`, `world/worldBuilder.ts`, `world/plants.ts`, `main.ts`). Game đã có lớp `NO_REFLECT_LAYER` để loại vật khỏi ảnh phản chiếu:

- Đưa bụi, đạo cụ nhỏ và đá chìm vào lớp này; dùng địa hình thô khoảng 64×64 ô cho ảnh phản chiếu.
- Nếu vẫn chưa đủ, vẽ phản chiếu xen kẽ với bóng đổ. Bóng hiện đã vẽ cách khung, nên hai phần nặng sẽ không rơi vào cùng một hình.

**Cá theo mồi** (`ecosystem/ecosystem.ts`, `physics/fishingPhysics.ts`, `fish/fishMesh.ts`)

| Trạng thái | Người chơi thấy | Nên làm |
|---|---|---|
| Chú ý | Cá ngừng bơi dạo, quay đầu | Giữ nhịp đang rê |
| Bám theo | Bóng sẫm cách mồi 1–2 m, vệt nước nếu gần mặt | Rê đúng nhịp loài đó thích |
| Ngắm | Còn dưới 0,5 m, xoè vây | Thường là dừng, hoặc giật một cái |
| Táp | Tăng tốc, há miệng | Giật cần |
| Bỏ | Quẫy đuôi quay đi, còn quanh đó khoảng 10 giây | Đổi nhịp, ném lại |

- Mỗi con có mức hứng thú 0–1, tính từ 3–4 giây rê mồi gần nhất. Có bốn nhịp: đều tay, kéo rồi dừng, nhảy đáy, khua mặt nước. Giật quá 2 lần mỗi giây thì hứng thú giảm.
- Người chơi thả lỏng vẫn có cá cắn, nhưng chậm và nhỏ hơn.
- Nước Trị An đục, nên phải có vệt nước và vòng gợn báo cá đang theo. Không được chỉ dựa vào việc nhìn thấu nước.
- Chỉnh lại camera dưới nước (phím U) để thấy cả mồi lẫn cá theo. Kiểu camera này từng được khen là phi thực tế nhưng vui ([PC Gamer](https://pcgamer.com/realism-be-damned-ultimate-fishing-simulators-underwater-camera-is-great)). Cái giá là lúc nhìn xuống nước thì không canh được bảo vệ.

**Góc máy hai chủ thể** (`character/anglerController.ts`). Khi dòng cá, khung hình phải chứa cả người câu và cá, hoặc chỗ dây chạm nước:

- Lùi máy từ 3,5 m ra 4,5 m, lệch vai 1,1 m, mở góc nhìn thêm 4° khi cá chạy.
- Chuột của người chơi luôn thắng: chạm chuột thì máy ngừng tự xoay 1,5 giây.
- Khoe cá phải lia máy liền mạch. The Angler bị chê vì cắt cảnh gắt đúng lúc cá tới thuyền ([Shacknews](https://shacknews.com/article/132077/cotw-the-angler-review)).

**Dấu hiệu thay chữ** (`ui/hud.ts`, `physics/fightSim.ts`, `main.ts`)

- Trước mỗi hành động lớn, cá báo trước 0,5–0,9 giây bằng ít nhất hai kênh: dây đổi góc, cần cong, nước gợn, hoặc tiếng.
- Chữ hướng dẫn chỉ hiện trong 3 lần đầu, rồi hiện lại nếu đứt dây 2 lần liên tiếp. Có tuỳ chọn luôn hiện.
- Thu bảng dòng cá thành một cung lực căng mảnh, tự ẩn dưới 50%. Nhiệm vụ, sonar và 4 bộ cần chỉ hiện khi liên quan.
- Đứng hình 60–90 ms khi giật trúng. Chậm hình 0,5 giây khi cá lớn nhảy. Cả hai tắt được.

**Âm thanh** (`audio/soundSynth.ts`, thêm bộ phát file). Thay tiếng tổng hợp bằng khoảng 12–15 file ghi âm: ném, mồi chạm nước, máy câu ba tốc độ, dây cọt kẹt, đứt dây, cá rơi xuống nước, ếch, dế, gió, bước chân. Ếch và dế im dần trong 1 giây khi bảo vệ tới gần 20 m, vừa là không khí vừa là cảnh báo.

**Xong khi:**

1. Ở Trị An và Hạ Long, 95% số hình vẽ xong trong 16,7 ms ở 1480×900 trên GTX 970M, đo lúc chơi bình thường.
2. Mảng rừng xa Trị An trong ảnh chụp cùng góc đạt độ đậm màu từ 0,30 trở lên (hiện 0,13).
3. Bot rê đúng nhịp có cá cắn nhanh hơn bot giật liên tục ít nhất 40%. Bot thả lỏng vẫn có cá cắn, trung vị dưới 45 giây.
4. Người câu và cá cùng nằm trong khung ít nhất 90% thời gian dòng cá, đo trong bài kiểm tra tự động.
5. Che hết chữ, ít nhất 4 trong 5 người chơi thử đoán đúng cá sắp làm gì và nói được vì sao cá bỏ đi.
6. Anh chơi 15 phút và thấy muốn ném tiếp.

**Nếu điều 5 hoặc 6 không đạt, chỉnh lại 7.0 chứ không làm 7.1.** Các bài tự động chạy ẩn, dùng chuột giả như hiện nay, không giam chuột của anh.

### 7.1: Mỗi kiểu cá đánh một cách

**Mục tiêu:** nhắm mắt nghe và nhìn cần cũng phân biệt được các kiểu cá. Quy tắc là **dấu hiệu → lựa chọn → hậu quả**, mỗi chiêu có ít nhất hai cách đáp đúng với cái giá khác nhau.

| Kiểu cá (`fightSim.ts`) | Dấu hiệu | Chiêu riêng | Hai cách đáp |
|---|---|---|---|
| Chạy đường dài (PelagicSprinter) | Dây rít, vệt nước thẳng | Chạy 2–3 lần rồi quay ngược về phía mình | Cho chạy, tốn dây; hoặc siết côn, dễ đứt |
| Lì đáy (BottomRoller) | Dây đứng im, bùn bốc lên | Nằm đáy hồi sức | Ghì từng nhịp; hoặc đi đổi góc, dễ lộ |
| Nhảy lắc đầu (HeadshakeJumper) | Dây ngẩng nhanh, nước phồng | Nhảy để văng lưỡi | Hạ cần; hoặc ghì ngang sớm để chặn cú nhảy |
| Nhảy chuỗi (Tailwalker) | Lấy đà dài hơn | Nhảy 2–4 lần đổi hướng | Hạ cần theo nhịp; hoặc tranh thủ thu dây giữa hai cú |
| Chui hốc đá (ReefDiver) | Lao về hòn đá nhìn thấy được | Kẹt trong hốc | Bẻ hướng sớm; hoặc thả chùng chờ cá ra |
| Quấn gốc cây (CoverSnagger) | Chạy ngoằn ngoèo tới cọc | Quấn dây quanh cọc | Lái vòng ra; hoặc kéo ép, mòn dây |

- Cá lớn có ba đoạn: chạy lần đầu, tung chiêu, giả vờ đầu hàng gần bờ rồi bùng lên. Cá nhỏ xong trong 5–10 giây.
- **Ném có đích** (`fishingPhysics.ts`, `anglerController.ts`, `worldBuilder.ts`): hiện vòng dự đoán chỗ mồi rơi, chịu ảnh hưởng của gió. Trị An có 3–5 chỗ cá trú: mép sen, cọc bến, đá, bóng râm. Mồi rơi cách cá 2–4 m thì tốt; rơi trong 1 m thì cá hoảng.

**Xong khi:** người chơi thử gọi đúng kiểu cá trong ít nhất 4 trên 6 trận không có chữ; bot chỉ dùng một chiến thuật cho mọi kiểu thắng ít hơn bot đáp đúng ít nhất 20 điểm phần trăm; không trận nào bị treo (`tests/e2e/bot.mjs`).

### 7.2: Ở lại thêm hay rút

**Mục tiêu:** có lúc người chơi định về mà vẫn nán lại. Dredge đặt rủi ro vào thời gian chứ không vào trò câu: đi càng lâu càng dễ kẹt lại ban đêm ([Game Developer](https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-)).

**Lén lút** (`stealth/patrolGuardSystem.ts`, `fishingPhysics.ts`, `world/worldBuilder.ts`)

- Một hàm chung "phát tiếng tại điểm X". Tầm nghe khởi điểm: mồi chạm nước 6 m, cá quẫy 12 m, máy rít 15 m, cá lớn nhảy 18 m. Vòng gợn cho thấy tiếng vang tới đâu, theo cách của Mark of the Ninja ([Game Developer](https://www.gamedeveloper.com/design/reinventing-stealth-in-2d-with-i-mark-of-the-ninja-i-)).
- Bốn trạng thái: bình thường, nghi ngờ, **tìm kiếm** (mới), truy đuổi. Có 0,4–0,8 giây trễ trước khi lên mức, và tìm 15–25 giây quanh chỗ nghi. Mỗi mức có dáng đi và câu nói riêng.
- Ném đá để đánh lạc hướng. Nấp trong lau, dưới gầm cầu, sau thuyền úp.
- Bị bắt là cảnh lựa chọn: nộp phạt, năn nỉ, hối lộ, hoặc bỏ giỏ chạy. Kingdom Come có kiểu bị khám túi như vậy ([KCD wiki](https://kingdomcomedeliverance.wiki.gg/wiki/Gamekeeper)).
- Mỗi vùng có "độ nóng" 0–3, tự nguội khi đi nơi khác. Mức cao thì có thuyền tuần tra.

**Chuyến câu đêm** (`progress/progression.ts`, `ecosystem/weather.ts`, `ui/menus.ts`, `save/saveStore.ts`)

| Phút thực | Giờ game, nếu bắt đầu 20:00 | Nguy hiểm | Giá cá bắt trong khoảng này |
|---|---|---|---|
| 0–5 | 20:00–22:15 | 1 bảo vệ | ×1 |
| 5–10 | 22:15–00:30 | Đổi ca, 2 bảo vệ | ×1,3 |
| 10–15 | 00:30–02:45 | Thêm thuyền tuần tra | ×1,7 |
| Sau 15 | Sau 02:45 | Truy quét | ×2,5, có cơ hội gặp cá trùm |

- Giá nhân theo **lúc bắt được cá**, không theo lúc về, để đứng chờ suông không có lợi.
- Trong chuyến, cửa hàng không cho bán. Cá thành tiền khi tới một trong hai lối ra.
- Bị bắt thì mất giỏ nhưng giữ một con tự chọn, cùng kinh nghiệm và đồ nghề. Dave the Diver cũng để người chơi giữ một món ([Gamepressure](https://gamepressure.com/dave-the-diver/what-are-the-consequences-of-death/zb10d51)).
- Câu ban ngày thong thả vẫn còn, không có đồng hồ. Thưởng thoát bảo vệ (150.000đ mỗi lần) chỉ tính một lần mỗi chuyến, để không cày được.
- Nhạc mặc định là im lặng, chỉ vào khi bị nghi ngờ hoặc gặp cá lớn.

**Xong khi:** ít nhất 3 trong 5 người chơi thử kể được một lần định về mà nán lại; ai bị bắt cũng nói được vì sao; `tests/e2e/guards.mjs` được viết lại cho luật mới và đạt; tắt game rồi mở lại giữa chuyến không né được việc bị bắt.

### 7.3: Thời tiết đổi luật chơi, nước và ảnh đẹp hơn

**Mục tiêu:** mưa, sương, bão vừa nhìn thấy vừa đổi cách chơi.

- **Một biến bão chung** (`ecosystem/weather.ts`) điều khiển mây, sương, gió, sóng, mưa và tiếng. Mưa thì cá ăn mạnh, bảo vệ nghe kém. Sương sớm thì cá lớn vào sát bờ, hai bên đều khó thấy nhau.
- **Mưa:** 2.000–4.000 vệt quanh camera, vòng gợn trên nước, đất và gỗ ướt dần trong 30 giây. Chớp chỉ đổi độ sáng trời, không thêm đèn; có tuỳ chọn giảm nhấp nháy.
- **Mép nước** (`world/water.ts`): nới dải mờ từ 3,5 cm lên 15–30 cm độ sâu, làm bọt chạy vào bờ thay cho sọc trắng dạng lưới. Tìm nguyên nhân mảng màu lạ ở rạn san hô Hạ Long.
- **Gợn nước** quanh mồi và cá, vùng 24×24 m.
- **Cảnh:** nắng xuyên lá, gió thành đợt; phá khối đập Trị An bằng cửa xả, vệt ố và lan can (`world/landmarks.ts`).
- **Hậu kỳ**, thêm từng món và đo sau mỗi món: chỉnh màu, khử răng cưa (SMAA), quầng sáng (bloom), rồi bóng khe (AO, làm tối gầm và góc). Dùng [postprocessing 6.39.6](https://cdn.jsdelivr.net/npm/postprocessing@6.39.6/package.json) và [n8ao 2.1.2](https://raw.githubusercontent.com/N8python/n8ao/master/README.md), đều chạy với Three.js 0.172 đang có.

**Xong khi:** Trị An lúc mưa vẫn giữ 95% số hình dưới 16,7 ms; mỗi hiệu ứng có nút tắt; ảnh chụp trước và sau ở 6 góc cố định được anh duyệt; không còn mép cắt cứng ven bờ ở ba bản đồ mẫu.

### 7.4: Có người, có chuyện, có cá để săn

**Mục tiêu:** tiền và cá có lý do. Theo Escapist, việc vặt của Dredge ổn nhờ móc câu chuyện và áp lực trước khi trời tối ([Escapist](https://www.escapistmagazine.com/dredge-proves-fetch-quests-can-be-done-right/)).

- **4–5 nhân vật hư cấu** bằng chân dung và chữ: chủ quán, đầu nậu, bảo vệ già, người nghiên cứu cá, tay câu đối thủ. File mới `progress/requests.ts`, hiển thị ở `ui/menus.ts`.
- **Nhờ vả** thay phần lớn 12 mẫu đếm số: một người, một lý do, một điều kiện, một phản ứng sau đó. Giữ một việc đếm số mỗi ngày.
- **Tin đồn** gợi giờ, chỗ và thời tiết của cá hiếm, lấy từ dữ liệu cá đang có.
- **Một cá trùm thử nghiệm:** cá lóc bông khổng lồ ở Trị An. Nghe đồn, thấy vệt nước lớn, tìm mồi, chọn đêm, rồi trận 3 đoạn. Nếu bắt hụt, lần sau thấy mồi cũ còn trên miệng cá. Vui thì làm tới 6 con.
- **Ba nơi bán:** quán quen giá thường; đầu nậu giá cao nhưng tăng độ nóng; người sưu tầm trả bằng đồ hoặc manh mối.
- **Đồ mua mở khả năng mới** (`progress/catalog.ts`): đèn lọc đỏ, giày êm, máy câu êm, ghe ba lá.
- **262 loài gom thành khoảng 12 bộ sưu tập** theo vùng, xong bộ nào thì quán đổi theo.

**Xong khi:** mỗi nhờ vả có câu phản hồi sau khi làm xong; ít nhất 4 trong 5 người tìm được cá trùm chỉ nhờ tin đồn; sau 2 giờ chơi vẫn còn món muốn mua.

### 7.5: Nhân ra bằng luật, không làm tay 100 bản đồ

**Mục tiêu:** cả game lên mức mới mà không vỡ khối lượng.

- **Làm tay ba bản đồ:** Trị An, Hạ Long, cảng Tokyo Bay. Mỗi nơi có chỗ nấp, hai lối rút, chỗ cá trú, một khu cấm có cá hiếm và một giờ đẹp nhất.
- **Các bản đồ còn lại sinh theo luật** từ thứ đang có: lau, cầu, thuyền, đá (`world/mapTraits.ts`, `world/worldBuilder.ts`). Mỗi vùng có bảng màu và sương riêng; giữ nguyên nơi cố ý mù như sa mạc sương.

**Xong khi:** `tests/e2e/maps.mjs` đạt cả 100 bản đồ; bản đồ nào cũng có ít nhất 2 lối rút, 3 chỗ cá trú, 2 chỗ nấp tới được; cả 12 vùng đạt mức khung hình của 7.0.

## 4. Tài nguyên: phần lớn đã có nguồn sạch, thiếu chó và âm thanh Việt

CC0 là dùng tự do. CC BY là phải ghi tên tác giả trong màn Credits. Em chưa nghe file nào và chưa mở model nào, nên vẫn phải duyệt bằng tai và mắt trước khi đưa vào.

| Dùng cho | Nguồn | Giấy phép | Bản |
|---|---|---|---|
| Máy câu | [Nhanh](https://bigsoundbank.com/fishing-reel-fast-s1435.html), [vừa](https://bigsoundbank.com/fishing-reel-medium-s1436.html), [chậm](https://bigsoundbank.com/fishing-reel-slow-s1437.html) | CC0 | 7.0 |
| Dây căng, đứt dây | [Rope 2](https://bigsoundbank.com/rope-2-s3418.html), [Whip crack 1](https://bigsoundbank.com/whip-crack-1-s2949.html) | CC0 | 7.0 |
| Mồi và cá chạm nước | [Nhỏ](https://bigsoundbank.com/splash-small-1-s1529.html), [lớn](https://bigsoundbank.com/splash-big-2-s1520.html) | CC0 | 7.0 |
| Ếch, dế, gió | [Ếch](https://bigsoundbank.com/frogs-2-s0998.html), [dế](https://bigsoundbank.com/field-cricket-s1020.html), [gió cỏ](https://bigsoundbank.com/wind-in-tall-grass-s0908.html) | CC0 | 7.0 |
| Bộ đàm, còi | [Bộ đàm](https://bigsoundbank.com/walkie-talkie-start-s0589.html), [còi](https://bigsoundbank.com/plastic-whistle-s1017.html) | CC0 | 7.2 |
| Mưa, sấm | [Mưa](https://bigsoundbank.com/summer-rain-on-terrace-s1019.html), [sấm xa](https://bigsoundbank.com/thunder-10-s3183.html) | CC0 | 7.3 |
| Nhạc thưa: Ripples, Mystic Force | [Incompetech](https://incompetech.com/music/royalty-free/faq.html) | CC BY 4.0 | 7.2 |
| Thuyền tuần tra | [«Progress» motorboat](https://sketchfab.com/3d-models/progress-motorboat-4d0e69bb45a34f669709c416eec37b15), 12 nghìn tam giác | CC BY | 7.2 |
| Hoạt ảnh người | [Universal Animation Library 2](https://quaternius.itch.io/universal-animation-library-2), bản miễn phí 42 động tác; nhóm câu cá nằm ở bản trả phí | CC0 | 7.2 |
| Cá trùm Trị An | [Giant Snakehead](https://sketchfab.com/3d-models/giant-snakehead-channa-micropeltes-b617a678e9184e159284c9a0d8794fdb), 209 nghìn tam giác, phải giảm mạnh | CC BY | 7.4 |
| Sạp chợ, đèn lồng | [Sạp](https://sketchfab.com/3d-models/vietnamese-meat-market-stall-0cd04f3c727347d9899b52b9b88be871), [đèn](https://sketchfab.com/3d-models/vietnamese-lantern-e08d22e1d8364603a1cd10337d5f9da8) | CC BY | 7.4 |

**Tránh dùng:**

- [Doberman Walk Cycle](https://sketchfab.com/3d-models/doberman-walk-cycle-aeb5a68a63eb4033847f0c9ecd6704cb): khung xương và texture là của bên khác, quyền không rõ.
- [Bird Flying Animation](https://sketchfab.com/3d-models/bird-flying-animation-c221ef6d36024feab16f4f43f4974bbb): mô tả ghi lưới của tác giả không rõ.
- [Mediterranean Fishing Boat](https://sketchfab.com/3d-models/mediterranean-fishing-boat-2b76697cd5054a33b071cc8c4a0e05c8): ghi là tạo bằng AI.
- [Patrol Boat PBR MK2](https://sketchfab.com/3d-models/patrol-boat-pbr-mk2-dbd87172b2934063aa93ffd0c6f85750): tàu quân sự Mỹ thời chiến tranh Việt Nam, không hợp bối cảnh.
- [Clip nhạc Vĩnh Long trên Commons](https://commons.wikimedia.org/wiki/File:Traditional_Vinh_Long_music-Vinh_Long-Vietnam-110927-13-45-20.webm): không nói về quyền của người biểu diễn.

Gói [Sonniss GDC](https://sonniss.com/gdc-bundle-license/) dùng được trong game đã đóng gói, nhưng không đưa file gốc lên kho mã công khai.

## 5. Khung hình: cắt trước, thêm sau

Trị An chạy 67–72 FPS, tức khoảng 14–15 ms mỗi hình. Hạ Long ở 60 FPS, có thể do màn hình khoá nhịp nhưng em coi như sát trần. **Phần còn trống chỉ khoảng 2 ms**, nên không có chỗ cho hiệu ứng mới nếu chưa cắt phản chiếu. Mục tiêu 7.0 là bớt ít nhất 2 ms ở Trị An.

| Khoản | Chi phí | Độ tin |
|---|---|---|
| Phản chiếu Trị An | 4,5 ms (lần trước 12) | Đã đo, nhiễu lớn |
| Phản chiếu Hạ Long | 10,8 ms (lần trước 3) | Đã đo, nhiễu lớn |
| Sương và ánh sáng mới | Gần 0 | Ước tính |
| Mép nước, gợn nước | +0,2 đến 0,7 ms | Ước tính |
| Chỉnh màu và SMAA | +0,4 đến 1,0 ms | Ước tính |
| Bloom | +0,4 đến 0,9 ms | Ước tính |
| Mưa | +0,5 đến 1,5 ms | Ước tính |
| AO nửa độ phân giải | +1 đến 3 ms | Ước tính, tin cậy thấp |

Cộng hết mức cao nhất là khoảng 7 ms, nên **không bật được tất cả ở cảnh nặng**. Thứ tự ưu tiên là sương, mép nước, chỉnh màu, bloom, mưa, cuối cùng mới AO. AO tự tắt khi mưa nếu vượt ngân sách.

Hòn đá `boulder_01` có 54 nghìn tam giác thay vì khoảng 5 nghìn. Vẫn nên thay cho gọn, nhưng ẩn đá đi không thấy nhanh hơn, nên em không hứa tăng FPS nhờ việc này.

Phép đo phải xen kẽ có và không có từng món, ít nhất 25 cặp, rồi lấy trung vị (`tests/e2e/profile.mjs`). Lý do là máy laptop tự hạ xung làm số nhảy.

## 6. Rủi ro và những thứ cố ý không làm

| Rủi ro | Cách giữ |
|---|---|
| Thấy cá theo mà cá cứ bỏ thì bực hơn không thấy | Luôn có mức cắn tối thiểu; cá bỏ đi phải có lý do nhìn thấy được |
| Mất giỏ làm người chơi chỉ dám câu chỗ an toàn | Giữ một con, không tịch thu đồ nghề, còn chế độ ban ngày |
| Bỏ chữ làm người mới lạc | Chữ mờ dần theo số lần gặp, có tuỳ chọn luôn hiện |
| Chỉnh sương làm hỏng vùng khác | 7.0 chỉ duyệt Trị An và Hạ Long; các vùng còn lại duyệt ở 7.5 |

Không làm trong đợt này:

- **Không chuyển WebGPU, không nâng Three.js.** Phải viết lại nước, trời, sương và cá ([tài liệu Three.js](https://threejs.org/manual/pages/webgpurenderer.html)), mà không có lợi trực tiếp trên GTX 970M.
- **Không làm sóng biển mô phỏng nặng, sương thể tích hay phản chiếu kiểu quét màn hình.** Quá đắt so với lợi ích ở mặt hồ yên.
- **Không quản lý quán, không giá thị trường động, không cốt truyện nhánh.** Đó là game thứ hai.
- **Không viết hành vi riêng cho 262 loài.** Làm kỹ 6 kiểu đánh nhân 4 nhịp mồi.
- **Không dùng người thật hay vụ việc thật làm nội dung.** Nhân vật và tình huống đều hư cấu.

## 7. Bảy việc cần anh quyết

| # | Câu hỏi | Em khuyên |
|---|---|---|
| 1 | Chỉ làm 7.0 ở Trị An rồi dừng để anh chơi thử? | **Có.** Sai ở một bản đồ rẻ hơn sai ở 100 |
| 2 | Bị bắt thì mất giỏ, và không bán được giữa chuyến? | **Có**, giữ một con và giữ chế độ ban ngày. Không có luật này thì 7.2 mất phần căng |
| 3 | Ẩn chữ chỉ phím sau vài lần đầu? | **Có**, kèm tuỳ chọn luôn hiện |
| 4 | Giữ 60 FPS trên GTX 970M làm mức bắt buộc? | **Có.** Hiệu ứng nặng thành tuỳ chọn cho máy mạnh |
| 5 | Âm thanh Việt lấy ở đâu? | Dùng CC0 trước; anh ghi thêm bằng điện thoại ở ao, ruộng, chợ. Chỉ thuê nhạc công khi quyết định phát hành |
| 6 | Có làm chó bảo vệ không? | **Để sau.** Chưa có model chó thật vừa đủ động tác vừa sạch giấy phép. Dùng thuyền và tiếng sủa xa trước |
| 7 | Có định bán hoặc phát hành công khai không? | Cần biết trước 7.4. Nếu có, phải rà lại mọi model CC BY, và dòng `AI3D_001` (tài nguyên AI) trong `ASSET_LICENSES.csv` |

**Để bắt đầu 7.0, em chỉ cần anh trả lời câu 1, 3 và 4.**

## 8. Chỗ bằng chứng còn yếu

- **Chưa có người chơi thử nào.** Thứ tự ưu tiên là phán đoán thiết kế, dựa trên mã nguồn, ảnh chụp và nhận xét về game khác. Không có nghiên cứu nào so trực tiếp thấy cá với không thấy cá.
- **Số đo phản chiếu dao động lớn**, 3–12 ms. Nó đủ để nói đây là khoản lớn nhất, chưa đủ để hứa tăng bao nhiêu FPS.
- **Chi phí hiệu ứng trên GTX 970M đều là ước tính.** Không tìm được số đo nào trên đúng card này.
- **Độ đậm màu 0,13 và 0,48** do em đo trên một mảng nhỏ của ảnh JPG đã thu nhỏ. Dùng để so trước và sau, không phải chuẩn chất lượng ảnh.
- **Ngại mất giỏ:** ý người chơi có thể né hẳn phần mạo hiểm chỉ dựa trên trích đoạn tìm kiếm ([CHI PLAY 2020](https://hci.usask.ca/wp-content/cache/mendeley-file-cache/6eb59aeb-38be-37ad-950c-7c625cb4cce2.pdf)), em chưa đọc được toàn văn. Vì vậy luật mất giỏ phải thử ở 7.2 trước khi chốt.
- **Giấy phép Sketchfab do người đăng tự khai.** Cần đối chiếu nguồn gốc trước khi phát hành.
- **Tiếng ếch và dế CC0** nhiều khả năng ghi ở châu Âu, người Việt có thể nghe ra khác.
- **Bảng chiêu cá, hệ số giá đêm và tầm nghe** là thiết kế đề xuất, không lấy từ tài liệu nào.
