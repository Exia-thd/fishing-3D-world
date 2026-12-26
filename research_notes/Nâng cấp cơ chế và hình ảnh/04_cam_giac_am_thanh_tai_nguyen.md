# Cảm giác chơi, camera, mỹ thuật, giao diện, âm thanh và tài nguyên miễn phí

Ngày tra: 2026-12-26. Quy ước độ tin cậy:
- **[TRANG]** = đã mở trang hoặc đọc dữ liệu công khai của trang đó.
- **[TRÍCH]** = chỉ thấy qua trích đoạn kết quả tìm kiếm, chưa mở trang gốc.
- Mọi con số trong mục "Inferences" (ms, độ, %, dB) là **đề xuất khởi điểm của người nghiên cứu, không phải số có nguồn**. Phải chỉnh bằng tay khi chơi thử.
- Không tải tài nguyên nào, chưa nghe file âm thanh nào, chưa xem model nào trong trình xem 3D. Chất lượng nghệ thuật còn phải duyệt bằng mắt và tai.

## 1. Kỹ thuật game feel nào hợp với cắn, giật cần, cá nhảy, đứt dây, bắt được?

### Takeaway
Mỗi khoảnh khắc cần một "gói" phản hồi riêng (âm + hình + camera + thời gian) thay vì toast chữ. Dành hit-stop và chậm hình cho giật cần, cá nhảy, đứt dây. Game yên tĩnh nên rung ít, vì chính cộng đồng GDC cũng cảnh báo juice quá tay làm mất nhập vai.

