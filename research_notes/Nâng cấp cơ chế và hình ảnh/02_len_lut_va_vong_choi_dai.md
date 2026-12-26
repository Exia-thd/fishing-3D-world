# Lén lút, trộm cá và vòng chơi dài

Quy ước nguồn: **[ĐỌC]** = đã mở trang (qua công cụ tóm tắt trang, câu trích nên đối chiếu lại nếu in nguyên văn); **[TRÍCH]** = chỉ thấy trong kết quả tìm kiếm, tin cậy thấp hơn; **[Ý KIẾN]** = nhận định của người chơi/nhà phê bình. Mọi thứ trong mục "Inferences" là suy luận và số đề xuất của người viết ghi chú, không phải sự kiện có nguồn.

## 1. Game lén lút làm bảo vệ thú vị bằng cách nào?

### Takeaway
Bảo vệ hay không phải vì thông minh hơn mà vì người chơi đọc được họ: biết mình có bị thấy không, tiếng vang tới đâu, họ đang nghi gì, và luôn còn vài bước giữa "bị nghi" và "thua". Game hiện chỉ có một thanh cảnh giác và một kết cục, nên thiếu đúng phần giữa đó.

### Cited Findings

**Phản hồi phát hiện, ánh sáng, tiếng động**
- Mark of the Ninja: sáng/tối là nhị phân, thay cho thanh đo độ lộ diện của phần lớn game lén lút — [TRÍCH] [PC Gamer](https://www.pcgamer.com/uk/stealth-game-design-mark-of-the-ninja/)
- Tiếng động hiện thành vòng xanh lan ra ngay trong cảnh, "says exactly how far that noise will reach" — [ĐỌC] [Game Developer](https://www.gamedeveloper.com/design/reinventing-stealth-in-2d-with-i-mark-of-the-ninja-i-)
- Các quy tắc của nhà thiết kế Nels Anderson: luật game phải trong suốt, lính không đổi hành vi mà không báo hiệu, ít đòi khéo tay, thất bại không bị phạt nặng; mục tiêu là "intentional play" — [ĐỌC, trang bị cắt] [PC Gamer](https://pcgamer.com/stealth-game-design-mark-of-the-ninja)
- Thief: tầm nhìn là nhiều nón 3D xếp thứ tự (nhìn thẳng, ngoại vi, và một nón phía sau nhạy chuyển động để cảm thấy bị bám sát). Nhận biết là các mức rời rạc, có trễ thời gian trước khi lên mức (gọi là "player forgiveness factors") và giảm dần khi mất dấu. Tiếng động có gắn nghĩa và lan theo hình học màn chơi — [ĐỌC] [Game Developer, bài của Tom Leonard](https://www.gamedeveloper.com/programming/building-an-ai-sensory-system-examining-the-design-of-i-thief-the-dark-project-i-)
- Splinter Cell Blacklist: vùng nhìn giống "quan tài" (hẹp và sâu phía trước), nón gần và nón xa có ngưỡng và tốc độ tăng riêng; mỗi tư thế cần lộ một số xương tối thiểu trong 8 xương mới bị thấy — [ĐỌC] [Game Developer](https://gamedeveloper.com/design/bringing-balance-to-stealth-ai-in-splinter-cell-blacklist)
- Cùng nguồn: âm thanh tính theo đường đi qua cửa/chỗ hẹp, ví dụ 10 m đường chim bay có thể thành 50 m; tiếng ở ngoài khung hình được nghe kém hơn để công bằng — [ĐỌC] [Game Developer](https://gamedeveloper.com/design/bringing-balance-to-stealth-ai-in-splinter-cell-blacklist)

**Tìm kiếm, lời thoại, giao tiếp**
- Blacklist: vật thể (cửa, đèn) nhớ lần đổi trạng thái gần nhất; đèn vừa tắt 5 giây trước thì lính đi xem, 5 phút trước thì bỏ qua — [ĐỌC] [Game Developer](https://gamedeveloper.com/design/bringing-balance-to-stealth-ai-in-splinter-cell-blacklist)
- Lời thoại có bậc, từ chung chung "I saw something" đến cụ thể "I saw the light go out over there"; lính đi nhóm xác nhận hoặc gạt đi nghi ngờ của nhau, và nhận ra khi thiếu người — [ĐỌC] [cùng nguồn](https://gamedeveloper.com/design/bringing-balance-to-stealth-ai-in-splinter-cell-blacklist)
- Martin Walsh (Ubisoft): "If your opponents feel dumb then you get no real satisfaction in beating them." — [ĐỌC] [cùng nguồn](https://gamedeveloper.com/design/bringing-balance-to-stealth-ai-in-splinter-cell-blacklist). GDC Vault cũng nêu hành vi thật chưa đủ, người chơi cần phản hồi rõ về trạng thái AI — [TRÍCH] [GDC Vault](https://www.gdcvault.com/play/1020195/Modeling-AI-Perception-and-Awareness)
- Hitman (2016): NPC chia vai (dân thường chỉ báo động, lính mới đánh); tìm kiếm bắt đầu ở vị trí thấy lần cuối, một người gần nhất đi trước, không thấy thì toả ra các điểm lân cận — [ĐỌC] [Game Developer](https://gamedeveloper.com/design/the-ai-of-hitman-2016-)

**Đánh lạc hướng**
- Hitman: tương tác vật (tắt máy, để bồn nước tràn) kéo NPC tới ngay hoặc sau một khoảng trễ — [ĐỌC] [Game Developer](https://gamedeveloper.com/design/the-ai-of-hitman-2016-). Đồng xu là mồi nhử kín đáo — [TRÍCH] [NME](https://www.nme.com/guides/hitman-iii-guide-essential-tips-before-playing-the-game-2866739)
- Untitled Goose Game: dân làng có đồ vật với chỗ cố định; vật bị dời thì họ đuổi theo và đặt lại, đó là vòng lặp lõi. Trò đùa tự khôi phục để thử lại. Việc người làm vườn và ngỗng quay mặt nhìn nhau (IK, thêm muộn) tạo cảm giác quan hệ riêng. Nhóm 4 người — [ĐỌC] [Vice](https://www.vice.com/en/article/honks-vs-quacks-a-long-chat-with-the-developers-of-untitled-goose-game/)

**Leo thang và "thất bại có bậc"**
- Tom Francis gọi dải trạng thái giữa hoàn hảo và thua hẳn là "failure spectrum"; MGSV có chỉ báo hướng người đang nhìn (lùi lại là mất) và Reflex Mode làm chốt an toàn phút cuối — [ĐỌC, trang bị cắt] [PC Gamer](https://www.pcgamer.com/metal-gear-solids-failure-spectrum)
- MGSV bốn mức hành vi: bình thường, tò mò, cảnh giác cao, báo động — [TRÍCH] [Gamepressure](https://www.gamepressure.com/mgs5thephantompain/enemies-states-of-alert/z27b18)
- MGSV thích nghi theo thói quen: hay bắn đầu thì lính đội mũ sắt, xác suất nêu là 20/30/50/70% theo bậc (wiki cộng đồng, chưa mở được trang để kiểm) — [TRÍCH] [Metal Gear Wiki](https://metalgear.fandom.com/wiki/Revenge_System_(enemy_preparedness))
- RDR2: phạm tội chỉ thành truy nã nếu có nhân chứng nhận ra; nhân chứng có thể bị chặn lại trước khi báo. Sau truy đuổi còn giai đoạn thụ động: thêm lính tuần, chốt chặn, thợ săn tiền thưởng; trả tiền ở bưu điện là sạch — [ĐỌC] [RDR2.org](https://www.rdr2.org/guides/red-dead-redemption-2-wanted-system-guide/). Hiệu lực của khăn che mặt bị các hướng dẫn nói khác nhau; người chơi than vẫn bị nhận ra — [TRÍCH, Ý KIẾN] [Steam](https://steamcommunity.com/app/1174180/discussions/0/5123418933934939124)

**Trộm săn/trộm cá**
- Kingdom Come: người giữ rừng xuất hiện ngẫu nhiên và đòi khám túi. Lựa chọn: cho khám, nhận phạt, chống lại, hối lộ; nếu người chơi đang giữ chức thợ săn thì có câu thoát riêng — [ĐỌC] [KCD wiki](https://kingdomcomedeliverance.wiki.gg/wiki/Gamekeeper)
- Sneaky Sasquatch: khi kiểm lâm tới gần thì chui nhanh vào lều hoặc nhà vệ sinh; có thử thách làm đầy thanh "Ranger Danger" mà không bị bắt; đồ trộm đem bán cho gấu, mua đồ ở tiệm gấu mèo — [TRÍCH] [Pocket Gamer](https://www.pocketgamer.com/sneaky-sasquatch/sneaky-sasquatch-hints-tips-to-help-you-master-life-at-the-park/), [Gamepur](https://gamepur.com/guides/how-to-scare-campers-in-sneaky-sasquatch)

### Inferences
Hệ đề xuất, xếp theo lợi ích trên công sức:
1. **Bốn trạng thái thay một thanh**: Bình thường → Nghi ngờ (đứng lại, quay đầu, nói) → Tìm kiếm (đi tới điểm thấy/nghe cuối) → Truy đuổi. Mỗi bậc có dáng, giọng, màu đèn riêng. Thử khởi điểm: trễ 0,4–0,8 s trước khi lên bậc; tìm 15–25 s rồi hạ về "cảnh giác" chứ không về 0.
2. **Đèn pin là vùng nguy hiểm nhìn thấy được.** Game đã có 2 SpotLight cho bảo vệ, nên luật "trong chùm sáng = lộ, trong bóng/cỏ = kín" dùng được thứ đang có, không cần thêm đèn (thêm đèn sẽ biên dịch lại shader).
3. **Tiếng động từ chính việc câu.** Ném mạnh, cá quẫy, máy kêu ré khi siết phanh phát vòng gợn trên mặt nước đúng bằng tầm nghe. Đây là ý đáng giá nhất: nối câu cá với lén lút, thứ hiện là hai hệ rời. Người chơi phải chọn: dòng nhanh và ồn, hay nới dây và lâu.
4. **Một nút đánh lạc hướng**: ném đá/cá con tạo tiếng ở chỗ khác. Sau đó mới thêm vật cố định (chuông thuyền, máy phát, đài) dùng cùng một hàm "phát tiếng tại điểm X".
5. **Chỗ nấp tự nhiên**: bụi lau, gầm cầu, dưới thuyền úp, lội nước tới cổ. Chỉ là vùng (trigger volume), không cần hoạt cảnh phức tạp. Phải bỏ cần hoặc giữ cá im khi nấp thì mới có quyết định.
6. **Lời thoại bậc thang tiếng Việt**: khoảng 40–60 câu ngắn dạng chữ nổi theo trạng thái/nguyên nhân ("Ai câu ở mé kia đó?"). Rẻ, tạo tính cách và vừa là phản hồi.
7. **Bị bắt là cảnh lựa chọn, không phải màn thua**: nộp phạt / giấu cá trước khi bị khám / năn nỉ / hối lộ / bỏ chạy bỏ giỏ. Mẫu Kingdom Come dùng một menu là đủ.
8. **Độ "nóng" theo từng vùng** (0–3): tăng khi bị thấy/bị bắt, giảm khi đi câu nơi khác. Mỗi bậc đổi một thứ dễ thấy: thêm tuyến tuần, có chó, có thuyền. Thích nghi kiểu MGSV chỉ nên 2–3 luật đọc được (hay câu đêm → thêm đèn; hay nấp lau → có chó), có báo trước bằng tin đồn.

### Gaps
- Không mở được trang wiki về Revenge System và hai hướng dẫn MGSV (lỗi 402/403/404), nên số liệu chỉ ở mức trích.
- Không tìm được nguồn về luật trộm săn trong RDR2, hay về kiểm lâm/trộm săn trong theHunter.
- Không có số giây phát hiện chính thức nào của các game trên; mọi số giây ở mục suy luận cần chơi thử.

## 2. Vòng "ở lại thêm hay rút": cấu trúc và số liệu nào có thật?

### Takeaway
Mẫu chung: phần thưởng và nguy hiểm cùng tăng theo thời gian, đồ chỉ an toàn khi về tới nơi, và thua thì mất phần lớn chuyến đi nhưng không mất tiến trình lâu dài. Người chơi thật sự ngại mất, nên game nhẹ nhàng phải để lại một chút an ủi.

### Cited Findings
- Dredge: thời gian là tài nguyên lõi, di chuyển làm đồng hồ chạy. Vòng lặp nhà làm game mô tả: đi, bắt cá, bán, nâng cấp, đi tiếp, bị kẹt lại ban đêm. Bản thử có nhiên liệu bị bỏ vì tiếp nhiên liệu thành việc vặt — [ĐỌC] [Game Developer](https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-)
- Dredge hoảng loạn có các bậc nhìn thấy qua biểu tượng mắt: xanh dương (bắt đầu 20:00), xanh lá (ảo giác bắt đầu), nâu (dày và thật hơn), đỏ (dễ bị quái tấn công). Hậu quả gồm chim trộm cá, giảm tầm nhìn, hỏng tàu. Ngủ ở bến tới 6:00 thì về 0; đèn tàu giúp ít, gần hải đăng giảm nhanh — [ĐỌC] [Gamepressure](https://www.gamepressure.com/dredge-pc/how-to-reduce-the-level-of-panic/zc10a6d)
- Một số cá chỉ có ban đêm — [ĐỌC] [PC Gamer](https://www.pcgamer.com/dredge-review/). Tuy nhiên hoảng loạn cao KHÔNG làm tăng cá dị biến dù nhiều người tin vậy — [ĐỌC, trang đang soạn dở] [Dredge wiki](https://dredge.wiki.gg/wiki/Panic)
- Va chạm và tấn công làm hỏng từng ô khoang, có thể mất hàng hoặc hỏng thiết bị ở ô đó — [TRÍCH] [Casual Game Guides](https://www.casualgameguides.com/walkthroughs/dredge/night-panic-aberrations-explained)
- Dave the Diver: hết oxy thì mất mọi thứ nhặt được trừ một món tự chọn, rồi về thuyền và chơi tiếp — [ĐỌC] [Gamepressure](https://gamepressure.com/dave-the-diver/what-are-the-consequences-of-death/zb10d51). Oxy cạn nhanh hơn khi bị cá dữ đánh, tức một thanh vừa là máu vừa là đồng hồ — [TRÍCH] [Wikipedia](https://en.wikipedia.org/wiki/Dave_the_Diver). Có buồng thoát hiểm để rút sớm khi thiếu oxy hoặc quá tải — [TRÍCH] [Twinfinite](https://twinfinite.net/guides/how-to-use-escape-pod-in-dave-the-diver/)
- Giám đốc Dave the Diver: ngắm cảnh thì an toàn, còn lấy tài nguyên "you need to take some risks to do it" — [ĐỌC] [Game Developer](https://gamedeveloper.com/design/dave-the-diver)
- Ngại mất mát tồn tại cả với tiền ảo: luận văn với 3 thí nghiệm, 300 người, cược vàng trong game kiểu Zelda, thấy thiên lệch mạnh về tránh mất — [TRÍCH] [University of Saskatchewan](https://harvest.usask.ca/handle/10388/13478). Hệ quả các tác giả nêu: người chơi có thể bỏ qua đúng phần mạo hiểm mà game được dựng quanh — [TRÍCH] [Risking Treasure, CHI PLAY 2020](https://hci.usask.ca/wp-content/cache/mendeley-file-cache/6eb59aeb-38be-37ad-950c-7c625cb4cce2.pdf)
- Bài bình luận về game extraction: quyết định rút chính là lối chơi lõi, thưởng và nguy cơ mất trắng cùng tăng khi ở lâu — [TRÍCH, Ý KIẾN] [TheXboxHub](https://www.thexboxhub.com/the-psychology-of-one-more-run-why-players-cant-quit-extraction-and-survival-games/)

### Inferences
**"Chuyến câu trộm" đề xuất:**
- Cá trong giỏ là *chưa ăn chắc*. Chỉ thành tiền/sổ sưu tập khi ra tới xe hoặc ghe.
- **Đồng hồ đêm** thay cho thanh ẩn: mỗi mốc có thưởng và nguy hiểm cùng lúc, và phải nói rõ. Khung thử: 0–5 phút (1 bảo vệ, cá thường) → 5–10 (đổi ca, cá lớn vào bờ) → 10–15 (có thuyền/chó, cá hiếm) → sau 15 (truy quét, cơ hội cá trùm). Hệ số giá thử: ×1 / ×1,3 / ×1,7 / ×2,5.
- **Giỏ có giới hạn**: cá trùm chiếm hết giỏ và làm đi chậm, ồn. Tạo quyết định bỏ con nào mà chưa cần lưới xếp hình.
- **Rút nhiều đường**: xe gần (có chốt), lối rừng xa, ghe quen (trả tiền). Cần 2 lối mỗi bản đồ chính là đủ.
- **Mất có đệm**: bị bắt mất giỏ, giữ một con tự chọn (mẫu Dave), giữ XP, sổ cá và đồ nghề. Có thể giấu một con dưới bụi rồi quay lại lấy chuyến sau; vừa là "ngăn an toàn" vừa sinh chuyện để kể.
- Không tịch thu cần đã nâng cấp: vì người chơi ngại mất, làm vậy sẽ khiến họ chỉ câu ở chỗ an toàn.
- Nên giữ chế độ câu ban ngày thong thả ở vùng hợp pháp, để căng và chùng xen nhau.

### Gaps
- Không có nguồn chất lượng cho tỉ lệ rút thành công hay đường cong thưởng của game extraction; các hệ số trên là số thử.
- Chưa đọc được toàn văn bài CHI PLAY (PDF không trích được chữ).

## 3. Tiền, nâng cấp, sưu tập và nhiệm vụ: làm sao có ý nghĩa?

### Takeaway
Tiền có nghĩa khi mở ra việc mới làm được, và cá có nghĩa khi có người hoặc nơi cần đúng con đó. Nhiệm vụ đếm số nhạt vì thiếu bối cảnh, rủi ro và phản ứng của thế giới, không phải vì bản thân việc "đem X tới Y".

### Cited Findings
**Kinh tế và nâng cấp**
- Dredge: cá có hình dạng khác nhau phải xếp vào khoang ô vuông; ô khoang dùng chung với máy và thiết bị nên nâng cấp cạnh tranh với chỗ chứa — [ĐỌC] [PC Gamer](https://www.pcgamer.com/dredge-review/). Kho dạng lưới thay danh sách đơn giản vì danh sách không đóng góp gì cho lối chơi — [ĐỌC] [Game Developer](https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-)
- Dredge tách hai loại tiền: tiền bán cá, và linh kiện nghiên cứu (vớt được hoặc từ nhiệm vụ) để mở khoá thiết bị. Nhà phê bình thấy linh kiện quá hiếm nên nghiên cứu lâu, và thấy độ tươi của cá "a rather pointless addition" vì hiếm khi để ươn — [ĐỌC, Ý KIẾN] [PC Gamer](https://www.pcgamer.com/dredge-review/)
- Kỹ năng mở ở mỗi vùng phải còn ích trên cả bản đồ, khuyến khích quay lại vùng cũ — [ĐỌC] [Game Developer](https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-)
- Dave the Diver: bản thử đầu trộn quán và lặn kém hấp dẫn vì không tập trung được vào nửa nào; tách ngày lặn/đêm bán thì ổn. Nhiệm vụ VIP và tiệc có hạn thời gian phá lặp, thưởng là cơ chế mới — [ĐỌC] [Game Developer](https://gamedeveloper.com/design/dave-the-diver)
- Moonglow Bay: được khen không khí và phục hồi thị trấn, bị chê lỗi kỹ thuật và cơ chế câu; phục hồi tốn nhiều tiền và đồ — [TRÍCH, Ý KIẾN] [NME](https://www.nme.com/reviews/game-reviews/moonglow-bay-review-full-of-heart-but-a-little-lost-at-sea-3078718), [Nintendo Life](https://nintendolife.com/reviews/switch-eshop/moonglow-bay)

**Sưu tập và cá trùm**
- Stardew: nhà cộng đồng có 6 phòng, 30 gói; gói cá phục hồi bể cá; cá phụ thuộc giờ, mùa, thời tiết — [TRÍCH] [Stardew Wiki](https://www.stardewvalleywiki.com/bundles)
- 5 cá huyền thoại Stardew, mỗi con một chỗ và điều kiện riêng, bắt một lần mỗi file. Ví dụ Legend: hồ núi cạnh khúc gỗ chìm, mùa xuân, mưa, cấp câu 10 — [TRÍCH] [Screen Rant](https://screenrant.com/stardew-valley-legendary-fish-location-catch/), [GameSkinny](https://www.gameskinny.com/tips/stardew-valley-legendary-fish-locations/)
- RDR2: Jeremy Gill giao bản đồ và nhờ gửi cá huyền thoại qua bưu điện; cần 3 mồi đặc biệt; nguồn đếm 13 hoặc 14 con — [TRÍCH] [GameSpot](https://www.gamespot.com/gallery/red-dead-2-guide-legendary-fish-tips-and-locations/2900-2355/), [Shacknews](https://www.shacknews.com/article/108180/all-legendary-fish-locations-in-red-dead-redemption-2)

**Nhiệm vụ**
- Escapist: việc vặt của Dredge ổn nhờ móc câu chuyện, văn hay, áp lực về trước tối, và luôn có người mới hay bí ẩn nhỏ; việc vặt rỗng khi thiếu rủi ro, thưởng hoặc phản ứng của thế giới — [ĐỌC, Ý KIẾN] [Escapist](https://www.escapistmagazine.com/dredge-proves-fetch-quests-can-be-done-right/)
- Người trong nghề nói với PC Gamer rằng lỗi thường ở cách làm (không đủ thú vị trong việc đang làm) chứ không ở tiền đề; loại này còn có ích để dạy cơ chế và cho nghỉ giữa các cao trào — [TRÍCH] [PC Gamer](https://www.pcgamer.com/games/rpg/why-wont-fetch-quests-die-the-horrible-truth-is-we-need-them)
- Nhiệm vụ tự sinh vô hạn kiểu Skyrim bị chê gây mệt — [TRÍCH, Ý KIẾN] [Destructoid](https://www.destructoid.com/the-death-of-fetch-quests-is-the-best-thing-to-happen-to-rpgs/)

### Inferences
**Tiền: từ tăng chỉ số sang mở khả năng.** Mỗi món mua cho một động từ mới: đèn đội đầu lọc đỏ (nhìn đêm, khó bị thấy), giày êm, máy câu êm, ghe ba lá (tới cồn giữa hồ), thùng giữ cá sống (bán giá cao), sổ lịch đổi ca. Hiện một con 5 kg được khoảng 266 nghìn trong khi vốn đầu 1,5 triệu và chỉ có mồi cùng 3 bậc nâng cấp, nên tiền sớm hết nghĩa.

**Ba nơi bán, ba rủi ro**: quán quen (giá thường, luôn nhận) / đầu nậu (giá cao, cá cấm, tăng độ nóng) / người sưu tầm (chỉ một loài, trả bằng đồ hoặc manh mối). Đủ tạo quyết định mà không cần giá thị trường động. Bỏ độ tươi cá, theo bài học của Dredge.

**Bộ sưu tập kiểu gói**: 262 loài là quá nhiều để có nghĩa từng con. Gom thành khoảng 12 gói theo vùng, 5–6 loài mỗi gói, thưởng thay đổi thế giới nhìn thấy được (bể cá ở quán thêm con, mở lối tắt, có người mới).

**Thay 12 mẫu đếm số**: giữ 1 việc ngày làm nhịp nhẹ, còn lại là:
- *Nhờ vả có người*: "Đám giỗ ông Tư cần cá lăng trên 4 kg, trước sáng". Một người + một lý do + một điều kiện + một phản ứng sau đó.
- *Tin đồn*: câu mơ hồ ở quán nước chỉ giờ/chỗ/thời tiết của cá hiếm; đúng thì ghi vào sổ. Dùng luôn dữ liệu hệ sinh thái đang có.
- *Săn cá trùm* nhiều bước: nghe đồn → thấy bóng/vết → tìm đúng mồi → đúng đêm → trận riêng. Đề xuất 6 con làm kỹ thay vì 12; mỗi con có tên, sẹo và một chiêu riêng.
- 4–5 nhân vật là đủ: chủ quán, đầu nậu, bảo vệ già (có mặt ở nhiều cảnh bị bắt), nhà nghiên cứu cá, tay câu đối thủ. Chân dung và chữ, không cần lồng tiếng.

### Gaps
- Trang cá huyền thoại của wiki Stardew chặn truy cập (403); các nguồn phụ mâu thuẫn về giờ của Crimsonfish.
- Bài đánh giá Moonglow Bay chỉ xem ở mức trích gộp nhiều bài; chưa kiểm được từng lời khen/chê thuộc bài nào trong hai link đã dẫn.

## 4. Sự kiện thế giới nào tạo chuyện đáng kể mà ít tốn nội dung?

### Takeaway
Rẻ nhất là đổi luật của chỗ đã có (nước rút, mưa, sương, mất điện) thay vì làm nội dung mới. Thực tế Việt Nam có sẵn một sự kiện rất hợp: đập Trị An đóng cửa xả lũ và người dân ùa xuống chân đập bắt cá.

### Cited Findings
- 30/9/2019, 13h, đập Trị An đóng cửa xả; nhiều người xuống chân đập bắt cá tới khoảng 16h khi nước gần cạn. Có cá mè, tra, chép, lăng, ét, leo; một người bắt cá mè hơn 10 kg bán 500.000 đồng; một người kiếm gần 3 triệu trong buổi trưa. Nước chỗ tràn ngang thắt lưng, gần cửa đập sâu hơn 5 m — [ĐỌC] [VnExpress](https://vnexpress.net/nguoi-dan-do-xo-bat-ca-o-dap-thuy-dien-tri-an-3989749.html)
- Kiểm lâm đi thuyền ra ngăn người giăng lưới trái phép trên hồ Trị An (vụ việc kiểm lâm bị đánh trọng thương) — [TRÍCH] [Thanh Tra](https://thanhtra.com.vn/an-ninh-trat-tu-D718A18CA/kiem-lam-bi-danh-trong-thuong-tren-ho-tri-an-B6F5715B.html)
- Có khu cấm khai thác theo mùa 1/4–30/6, ví dụ trên hồ thuỷ điện Sơn La phía Lai Châu — [TRÍCH] [Quyết định 07/2024 Lai Châu](https://caselaw.vn/van-ban-phap-luat/563618-quyet-dinh-so-07-2024-qd-ubnd-ngay-30-01-2024-ve-quy-dinh-khu-vuc-cam-khai-thac-thuy-san-co-thoi-han-tren-dia-ban-tinh-lai-chau)
- Kích điện bắt cá từng bị phạt 3–5 triệu đồng khi không dùng tàu cá, kèm tịch thu (Nghị định 42/2019) — [TRÍCH] [Thư viện Pháp luật](https://thuvienphapluat.vn/phap-luat/co-duoc-dung-chich-dien-de-danh-bat-ca-khong-neu-bi-phat-hien-dung-chich-dien-de-danh-bat-ca-thi-bi-255310-38234.html); mức hiện hành theo Nghị định 38/2024, cần tra lại — [TRÍCH] [Nhân Dân](https://nhandan.vn/ocop/binh-dinh-xu-phat-tau-ca-su-dung-kich-dien-khai-thac-thuy-san-post831270.html)
- Dredge: ban ngày yên bình rất ít chuyện xấu để ban đêm có sức nặng; sương đêm lấy tâm ở người chơi làm thế giới co lại; quái càng thấy rõ càng bớt sợ. Dùng một mảng khúc xạ trượt trên sinh vật tĩnh để giả quái trồi lên — [ĐỌC] [Game Developer](https://www.gamedeveloper.com/production/leveraging-the-unseen-to-turn-players-worst-fears-against-them-in-dredge)
- Dave the Diver: nhóm không đủ người làm đại dương mở nên làm môi trường "closed but changing", đổi dòng chảy, thời tiết, vị trí cá — [ĐỌC] [Game Developer](https://gamedeveloper.com/design/dave-the-diver)
- Dredge: tàu buồm ma ban đêm được người chơi bàn là ảo ảnh, tan khi tới gần — [TRÍCH, Ý KIẾN] [Steam](https://steamcommunity.com/app/1562430/discussions/0/6620895347248532811)

### Inferences
Mỗi sự kiện nên đổi ba thứ: cá, bảo vệ, tầm nhìn. Như vậy luôn có hai mặt lợi/hại.

| Sự kiện | Cá | Bảo vệ | Công sức (S/M/L, ước đoán) |
|---|---|---|---|
| Mưa rào đêm | cá ăn mạnh, có loài chỉ có lúc mưa | nghe kém, vào chòi trú; đường trơn, dấu chân | M (cần hiệu ứng mưa) |
| Sương sớm | cá lớn sát bờ | nhìn ngắn, nhưng mình cũng không thấy họ | S (có sẵn sương) |
| Sấm chớp | cá trùm hoạt động | chớp làm lộ người đứng chỗ trống | S sau khi có mưa |
| Đập đóng/mở cửa xả (Trị An) | cá mắc ở chân đập vài phút | còi báo, đông người, dễ trà trộn; nước lên thì phải chạy | M, làm "cảnh đinh" cho một bản đồ |
| Triều kiệt (Hạ Long/cảng) | lộ hốc đá, cá mắc vũng | mở lối đi bộ, mất chỗ nấp nước | M |
| Cúp điện khu cảng | cá theo đèn tản đi | tối om, bảo vệ dùng đèn pin | S |
| Bọn kích điện tới | cá vùng đó chết/bỏ đi | kéo bảo vệ tới: vừa là mồi nhử vừa là đối thủ | M |
| Bóng cá khổng lồ lướt dưới ghe | báo trước cá trùm | không | S (một mặt khúc xạ/bóng) |
| Mùa cấm sinh sản | cá to, dồn bãi đẻ | tuần dày, phạt nặng; thả cá mẹ được thưởng | S (chỉ là hệ số + chữ) |

- Tần suất thử: mỗi chuyến tối đa 1 sự kiện lớn, khoảng 1 trong 3 chuyến; có dấu hiệu báo trước 30–60 giây. Nếu chuyến nào cũng có thì hết đặc biệt.
- Kích điện nên là phe phản diện, người chơi không dùng được. Điều này cho nhân vật chính một lằn ranh đạo đức, và cho lựa chọn "thả" ý nghĩa ngoài XP. Tránh kể lại vụ hành hung có thật.

### Gaps
- Không tìm thấy danh sách sự kiện hay tần suất chính thức của Dredge.
- Không tìm thấy quy định mùa cấm cụ thể của hồ Trị An; không nên ghi trong game như sự thật.

## 5. Bẫy phạm vi với nhóm rất nhỏ

### Takeaway
Nguy hiểm nhất là nhân mọi hệ mới với 100 bản đồ và 262 loài. Làm sâu 3 bản đồ mẫu, chứng minh vui, rồi mới nhân bằng dữ liệu.

### Cited Findings
- Dredge: bỏ nhiên liệu, bỏ cảnh súng lao ở Twisted Strand vì ngắm trên sóng khó làm và thế giới không phản ứng với đạn; thêm chỗ này thì cắt chỗ kia. Riêng nước mất "at least six months" chỉnh hằng tuần — [ĐỌC] [Game Developer](https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-)
- Dredge cắt cả sinh vật đã nghĩ ra: "It's not defeatist to reduce your workload" — [ĐỌC] [Game Developer](https://www.gamedeveloper.com/production/leveraging-the-unseen-to-turn-players-worst-fears-against-them-in-dredge)
- Untitled Goose Game khởi đầu là cỗ máy lớn với hàng chục người, cuối cùng thu lại ít người mà chi tiết hơn; dựng màn từ danh sách trò đùa rồi quanh các cảnh mạnh nhất — [ĐỌC] [Vice](https://www.vice.com/en/article/honks-vs-quacks-a-long-chat-with-the-developers-of-untitled-goose-game/)
- Mark of the Ninja chơi thử nhiều hơn mọi game trước của hãng, gồm cả người không thích lén lút — [ĐỌC] [Game Developer](https://www.gamedeveloper.com/design/reinventing-stealth-in-2d-with-i-mark-of-the-ninja-i-)
- theHunter: nhà phê bình nói thử thách thật là chống chán — [TRÍCH, Ý KIẾN] [PC Gamer](https://www.pcgamer.com/au/the-hunter-call-of-the-wild-review)

### Inferences
| Bẫy | Cách né |
|---|---|
| AI bảo vệ phình to (nhóm, phục kích, cây hành vi) | 4 trạng thái, 2 người, một hàm "điều tra điểm X" dùng cho mọi kích thích |
| Đặt chỗ nấp/lối rút bằng tay cho 100 bản đồ | làm tay 3 bản đồ (hồ, vịnh, cảng); còn lại sinh từ luật (bụi lau, cầu, thuyền) |
| Chó và thuyền tuần cần mô hình, hoạt cảnh, tìm đường | thuyền trước (chạy theo đường trên nước, có đèn quét); chó để sau |
| Kinh tế mô phỏng cung cầu | 3 người mua, bảng giá tĩnh |
| Quản lý quán kiểu Dave | bỏ; đó là game thứ hai |
| Khoang xếp hình kiểu Dredge | để sau; giỏ theo cân nặng đã đủ tạo quyết định bỏ/giữ |
| Cốt truyện nhánh | tin nhắn ngắn + cờ trạng thái |
| Truy nã toàn thế giới | độ nóng theo vùng, tự nguội |
| Lưu giữa chuyến gây tải lại để tránh bị bắt | chỉ lưu khi về nhà hoặc lưu lúc bắt đầu bị khám |

### Gaps
- Kết quả tìm kiếm có câu nói nhóm Dredge họp thiết kế bốn người, nhưng chưa xác định được bài gốc.
- Không có nguồn cho công sức thực tế của từng hệ trong game này; ước lượng S/M/L chưa dựa trên đọc code.

## 6. Ánh xạ vào điểm yếu trong bản khảo sát

### Takeaway
Bốn việc giải quyết nhiều điểm yếu nhất: tiếng động từ câu cá, bốn trạng thái bảo vệ, giỏ chỉ an toàn khi rút được, và cá trùm theo tin đồn.

### Cited Findings
- Cột "Điểm yếu" lấy từ tệp khảo sát nội bộ `00_khao_sat_game_hien_tai.md`; cột "Mẫu tham khảo" dẫn lại các nguồn đã ghi ở mục 1–5.

### Inferences
| Điểm yếu hiện tại | Hệ thay thế | Mẫu tham khảo | Ưu tiên |
|---|---|---|---|
| Lén lút và câu là hai hệ rời | ném/quẫy/máy ré phát tiếng, có vòng gợn | Mark of the Ninja | 1 |
| Một thanh cảnh giác 0..1 | 4 trạng thái + điểm nghi vấn + lời thoại | Thief, Blacklist | 1 |
| Bị bắt = phạt, hết chuyện | cảnh khám giỏ có lựa chọn; giữ một con | Kingdom Come, Dave | 1 |
| Không có rủi ro khi ở lâu | mốc đêm có thưởng, phải rút mới ăn chắc | Dredge | 1 |
| Không đánh lạc hướng, chỗ nấp | ném đá, bụi lau, gầm cầu, thuyền úp | Hitman, Goose Game | 2 |
| Không có hệ quả lâu dài | độ nóng theo vùng 0–3 | RDR2, MGSV | 2 |
| Không khu cấm cá hiếm | mỗi bản đồ mẫu một vùng đỏ gần chòi gác | Dave (phải liều mới có) | 2 |
| Nhiệm vụ toàn đếm số | nhờ vả, tin đồn | Dredge | 2 |
| Không cá trùm | 6 cá trùm có tên, điều kiện, chiêu riêng | Stardew, RDR2 | 2 |
| Tiền hết nghĩa | đồ mở động từ mới, 3 người mua | Dredge | 3 |
| 262 loài không gắn gì | ~12 gói vùng, thưởng thay đổi quán | Stardew | 3 |
| Thời tiết chỉ là số | mưa, sương, sấm đổi cá + bảo vệ + tầm nhìn | Dredge | 2 (chung với phần hình ảnh) |
| Không có cảnh đáng nhớ | đập Trị An đóng cửa xả | VnExpress 2019 | 3 |

**Thứ tự nên thử:** (1) một bản đồ Trị An ban đêm với toàn bộ nhóm ưu tiên 1; (2) cho vài người chơi thử và hỏi "có lúc nào định về mà nán lại không?"; (3) nếu có thì mới thêm nhóm 2. Nếu không, chỉnh mốc thưởng trước khi thêm nội dung.

**Ràng buộc từ khảo sát:** không thêm SpotLight động ngoài 2 cái đang có (đèn thuyền nên mượn một đèn hoặc giả bằng hình nón sáng); HUD đã dày nên phản hồi lén lút nên nằm trong thế giới (gợn nước, đèn, dáng, chữ nổi) thay vì thêm bảng.

### Gaps
- Chưa có dữ liệu người chơi thật của game này; thứ tự ưu tiên là phán đoán thiết kế.