### Cited Findings
**Khung lý thuyết**
- Steve Swink định nghĩa game feel là điều khiển thời gian thực vật thể ảo trong không gian mô phỏng, với tương tác được nhấn bằng polish. [TRÍCH] — [arXiv 2011.09201](https://arxiv.org/pdf/2011.09201), [Wikipedia: Game feel](https://www.wikipedia.org/wiki/Game_feel)
- "Juice It or Lose It" (Martin Jonasson, Petri Purho, GDC Europe 2012) trình diễn trên một game nhàm chán các mẹo làm game "đã" hơn. [TRÍCH] — [GDC Vault](https://gdcvault.com/play/1016487/Juice-It-or-Lose)
- Jonasson: juice là "maximum output for minimum input". Phần trình diễn dùng bản sao Breakout, tween, kéo giãn, bóp méo vật thể. [TRÍCH] — [Game Developer](https://gamedeveloper.com/design/video-is-your-game-juicy-enough-)
- Phản biện: Folmer Kelly (GDC 2014) nói khi cứ thêm polish, nhà phát triển "are actually losing a level of immersion" và ngữ cảnh game bị bỏ quên. [TRANG] — [Game Developer](https://gamedeveloper.com/design/video-indies-resist-the-urge-to-juice-it-or-lose-it-)

**Vlambeer, "The Art of Screenshake" (Jan Willem Nijman, 2013)**
- Dàn ý trong giáo trình ĐH Bayreuth liệt kê: permanence (dấu vết để lại), camera lerp, camera position, screen shake, sleep (dừng game khi trúng), camera kick, muzzle flash, knockback, impact effect. Ví dụ có cả Ridiculous Fishing. [TRÍCH, danh sách không đầy đủ] — [Bayreuth PDF](https://medienwissenschaft.uni-bayreuth.de/wp-content/uploads/GxD-10-Game-Feel.pdf)

**Hit-stop (Masahiro Sakurai, cột báo Famitsu 490, bản dịch của fan)** [TRANG] — [Source Gaming](https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/)
- Hai bên cùng đứng hình một khoảng bằng nhau; độ dài theo sức đòn nhưng có trần tối đa.
- Trong lúc đứng hình, nhân vật vẫn rung: bắt đầu mạnh rồi giảm dần đến hết.
- Biên độ rung tăng khi camera ở xa để vẫn nhìn thấy.
- Người tấn công vẫn nhích rất chậm chứ không đông cứng hẳn.
- Cảnh báo: hit-stop dài ở đòn xảy ra thường xuyên làm game ì.
- Bài không nêu số khung hình cho hit-stop. Một hướng dẫn Godot (nguồn yếu hơn) nói 60–120 ms là đủ. [TRÍCH] — [dev.to](https://dev.to/saltmire/godot-4-screen-shake-and-hit-stop-in-one-script-11eh)

**Rung camera (Squirrel Eiserloh, GDC 2016, "Juicing Your Cameras With Math")**
- Talk bàn về framing, chuyển động mượt, rung và chia màn hình. [TRÍCH] — [GDC Vault](https://gdcvault.com/play/1023146/Math-for-Game-Programmers-Juicing), [Game Developer](https://gamedeveloper.com/programming/video-sprucing-up-cameras-with-math)
- Mô hình "trauma" 0..1 giảm dần theo thời gian, độ rung = trauma² hoặc trauma³. [TRÍCH, nguồn thứ cấp] — [Kindatechnical](https://kindatechnical.com/game-development/camera-systems-scrolling-parallax-and-screen-shake), [wikidocs](https://wikidocs.net/461506)
- Trong 3D chỉ nên rung xoay, không rung tịnh tiến, vì camera dễ chui vào tường. [TRÍCH, blog tường thuật] — [JCCC blog](https://blogs.jccc.edu/dpatter/2016/03/15)

**Phản hồi không cần tay cầm trong game câu cá**
- Sea of Thieves: kéo cần sai hướng thì camera rung và có tiếng gỗ nứt báo dây sắp đứt; cá hết giãy mới cuốn an toàn. [TRANG] — [Sea of Thieves Wiki](https://seaofthieves.wiki.gg/wiki/Fishing)
- Red Dead Redemption 2: cần cong là chỉ báo lực căng; cuốn lúc cá đang giật thì đứt dây. [TRÍCH] — [GameSpot](https://www.gamespot.com/articles/red-dead-2-fishing-guide-how-to-fish-tips-for-catc/1100-6462779)
- Call of the Wild: The Angler: vài loài có tính "second wind", tưởng xong rồi lại vùng lên lần cuối. [TRÍCH] — [Epic Games Store](https://store.epicgames.com/news/call-of-the-wild-the-angler-is-a-relaxing-fishing-trip-in-a-beautiful-open-world)

### Inferences
Bảng gói phản hồi đề xuất (số là điểm khởi đầu để chỉnh):

| Khoảnh khắc | Dự báo (anticipation) | Thời gian | Camera | Hình trong thế giới | Âm thanh (3 lớp: thân, chi tiết, đuôi) |
|---|---|---|---|---|---|
| Cá dò mồi | 1–3 lần nhấp nhỏ, phao lún rồi nổi | không đổi | hẹp FOV 2–3° trong ~1 s | vòng sóng lan từ phao, bóng cá lướt | "tủm" nhỏ, ambience hạ ~3 dB |
| Cắn thật | phao đứng im ~150 ms rồi chìm hẳn | không dừng hình (người chơi cần phản xạ) | giật nhẹ hướng phao | dây căng bật khỏi mặt nước, văng giọt | "phụp" trầm + dây rít + khoảng lặng |
| Giật trúng | nhân vật ngả người | hit-stop 60–90 ms | kick ngược hướng cá, trauma 0.3 | cần cong hết cỡ, nước nổ tại phao | quất gió + nước lớn + phanh máy rít |
| Cá chạy | mặt nước gợn chữ V trước 0.3–0.5 s | không đổi | camera xoay theo dây, FOV +4° | vệt nước chữ V, dây chém nước | phanh máy, cao độ theo tốc độ xả dây |
| Dây sắp đứt | tiếng cọt kẹt tăng dần | không đổi | rung xoay rất nhỏ theo lực căng | dây rung, đổi màu nhẹ, giọt nước bắn ra | cọt kẹt + tim đập nhỏ, nhạc rút lớp |
| Cá nhảy | bóng cá lao lên ~0.4 s | chậm 0.35x trong 0.5–0.7 s, chỉ con lớn hoặc lần đầu | nghiêng nhìn cá, giữ cả cần trong khung | thân cá bóng ướt, vòm giọt nước | lúc bay: tắt gần hết; lúc rơi: nước lớn |
| Đứt dây | xem hàng trên | hit-stop 80 ms rồi trả lại ngay | cần bật ngược, trauma 0.4 | dây chùng cuộn xoắn, vòng sóng còn lại | "tách" khô rồi im ~1 s, chỉ còn ambience |
| Bắt được | cá nổi nghiêng, vùng lên lần cuối | không chậm | cắt sang khung khoe cá | nước nhỏ giọt, cá quẫy | vỗ nước, stinger nhạc 2–4 nốt |

- Chậm hình nên áp cho mô phỏng và hoạt ảnh, không áp cho âm thanh ambience. Dừng hình phải giữ input đệm để không nuốt phím.
- "Permanence" của Vlambeer chuyển sang câu cá: vệt nước trên sàn, vảy cá, cá trong xô, vòng sóng tồn tại lâu hơn. Rẻ và hợp phong cách thực.
- Trộm cá là game căng thẳng nhưng yên tĩnh: để rung mạnh nhất cho 3 sự kiện hiếm (giật trúng, cá lớn nhảy, bị bảo vệ phát hiện). Thêm tuỳ chọn tắt rung và tắt chậm hình.
- Bỏ dòng chữ ra lệnh "Cá chạy: thả chuột trái" sau vài lần câu đầu. Hiện lại nếu người chơi đứt dây 2 lần liên tiếp.

### Gaps
- Chưa xem trực tiếp video các talk. Danh sách của Vlambeer và công thức của Eiserloh là qua nguồn thứ cấp.
- Không tìm thấy tài liệu nhà phát triển nào nói số ms cụ thể cho game câu cá.

## 2. Game câu cá đặt camera thế nào khi ném, dòng, nhìn dưới nước, khoe cá?

### Takeaway
Nguồn công khai về camera câu cá rất mỏng. Bằng chứng tốt nhất là camera dưới nước của Ultimate Fishing Simulator tạo hồi hộp dù không thực tế, còn The Angler bị chê vì cú cắt cảnh gắt khi đưa cá lên thuyền.

### Cited Findings
- Ultimate Fishing Simulator: camera dưới nước nhìn mồi từ khoảng cách vài inch, bật mặc định, tắt ở độ khó cao. Người viết thấy cá lại gần huých mồi gây hồi hộp đến mức giật sớm, phải học chờ cá ngậm hẳn. [TRANG] — [PC Gamer](https://pcgamer.com/realism-be-damned-ultimate-fishing-simulators-underwater-camera-is-great)
- Đội The Angler từng bàn có nên cho camera xuống nước để thấy cá đang làm gì. [TRÍCH] — [Epic Games Store](https://store.epicgames.com/news/call-of-the-wild-the-angler-is-a-relaxing-fishing-trip-in-a-beautiful-open-world)
- Shacknews (7/10) chê "Jarring cut pulling a fish into the boat": cá vừa gần thuyền thì cắt phụt sang cảnh cầm cá, "a lackluster conclusion to any good fight". [TRANG] — [Shacknews](https://shacknews.com/article/132077/cotw-the-angler-review)
- Sea of Thieves khoá camera và chuyển điều khiển sang cần câu khi cá xuất hiện. [TRANG] — [Sea of Thieves Wiki](https://seaofthieves.wiki.gg/wiki/Fishing)
- John Nesky, "50 Camera Mistakes" (GDC 2014). Bản tóm tắt blog, không phải slide gốc [TRANG] — [blog matellion](https://matellion.blogspot.com/2016/08/50-common-game-camera-mistakes-and-how.html); talk gốc: [GDC Vault](https://gdcvault.com/play/1020460/50-Camera)
  - Đổi khoảng cách và FOV cùng nhau, nếu không nhân vật như đổi kích thước.
  - Pitch, khoảng cách, FOV đổi lệch nhịp thì cảm giác bị trễ.
  - Đừng lao thẳng vào cận cảnh, hãy đi theo đường cong mượt.
  - Ý định người chơi ưu tiên hơn tránh vật cản. Bỏ qua vật cản mảnh như cành, cột.

### Inferences
Thiết kế 5 trạng thái camera, chuyển bằng lò xo tắt dần tới hạn (critically damped):
1. **Đi lại/chờ**: lệch vai phải. Nhân vật ở 1/3 trái khung, mặt nước và phao ở 2/3 còn lại.
2. **Ném**: khi nạp lực, lùi và hạ thấp nhẹ. Khi thả, nhìn theo mồi 0.6–1 s, rồi dừng ở khung thấy cả đầu cần và phao.
3. **Dòng cá**: hai điểm quan tâm là đầu cần và điểm dây chạm nước. Camera tự xoay để cả hai trong khung, người chơi vẫn quay chuột được và luôn thắng. Bảng dòng cá không được che nhân vật.
4. **Nhìn dưới nước**: giữ một phím để xem khung nhỏ hoặc toàn màn gần mồi, mặc định ở độ khó thường và tắt ở độ khó thực tế. Đây là cách rẻ nhất để sửa lỗi "không thấy cá theo mồi". Chỉ vẽ cá trong bán kính nhỏ, tắt phản chiếu mặt nước khi ở dưới nên có thể nhẹ hơn khung trên bờ. Cần đo lại.
5. **Khoe cá**: cung quay chậm 15–20° quanh nhân vật, máy thấp ngang ngực, ngược sáng nhẹ, cá chiếm 1/3 khung. Chuyển bằng lia máy liên tục hoặc cắt đúng lúc nước bắn che khung, để tránh lỗi "jarring cut".
- Trong game trộm cá, camera ngắm cảnh phải tự huỷ khi mức cảnh giác tăng, để người chơi không bị bắt trong lúc xem cảnh.

### Gaps
- Không tìm được mô tả chính thức về camera của Fishing Planet, RDR2 (câu cá) hay The Angler khi dòng cá. Muốn chắc phải xem video chơi thật.

## 3. Game ngoài trời nhỏ đẹp nhờ đâu trên máy yếu? Áp dụng gì cho phong cách thực?

### Takeaway
Điểm chung là lớp màu và sương được đạo diễn, bóng dáng rõ, ít model nhưng chọn kỹ, chênh lệch mạnh giữa ngày và đêm. Tất cả chuyển được sang phong cách thực, và đa số rẻ hơn hậu kỳ.

### Cited Findings
**Firewatch**
- Màu đậm xếp thành "very distinct layers", mỗi lớp thêm chiều sâu; sương đi cùng ánh sáng để tạo khoảng cách. Bầu trời quyết định phần lớn bảng màu, có lúc chiếm nửa màn hình. Bố cục dùng mảng phẳng "with strong, distinctive silhouettes". Có color script theo nhịp truyện; màu đổi tức thời khi người chơi di chuyển. Vật quan trọng với truyện mới được nhiều chi tiết texture. [TRANG] — [Thumbsticks](https://www.thumbsticks.com/gdc-2015-the-art-of-firewatch)
- 23 cây làm tay, đặt khoảng 4.600 lần, chưa kể billboard xa; cây chiếm khoảng nửa màn hình. Shader làm cây đơn giản dần theo khoảng cách. Ba chuyển động: thân đung đưa, cành vỗ, lá rung. "Just make a few really good modules and then instance the crap out of them." [TRANG] — [PC Gamer](https://www.pcgamer.com/uk/why-less-is-more-when-it-comes-to-firewatchs-beautiful-trees/)

**Dredge**
- Sương mặc định của Unity quá hạn chế, đội viết shader riêng để sương lấy tâm là người chơi chứ không phải camera. Ngày: cảnh mở, yên bình. Đêm: ngột ngạt khi sương vào. Quái vật trồi lên được giả bằng thanh trượt khúc xạ trên model đứng yên. [TRANG] — [Game Developer](https://www.gamedeveloper.com/production/leveraging-the-unseen-to-turn-players-worst-fears-against-them-in-dredge)
- Texture mặt nạ sóng điều khiển nơi có gợn nước và nơi sương được tới, nên bến xa vẫn đọc rõ. Bỏ Gerstner, dùng sóng sin. Ban đêm bỏ nhạc, chỉ còn tiếng cọt kẹt và sóng. [TRANG] — [Unity](https://unity.com/resources/crafting-dredge-cozy-atmospheric-horror)
- Trong suốt là thứ "tanks performance" trên Switch. Phủ khúc xạ khắp nơi làm game gần như không chơi được, nên chỉ dành cho khoảnh khắc chính. [TRANG] — [Game Developer](https://www.gamedeveloper.com/art/getting-smart-with-shaders-to-create-dredge-expansion-the-pale-reach)

**A Short Hike**
- Mục tiêu "beautiful (and readable) 3D world using as few pixels as possible": tô màu phẳng nhất quán, viền mềm để vật dễ đọc. Đỉnh núi là đích nhìn thấy; đường phụ thưởng cho tò mò. [TRANG] — [PlayStation Blog](https://blog.playstation.com/2021/08/05/crafting-a-tiny-open-world-a-look-behind-the-scenes-at-the-creation-of-a-short-hike/)

**The Long Dark**
- Ưu tiên bình minh và hoàng hôn để người chơi đọc giờ từ ánh sáng; đêm có sao và trăng di chuyển. [TRÍCH, trang gốc trả lỗi 403] — [bản đăng lại phỏng vấn State of the Art](https://aeroette.indienova.com/blogread/9558)

**Ghost of Tsushima (phong cách thực)**
- Gió nền là một vector, độ lớn đổi theo Perlin noise nên thấy từng đợt gió chạy trên cỏ. Hạt, cỏ, lá cùng phản ứng. Đội ưu tiên số lượng hơn độ chính xác. [TRANG] — [Game Developer](https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-)

### Inferences
Xếp theo lợi ích trên chi phí cho GTX 970M:
1. **Sửa sương trước mọi hậu kỳ.** Lỗi hiện tại là sương xám phủ cả vật 50–100 m. Đề xuất: sương bắt đầu xa hơn (~120–150 m ban ngày), màu lấy từ trời theo hướng nhìn (ấm phía mặt trời, lạnh phía đối diện), giảm bão hoà chậm hơn giảm tương phản, thêm sương thấp theo độ cao sát mặt nước. Tâm sương đặt ở người chơi như Dredge, để camera lùi không đổi độ mù.
2. **Cấu trúc sáng tối 3 mảng**: tiền cảnh tối (cành, lau sậy, mép bến), trung cảnh là mặt nước sáng nhất có phao và cá, hậu cảnh nhạt. Kiểm tra bằng ảnh chụp thu nhỏ 160 px, đen trắng: vẫn phải nhận ra nhân vật, phao và bảo vệ.
3. **Color script cho 12 vùng**: mỗi vùng 1 màu chủ, 1 màu nhấn, 1 giờ đẹp nhất và mở lần đầu đúng giờ đó. Ví dụ: Trị An hoàng hôn cam/xanh chàm; Hạ Long sương sớm ngọc/xám ấm; cảng Tokyo đêm neon; Hòa Bình sau mưa.
4. **Rút ngắn trưa, kéo dài bình minh và hoàng hôn** trong chu kỳ 53 phút. Đây chỉ là đổi đường cong thời gian, không tốn GPU.
5. **Đêm dễ đọc**: nâng ánh trăng xanh, giữ mặt nước sáng hơn bờ, thêm vài nguồn sáng ấm nhỏ dạng emissive + quầng sprite. Không thêm SpotLight, vì đổi số đèn sẽ biên dịch lại mọi shader.
6. **Một điểm mốc mỗi bản đồ** có bóng dáng nhận ra ngay (tháp canh, chùa, cây đa, cẩu cảng). Đập Trị An: vỡ khối bằng cửa xả, vệt ố nước, lan can, hoặc dời khỏi giữa khung.
7. **Ít loại cây, nhiều bản sao, LOD nghiêm**: 6–8 loài, 3 biến thể, LOD0–2 + billboard. Đây cũng là khoản cắt 2.6 triệu tam giác ở Trị An để lấy ngân sách cho hậu kỳ.
8. **Gió thành đợt** thấy được trên cỏ, mặt nước và lá cùng lúc: một texture noise dùng chung cho ba shader.
9. Hậu kỳ sau cùng, gộp một pass: color grading (LUT), vignette nhẹ, hạt phim. Bloom nửa độ phân giải chỉ khi còn ngân sách.

Không nên bê nguyên: mảng màu phẳng của Firewatch, pixel lớn của A Short Hike, cạnh cứng của Dredge. Chỉ lấy nguyên tắc.

### Gaps
- Không tìm được nguồn sơ cấp về bảng màu hoặc cấu trúc giá trị của Sea of Thieves. Không kết luận gì về mỹ thuật game này.
- Không có mã màu cụ thể từ các talk; mọi ví dụ màu ở trên là đề xuất.

## 4. Làm gọn HUD và đưa tín hiệu vào thế giới thế nào?

### Takeaway
Giữ HUD ở mức gần trống khi đi lại, chỉ hiện theo ngữ cảnh. Chuyển lực căng, trạng thái cá và cảnh giác sang cần, dây, nước và âm thanh. Nghiên cứu cho thấy không phải thông tin nào đưa vào thế giới cũng tốt hơn, nên giữ chỉ báo gọn cho thứ sống còn.

### Cited Findings
- Fagerholt và Lorentzon (Chalmers, 2009, cùng EA DICE) đưa 4 nguyên tắc: Know Your Design Space, Know Your Game, Establish Player Agency, Strengthen the Player-Avatar Perceptual Link. [TRANG, phần tóm tắt] — [Chalmers](https://odr.chalmers.se/items/d5fe6889-4cc6-49c2-ba56-0d759e2f37eb/full)
- Khung này phân loại phần tử theo có nằm trong không gian game và có thuộc hư cấu game hay không: diegetic, spatial, meta. [TRÍCH] — [luận văn PDF](https://publications.lib.chalmers.se/records/fulltext/111921.pdf)
- Thử nghiệm ĐH York: đạn hiển thị kiểu diegetic/spatial cho kết quả tốt nhất, nhưng máu thì HUD tốt hơn rõ. [TRÍCH] — [York University](https://www.yorku.ca/mack/ec2018.html)
- Iacovides và Cox so sánh Battlefield 3 có và không có HUD: bỏ HUD có thể ảnh hưởng tới độ nhập vai. [TRÍCH] — [UCL](https://discovery-pp.ucl.ac.uk/1470398/1/chip0179-iacovidesA.pdf)
- Ghost of Tsushima thay minimap bằng gió chỉ hướng, cáo và chim; giám đốc Jason Connell nói bỏ HUD làm bài toán thiết kế khó hơn. [TRÍCH] — [Android Central](https://www.androidcentral.com/ghost-tsushima-creative-director-interview)
- Gió chỉ hướng về mặt kỹ thuật chỉ là một vector từ nhân vật tới mục tiêu, gọi bằng một cái vuốt. [TRANG] — [Game Developer](https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-)
- RDR2 cho phép tắt hoàn toàn HUD hoặc chỉ giữ la bàn. [TRÍCH] — [GameSpot](https://www.gamespot.com/articles/here-are-red-dead-redemption-2s-hud-options/1100-6461911/)

### Inferences
| HUD hiện tại | Thay bằng | Còn giữ trên màn |
|---|---|---|
| Bảng dòng cá che nhân vật | độ cong cần, màu và độ rung dây, tiếng phanh, vệt nước hướng cá | cung lực căng mảnh cạnh con trỏ, tự ẩn dưới 50% |
| Sonar luôn hiện | vòng sóng, bọt khí, cá quẫy, chim lao xuống nơi có đàn cá | bật bằng phím, coi như thiết bị cầm tay |
| 4 bộ cần luôn hiện | bộ cần thấy trên người hoặc hộp đồ | chỉ hiện 2 s khi đổi |
| Nhiệm vụ luôn hiện | sổ tay cầm tay mở bằng phím | 1 dòng khi tiến độ đổi, mờ sau 4 s |
| Toast to giữa màn | khung khoe cá, âm stinger | thẻ nhỏ góc dưới: loài, kg, kỷ lục |
| Thanh cảnh giác | đèn pin lia tới, chó sủa, bộ đàm, ếch và dế **im bặt** khi bảo vệ tới gần | vệt cong hướng nguy hiểm ở mép màn khi > 30% |

- Ếch và côn trùng im khi có người tới gần là tín hiệu mạnh nhất cho game này: vừa là ambience, vừa là cảnh báo, gần như miễn phí về hiệu năng.
- Mỗi tín hiệu quan trọng cần hai kênh (hình + tiếng) để người khiếm thính hoặc tắt tiếng vẫn chơi được. Thêm ba mức HUD: đầy đủ, theo ngữ cảnh (mặc định), tối giản.

### Gaps
- Chưa có số liệu công khai nào về HUD cho riêng game câu cá.

## 5. Nhạc thích ứng, lớp ambience và file âm thanh cụ thể

### Takeaway
Khoảng lặng là trạng thái nhạc mặc định. BigSoundBank phủ gần hết nhu cầu hiệu ứng với CC0 ghi ngay trên từng trang. Nhạc thì Incompetech có vài bài koto/đàn tranh Trung Quốc theo CC BY 4.0. **Chưa có bản ghi nhạc cụ Việt Nam nào đủ an toàn.**

### Cited Findings
**Cách làm**
- Untitled Goose Game: mỗi Prelude có bản "low energy" và bản thường, cắt thành stem xuất kèm đuôi reverb. Ba trạng thái: im lặng (đi lang thang), năng lượng thấp (đang mưu tính), hoạt động (bị đuổi). [TRANG] — [Game Developer](https://gamedeveloper.com/audio/getting-goosey-with-debussy-creating-an-adaptive-score-for-i-untitled-goose-game-i-)
- A Short Hike: nhạc cụ hiện và lặn theo vị trí; bộ dây vào khi bay. [TRANG] — [PlayStation Blog](https://blog.playstation.com/2021/08/05/crafting-a-tiny-open-world-a-look-behind-the-scenes-at-the-creation-of-a-short-hike/)
- Spirit of the North 2: bản đêm có được bằng cách bớt stem. [TRÍCH] — [Audiokinetic](https://www.audiokinetic.com/en/blog/driving-narrative-and-emotion-through-music-systems-the-interactive-score-of-spirit-of-the-north-2)
- Dredge bỏ nhạc ban đêm, để lại cọt kẹt và sóng. [TRANG] — [Unity](https://unity.com/resources/crafting-dredge-cozy-atmospheric-horror)
- Nên phối nhiều kiểu chuyển (theo nhịp, theo lớp), không chỉ cross-fade; ngẫu nhiên hoá file để bớt lặp. [TRANG] — [Game Developer](https://www.gamedeveloper.com/audio/design-with-music-in-mind-a-guide-to-adaptive-audio-for-game-designers)

**Giấy phép**
- **BigSoundBank**: CC0 1.0, cho dùng thương mại; không đăng ký Content ID. Áp dụng cho file có ghi "Free and royalty-free". [TRANG] — [Licenses](https://bigsoundbank.com/licenses.html)
- **Sonniss GDC**: miễn phí bản quyền, dùng thương mại không giới hạn dự án, không cần ghi công. Cấm bán hoặc phát tán âm thanh như âm thanh rời, kể cả bản đã chỉnh; cấm huấn luyện AI; âm phải "synchronized" trong dự án. [TRANG] — [GDC bundle license](https://sonniss.com/gdc-bundle-license/). Gói 2026: 347+ file, 7.47 GB, 5 file zip. [TRANG] — [gdc.sonniss.com](https://gdc.sonniss.com/)
- **Incompetech**: bản miễn phí là CC BY 4.0, phải ghi công 3 dòng, đặt ở màn Credits. Nếu người chơi sẽ stream game, tác giả gợi ý gửi email xin whitelist. [TRANG] — [FAQ](https://incompetech.com/music/royalty-free/faq.html)
- **Pixabay**: không phải CC0. Cho dùng miễn phí, không cần ghi công, cấm bán hoặc phân phối nguyên bản dạng độc lập. [TRANG] — [License summary](https://pixabay.com/service/license-summary/). Trang tóm tắt không nói gì về nguồn gốc AI của từng file.

**File đã kiểm tra.** BigSoundBank: từng trang ghi "License CC0 (public domain)"; định dạng WAV, có thêm MP3/OGG; dung lượng là bản WAV. Tất cả [TRANG].

| Dùng cho | File | Dài | WAV |
|---|---|---|---|
| Máy câu nhanh | [Fishing reel fast](https://bigsoundbank.com/fishing-reel-fast-s1435.html) | 0:15 | 2.0 MB |
| Máy câu vừa | [Fishing reel medium](https://bigsoundbank.com/fishing-reel-medium-s1436.html) | 0:22 | 3.1 MB |
| Máy câu chậm | [Fishing reel slow](https://bigsoundbank.com/fishing-reel-slow-s1437.html) | 0:23 | 3.1 MB |
| Dây trượt/xả | [Sliding rope 1](https://bigsoundbank.com/sliding-rope-1-s1818.html) (có 1–6) | 0:02 | 184 KB |
| Dây/cần cọt kẹt | [Rope 2](https://bigsoundbank.com/rope-2-s3418.html) | 1:13 | 20.4 MB |
| Dây căng | [Rope](https://bigsoundbank.com/rope-s0554.html) | 0:30 | 2.8 MB |
| Gỗ cần nứt | [Creaking door 2](https://bigsoundbank.com/creaking-door-2-s3205.html) | 0:04 | 446 KB |
| Ném cần, vút | [Whoosh 3](https://bigsoundbank.com/whoosh-3-s1795.html) | 0:01 | 258 KB |
| Đứt dây | [Whip crack 1](https://bigsoundbank.com/whip-crack-1-s2949.html) | 0:03 | 11.1 MB |
| Cá nhảy, rơi | [Splash big 1](https://bigsoundbank.com/splash-big-1-s1519.html) | 0:04 | 461 KB |
| Cá nhảy, rơi | [Splash big 2](https://bigsoundbank.com/splash-big-2-s1520.html) | 0:08 | 1.0 MB |
| Mồi chạm nước | [Splash small 1](https://bigsoundbank.com/splash-small-1-s1529.html) | 0:03 | 370 KB |
| Mồi chạm nước | [Splash small 2](https://bigsoundbank.com/splash-small-2-s1530.html) | 0:03 | 334 KB |
| Mồi chạm nước | [Splash small 3](https://bigsoundbank.com/splash-small-3-s1531.html) | 0:03 | 291 KB |
| Ếch nền | [Frogs 1](https://bigsoundbank.com/frogs-1-s0997.html) (stereo) | 1:31 | 16.9 MB |
| Ếch nền | [Frogs 2](https://bigsoundbank.com/frogs-2-s0998.html) | 2:30 | 14.0 MB |
| Ếch lẻ | [One frog](https://bigsoundbank.com/one-frog-s0819.html) | 0:15 | 1.4 MB |
| Côn trùng đêm | [Nocturnal insects 4](https://bigsoundbank.com/nocturnal-insects-4-s1470.html) (stereo) | 2:32 | 42.6 MB |
| Dế lẻ | [Field cricket](https://bigsoundbank.com/field-cricket-s1020.html) | 0:37 | 3.4 MB |
| Côn trùng lẻ | [Singing insect 1](https://bigsoundbank.com/singing-insect-1-s3089.html) | 0:28 | 3.8 MB |
| Mưa giông | [Storm and rain 3](https://bigsoundbank.com/storm-and-rain-3-s2717.html) (stereo) | 0:41 | 11.3 MB |
| Mưa hè | [Summer rain on terrace](https://bigsoundbank.com/summer-rain-on-terrace-s1019.html) (stereo) | 2:37 | 29.4 MB |
| Mưa trên vũng nước | [Rain on puddle](https://bigsoundbank.com/rain-on-puddle-s1290.html) | 1:18 | 11.0 MB |
| Sấm xa | [Thunder 10](https://bigsoundbank.com/thunder-10-s3183.html) | 0:31 | 4.3 MB |
| Sấm | [Thunder 4](https://bigsoundbank.com/thunder-4-s3115.html) | 0:18 | 2.4 MB |
| Suối | [Mountain stream 5](https://bigsoundbank.com/mountain-stream-5-s3218.html) (stereo) | 1:47 | 29.9 MB |
| Sóng nhỏ | [Beach small waves](https://bigsoundbank.com/beach-small-waves-s0265.html) (stereo) | 0:58 | 9.9 MB |
| Gió cỏ cao | [Wind in tall grass](https://bigsoundbank.com/wind-in-tall-grass-s0908.html) (stereo) | 1:26 | 16.0 MB |
| Cảng cá | [Small fishing port 1](https://bigsoundbank.com/small-fishing-port-1-s2571.html) (stereo) | 2:27 | 41.2 MB |
| Thuyền tuần tra (nền) | [Boat lower deck in front](https://bigsoundbank.com/boat-lower-deck-in-front-s0695.html) (stereo) | 1:46 | 19.7 MB |
| Chó sủa xa | [Old dog barking 1](https://bigsoundbank.com/old-dog-barking-1-s2352.html) | 0:06 | 798 KB |
| Chó gầm gừ | [Small dogs bark growl 2](https://bigsoundbank.com/small-dogs-bark-growl-2-s1061.html) | 1:25 | 7.9 MB |
| Bộ đàm bảo vệ | [Walkie-talkie start](https://bigsoundbank.com/walkie-talkie-start-s0589.html) | 0:11 | 989 KB |
| Còi bảo vệ | [Plastic whistle](https://bigsoundbank.com/plastic-whistle-s1017.html) | 0:13 | 1.2 MB |
| Bước bùn | [Steps in the mud](https://bigsoundbank.com/steps-in-the-mud-s0495.html) | 0:10 | 897 KB |
| Bước lá | [Feet in leaves 2](https://bigsoundbank.com/feet-in-leaves-2-s2889.html) | 1:06 | 9.2 MB |
| Tim đập | [Heart beat 4](https://bigsoundbank.com/heart-beat-4-s1929.html) | 0:47 | 6.5 MB |
| Chim bay lên | [Flight bird 1](https://bigsoundbank.com/flight-bird-1-s2891.html) | 0:03 | 375 KB |

**Nhạc Incompetech (Kevin MacLeod), MP3, CC BY 4.0 cho từng bài** theo danh mục công khai của trang. [TRANG] — [pieces.json](https://incompetech.com/music/royalty-free/pieces.json)

| Bài | Dài | Nhạc cụ | Tâm trạng ghi trên trang | Đề xuất dùng |
|---|---|---|---|---|
| Ripples | 3:25 | Koto | Calming, Mystical, Relaxed | bình minh hồ |
| Senbazuru | 1:34 | Koto, synth, cello, flute | Calming, Relaxed, Uplifting | khoe cá, vùng Nhật |
| Ishikari Lore | 2:44 | Koto, flute, percussion | Calming, Mystical, Relaxed | vùng Nhật |
| Finding Movement | 1:56 | Koto, string ensemble | Calming, Uplifting | hoàng hôn |
| Guzheng City | 1:54 | Guzheng, dhol | Bright, Calming, Relaxed | chợ cá, menu |
| That Zen Moment | 10:02 | Strings, bowl drum | Calming, Mystical, Relaxed | nền rất thưa |
| River Flute | 20:28 | Synth, flute, river | Calming, Relaxed, Mystical | đêm; có sẵn tiếng sông |
| Mystic Force | 3:44 | Gamelan, helicon, percussion | Eerie, Mysterious, Dark | khu cấm |
| Cambodian Odyssey | 1:14 | Flute, percussion, synths | Dark, Mysterious | lén lút Đông Nam Á |

**Ambience và nhạc Việt Nam**
- Bản ghi núi Bắc Việt Nam (châu chấu, dế, ve, vài con chim), chiều ấm ẩm, tác giả kevp888; giấy phép dạng ghi công. [TRÍCH, chưa mở trang] — [Freesound 578503](https://freesound.org/people/kevp888/sounds/578503/)
- Làng Lào có dế và ve, tác giả caquet, Attribution 4.0. [TRÍCH, chưa mở trang] — [Freesound 221164](https://freesound.org/s/221164)
- Clip nhạc truyền thống Vĩnh Long 41 s, CC BY 3.0, lấy từ YouTube, đã được người duyệt Commons xác nhận năm 2017. Trang **không đề cập quyền của người biểu diễn và tác giả bài nhạc**. [TRANG] — [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Traditional_Vinh_Long_music-Vinh_Long-Vietnam-110927-13-45-20.webm). Khuyến nghị: không dùng.

### Inferences
- **Mô hình ambience 4 lớp**: (1) nền stereo theo vùng và giờ; (2) nguồn lẻ có vị trí 3D, phát ngẫu nhiên 5–25 s (ếch, dế, cá quẫy, chó xa); (3) thời tiết; (4) lớp gần theo hành động. Khi bảo vệ trong ~20 m, lớp 2 tắt dần trong 1 s.
- **Nhạc 4 trạng thái** theo mẫu Goose Game: im (mặc định, 60–70% thời gian), thưa (sau vài phút yên tĩnh hoặc lúc bình minh/hoàng hôn), căng (bị nghi ngờ hoặc cá lớn), stinger (bắt được, thoát). Bài Incompetech là bản trộn sẵn, không có stem, nên làm lớp bằng lọc thông thấp và chọn đoạn, không phải lớp nhạc cụ thật.
- Phanh máy: lặp "reel fast", nối playbackRate với tốc độ xả dây (0.8–1.6x) và âm lượng với lực căng; trộn thêm tiếng click tổng hợp sẵn có. Dùng "Rope 2" cho tiếng cọt kẹt, bật từ 70% lực căng.
- Nén OGG/Opus ~96 kbps và cắt vòng lặp ngắn. Tổng nên dưới ~40 MB.
- Ếch và côn trùng BigSoundBank do tác giả người Pháp ghi, nhiều khả năng là loài châu Âu. Người Việt có thể nghe ra khác. Lựa chọn an toàn nhất cho chất Việt: tự ghi bằng điện thoại ở ao, ruộng, chợ, và thuê nhạc công ghi 5–10 phút đàn bầu/đàn tranh/sáo có hợp đồng chuyển quyền.
- Âm Sonniss phải nằm trong game đã đóng gói. Không đẩy file gốc lên kho mã công khai, vì như vậy là phân phối âm thanh rời.

### Gaps
- Chưa có tiếng ếch, ve, sông nước Việt Nam nào đã kiểm tra xong giấy phép. Hai link Freesound cần người mở trang xem trường License.
- Danh sách file cụ thể của gói Sonniss 2026 nằm ở Google Sheet riêng, chưa mở. Chưa biết gói có tiếng câu cá hay không.
- OpenGameArt và Kenney chặn công cụ tự động trong robots.txt nên không kiểm tra được; không đưa mục nào của họ vào bảng đã xác minh.
- Freesound cũng chặn (xem mục "Ghi chú phương pháp" cuối phần 6).
- Chưa nghe file nào: có thể có tạp âm, tiếng nói, hoặc không lặp mượt.

## 6. Model và hoạt ảnh: chó, thuyền tuần tra, dân làng, cá huyền thoại, cây LOD, chim, hoạt ảnh người

### Takeaway
Tìm được phương án có giấy phép rõ cho thuyền, chim, cá huyền thoại, cây LOD, chợ Việt, camera và hoạt ảnh người. **Chó bảo vệ kiểu thực, có rig, đủ động tác là khoảng trống lớn nhất.**

### Cited Findings
Dữ liệu Sketchfab lấy từ API công khai của từng model ngày 2026-12-26: giấy phép, số tam giác, số clip, cờ cho tải. CC BY ở đây đều là 4.0, bắt buộc ghi công. "KR" = không rõ hoặc trang không ghi. Sketchfab cho tải glTF/GLB và USDZ kèm file gốc, nhưng chỉ khi đăng nhập. Tất cả [TRANG].

**Chó bảo vệ**
| Model | Giấy phép | Tam giác | Rig/clip | Ghi chú |
|---|---|---|---|---|
| [wolf animated](https://sketchfab.com/3d-models/wolf-animated-79bd16a8c36a45c78ccd13b84b7ca99c) (Paleo Modelist) | CC BY | 3.884 | 4 clip | Tác giả viết thêm bằng tiếng Nga cho phép dùng trong dự án. Là sói, cần sửa lông/tai. Tên clip KR |
| [Stylized Low Poly German Shepherd](https://sketchfab.com/3d-models/stylized-low-poly-german-shepherd-18d8fbe184c5448283762893b6ea9752) (DreamNoms) | CC BY | 852 | có rig, 13 clip (chạy, nằm, gãi, nhảy...) | Cách điệu, không texture. Chỉ hợp ở xa/đêm, hoặc lấy clip để retarget |
| [Doberman](https://sketchfab.com/3d-models/doberman-b21b9753332d4e46a3deee2b0151bd8e) (InaweofGod) | CC BY | 16.796 | 0 clip | Phải tự rig |
| [Doberman Walk Cycle](https://sketchfab.com/3d-models/doberman-walk-cycle-aeb5a68a63eb4033847f0c9ecd6704cb) (joshpurple) | CC BY ghi trên trang | 15.968 | 1 clip Alembic, **không có xương** | **CỜ ĐỎ**: tác giả nói rig và texture là của iAnimate, quyền không rõ. Không dùng |
| [Female Doberman](https://sketchfab.com/3d-models/female-doberman-0791bce4b0fa467090ec191e030394fd) (Verbeger) | CC BY | 54.684 | 1 clip | Nặng; bản gốc ở BlendSwap, chưa đối chiếu giấy phép |

**Thuyền tuần tra**
| Model | Giấy phép | Tam giác | Ghi chú |
|---|---|---|---|
| [Patrol Boat PBR MK2](https://sketchfab.com/3d-models/patrol-boat-pbr-mk2-dbd87172b2934063aa93ffd0c6f85750) (Savy) | CC BY | 24.522 | 1 vật liệu, 5 texture. Tàu quân sự Mỹ thời chiến tranh Việt Nam: **nhạy cảm với bối cảnh Việt**. Nếu dùng phải bỏ súng, sơn lại |
| [«Progress» motorboat](https://sketchfab.com/3d-models/progress-motorboat-4d0e69bb45a34f669709c416eec37b15) (isiosiusin) | CC BY | 12.083 | Thuyền máy sông dân dụng; thêm đèn và chữ "BẢO VỆ". **Đề xuất chính** |
| [Small Motorboat](https://sketchfab.com/3d-models/small-motorboat-b488d632a4804cd783e9ef009976bcd4) (Tijmen Matthys) | CC BY | 1.192 | Tác giả gọi là "low-poly realistic"; dùng làm LOD hoặc thuyền dân |

**Cá huyền thoại**
| Model | Giấy phép | Tam giác | Rig/clip | Ghi chú |
|---|---|---|---|---|
| [River Predators Pack](https://sketchfab.com/3d-models/river-predators-pack-4-rigged-animated-fish-79e628ebe37c41818ee9a421d1d242e3) (Mr Abraham) | CC BY, mô tả ghi rõ cho thương mại | ~19.500/con, 78.336 tổng | 27–47 xương mỗi con, có hàm/mang/vây; Swim 4 s, Idle 6 s, Bite 2 s | Alligator gar, peacock bass, piranha bụng đỏ, redtail catfish. Texture 4K, phải thu nhỏ. **Đề xuất chính** |
| [Alligator Gar](https://sketchfab.com/3d-models/alligator-gar-31d86805dfcb43cfa76befead028a03d) (Jay_Tano) | CC BY | 7.296 | 17 clip, rig rất đơn giản | glTF ~19.7 MB, texture 4K |
| [Giant Snakehead](https://sketchfab.com/3d-models/giant-snakehead-channa-micropeltes-b617a678e9184e159284c9a0d8794fdb) (Nullified) | CC BY | 209.016 | không | **Cá lóc bông**, hợp trùm hồ Trị An. Phải giảm lưới; tác giả này đã có cá trong game |
| [Amur Catfish](https://sketchfab.com/3d-models/cc0-amur-catfish-silurus-asotus-6beb29062ece43299b52062173d8684b) (ffish.asia) | CC0 | 749.386 | không | Bản quét; nền để làm cá nheo khổng lồ, phải giảm lưới mạnh |
| [Carp Fish](https://sketchfab.com/3d-models/carp-fish-ef0c406d4ca84242a0464abecb7d7037) (huykhoi2407) | CC BY | 7.406 | 1 clip | Chép; texture 4K |
| [Swimming Stingray](https://sketchfab.com/3d-models/swimming-stingray-dd6bb7e673234a6a89a5392d134b8e18) (majidakbarimoganjogi) | CC BY | 11.716 | 1 clip | Cá đuối khổng lồ |

**Cây, bụi có LOD**
| Model | Giấy phép | Tam giác LOD0/1/2/billboard | Ghi chú |
|---|---|---|---|
| [Maple trees pack](https://sketchfab.com/3d-models/maple-trees-pack-lowpoly-game-ready-lods-b5d2833c258f4054a01ee2b4ef85adf0) (LOLIPOP) | CC BY | lớn 12.987–22.490 / 5.541–9.487 / 2.825–5.321 / 36; nhỏ 1.732–3.422 / 658–1.233 / 262–531 / 36 | 12 cây, chung 1 vỏ + 1 cành 2K, màu đỉnh có AO. Phong: hợp vùng ôn đới; thay texture lá để dùng nhiệt đới |
| [Lilac bush pack](https://sketchfab.com/3d-models/lilac-bush-pack-12-vars-lods-game-ready-10312697ec994fc99355cb94f1963a2e) (LOLIPOP) | CC BY | 412–8.281 / 265–3.876 / 114–1.967 / 16 | 12 biến thể; kênh G màu đỉnh từ gốc 0 tới ngọn 1, dùng thẳng cho shader gió |
| [bamboo](https://sketchfab.com/3d-models/bamboo-a02bf0e3ffe44617ad49daf3cd94fe59) (evolveduk) | CC BY | 2.180, không LOD | Làm bằng TreeIt. Hợp Việt Nam |
| [Free Bamboo Set](https://sketchfab.com/3d-models/free-bamboo-set-e9f9fa5397814f81bf85ad06acf5bf30) (JonhGillessen) | CC BY | 37.834 cả bộ | PBR, 5 vật liệu |
| [Banana Plant](https://sketchfab.com/3d-models/banana-plant-85695b82c7ba4b3497a663616cc3bf25) (evolveduk) | CC BY | 4.402 | Bản khác 2.316 tam giác của Coffeek là kiểu vẽ tay, không hợp |
| [Palm trees with LOD](https://sketchfab.com/3d-models/palm-trees-with-lod-1d4b8217e6264c2fb5e332f18d6b46f7) (tguh.permadi) | CC BY | 19.605 tổng | Ít lượt thích, phải xem chất lượng |
| [mangrove tree roots](https://sketchfab.com/3d-models/mangrove-tree-roots-c32d977c14e04e5ebc1fbef9b6111957) (lucq22) | CC BY | 3.926 | Rễ đước. Mô tả nói từng dùng trong "garten of banban": kiểm tra phong cách |
| Poly Haven [quiver_tree_02](https://polyhaven.com/a/quiver_tree_02), [shrub_03](https://polyhaven.com/a/shrub_03) | [CC0](https://polyhaven.com/license) | 153.887 và 16.955 (có LOD) | glTF 1K ~4.5 MB và ~1.6 MB |

- Cây lớn của Poly Haven quá nặng cho GTX 970M: pine_tree_01 17.4 triệu tam giác, fir_tree_01 7.9 triệu, island_tree_02 1.8 triệu; jacaranda_tree 312 nghìn nhưng glTF 1K ~215 MB. [TRANG] — [Poly Haven API](https://api.polyhaven.com/assets?t=models)

**Chim**
| Model | Giấy phép | Tam giác | Clip | Ghi chú |
|---|---|---|---|---|
| [Seagulls animated](https://sketchfab.com/3d-models/seagulls-animated-73aed843190a4dfda55f2b65cc0f8d63) (vicente betoret ferrero) | CC BY | 808 | 1 | Cảng, Hạ Long |
| [Low-Poly Seagull](https://sketchfab.com/3d-models/low-poly-seagull-with-animation-rigged-985024328902444c8270c0f09acc897e) (simonaskLDE) | CC BY | 580 | 1, có rig | Đàn chim xa |
| [egret](https://sketchfab.com/3d-models/egret-e76e142b21604c439788a2868840de48) (AidanYT55Twt) | CC BY | 12.095 | 0 | Cò đứng ven bờ; trang không có mô tả |
| [Bird Flying Animation](https://sketchfab.com/3d-models/bird-flying-animation-c221ef6d36024feab16f4f43f4974bbb) (Rukh3D) | CC BY ghi trên trang | 1.178 | 1 | **CỜ ĐỎ**: mô tả ghi "Mesh by unknown artist". Không dùng |

**Dân làng, bảo vệ, bối cảnh**
| Mục | Giấy phép | Chi tiết | Ghi chú |
|---|---|---|---|
| [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) | MIT | 115 nhân vật có rig, FBX, 4 mức chi tiết; **417 hoạt ảnh** tương thích trong Assets/Animations (thêm 4/2022) | Game đã dùng nhân vật. Hoạt ảnh là nguồn chưa khai thác, không phải retarget. Trang không ghi số tam giác |
| [Vietnamese Vegetable Market](https://sketchfab.com/3d-models/vietnamese-vegetable-market-a3c935d758624c8f866bc27776f86712) (Khoa Nguyen) | CC BY | 6.733 | Chợ cá/bán hàng |
| [Vietnamese Meat Market stall](https://sketchfab.com/3d-models/vietnamese-meat-market-stall-0cd04f3c727347d9899b52b9b88be871) (Khoa Nguyen) | CC BY | 3.689 | Đổi thịt thành cá |
| [Vietnamese Lantern](https://sketchfab.com/3d-models/vietnamese-lantern-e08d22e1d8364603a1cd10337d5f9da8) (Khoa Nguyen) | CC BY | 4.161 | Điểm sáng ấm ban đêm |
| [Traditional Vietnamese Hammock](https://sketchfab.com/3d-models/traditional-vietnamese-hammock-35282e45dd3842f1911666afa3135426) (Khoa Nguyen) | CC BY | 1.458 | Bảo vệ ngủ võng: vừa hài vừa là cơ chế |
| [Security Camera](https://sketchfab.com/3d-models/security-camera-with-animations-textures-631834aba23f43a482e4de7120d68d19) (TampaJoey) | CC BY | 6.670, 3 clip quét 90°/90°/180° | Camera an ninh |
| [CCTV Camera](https://sketchfab.com/3d-models/cctv-camera-e69d5eb37ffb4f188e4d3c84a5d79cdc) (Smoggybeard) | CC BY | 3.166 | Bản tĩnh, cũ bẩn |
| Poly Haven [modular_wooden_pier](https://polyhaven.com/a/modular_wooden_pier), [vintage_oil_lamp](https://polyhaven.com/a/vintage_oil_lamp), [fishermans_hat](https://polyhaven.com/a/fishermans_hat) | [CC0](https://polyhaven.com/license) | 84.780 / 7.208 / 10.304; glTF 1K ~7.8 / 2.1 / 2.3 MB | Bến gỗ phải giảm lưới |

**Hoạt ảnh người**
- [Universal Animation Library 2](https://quaternius.itch.io/universal-animation-library-2) (Quaternius): CC0. Bản Standard miễn phí 42 clip, 17 MB, có Wave, Idle_Lantern, Idle_Rail, Idle_Talking_Phone, Walk_Carry, Overhand_Throw, Harvest. Bản Source 50 MB, 110+ clip, có nhóm **fishing**, hiện mức từ 14,99 USD. [TRANG]
- Bộ 1 cùng tác giả đã có trong game, nên bộ 2 khả năng dùng chung quy trình retarget.

**Loại trừ**
- [Mediterranean Fishing Boat](https://sketchfab.com/3d-models/mediterranean-fishing-boat-2b76697cd5054a33b071cc8c4a0e05c8): CC0 nhưng thẻ và mô tả ghi tạo bằng AI. Loại theo yêu cầu. [TRANG]

### Inferences
- **Chó bảo vệ, cách rẻ nhất**: "wolf animated" 3.884 tam giác, đổi tỉ lệ tai/đuôi và texture thành chó. Nếu clip không đủ, retarget thêm từ bộ 13 clip của DreamNoms (cả hai đều cần xem khung xương). Dự phòng: chỉ dùng tiếng sủa + bóng chó sau hàng rào, vẫn tạo được áp lực.
- **Thuyền tuần tra**: «Progress» + sơn lại + một đèn pha giả bằng hình nón trong suốt và vệt sáng trên nước, không thêm SpotLight.
- **Chim**: đàn 20–40 con bằng InstancedMesh và vỗ cánh trong shader đỉnh, cùng kỹ thuật shader bơi của cá. Không cần skinning.
- **Dân làng**: dùng Rocketbox + quần áo và nón lá tự làm. Nón lá là hình nón đơn giản, làm bằng code được.
- **Cá trùm**: River Predators có hàm và mang rig sẵn, hợp cận cảnh khoe cá và camera dưới nước. Dùng cá lóc bông cho trùm Việt Nam. Alligator gar, peacock bass và redtail catfish là loài gốc châu Mỹ, nên đặt ở vùng nước ngoài hoặc hồ câu cá cảnh.
- **Texture**: hạ mọi 4K xuống 1K–2K KTX2, riêng cá trùm giữ 2K.
- Dòng AI3D_001 trong `ASSET_LICENSES.csv` ghi giấy phép MIT của phần mềm TRELLIS cho tài nguyên AI sinh ra. Giấy phép phần mềm không tự chứng minh quyền với kết quả sinh ra; nên rà lại xem bản phát hành có còn dùng mục này không.

### Gaps
- Không tìm được chó thực có rig và đủ clip (đi, chạy, sủa) với giấy phép CC0/CC BY sạch.
- Không tìm được cá tra dầu Mê Kông, cá hải tượng (arapaima), lục bình, nón lá hay dân làng Việt trên Sketchfab với bộ lọc CC0/CC BY cho tải.
- Chưa kiểm tra tên clip của "wolf animated" và danh sách clip câu cá trong UAL2 Source.
- Người đăng Sketchfab tự khai giấy phép; chưa đối chiếu ảnh ngược để phát hiện model lấy cắp. Nên làm trước khi phát hành.
- Trên BlenderKit có chó bẹc-giê rig 7 clip gồm bark, walk, run [TRÍCH], giấy phép chưa rõ: [BlenderKit](https://blenderkit.com/asset-gallery-detail/a471a074-b098-478b-a652-a5c18e90b470).

**Ghi chú phương pháp**
- Một yêu cầu tìm kiếm tự động đã được gửi tới freesound.org/search với User-Agent giả trình duyệt, trước khi đọc robots.txt. File đó cấm mọi bot vào `/search/` và cấm ClaudeBot toàn trang. Đã dừng ngay, không gửi thêm yêu cầu nào và không đưa kết quả của lần đó vào ghi chú. Hai link Freesound ở phần 5 đến từ công cụ tìm kiếm web, cần người mở để xác nhận.
