# Câu trộm, bị đuổi, trốn thoát

*Plan ngày 27/12/2026, viết sau khi anh chơi bản 7.0.0.*

> **Đã làm xong trong bản 8.0.0 (27/12/2026).** Anh duyệt làm hết cho mọi bản đồ, nên 7.1–7.4 gộp thành một bản. Bên dưới là plan gốc, giữ nguyên để đối chiếu; con số trong game đã chỉnh lại sau khi thử bằng bot. Cách chơi hiện tại xem README.

**Đề nghị: đổi thứ tự plan cũ, làm phần rượt đuổi trước.** Bản 7.1 mở rộng Hồ Trị An lên khoảng 27 lần, viết lại bảo vệ, thêm drone, chỗ nấp và lối thoát. Anh chơi thử, thấy hồi hộp thì mới làm ca nô (7.2), chỉ tiêu mỗi đêm kèm chế độ phạt (7.3), rồi nhân ra các bản đồ khác (7.4). Bốn việc cần anh quyết nằm ở mục 8.

Các con số thiết kế trong plan là **giá trị khởi điểm để chơi thử rồi chỉnh**, trừ khi có ghi nguồn.

## 1. Anh chê đúng, và đây là lý do trong code

| Anh thấy | Trong code hiện tại | Hậu quả |
|---|---|---|
| Map bé | Chỉ đi được trong ô 120 × 78 m (`worldBuilder.ts`) | Chạy nước rút chưa tới 20 giây là hết map, không có chỗ để trốn |
| Bảo vệ dở | Có 2 người, mỗi người đi vòng trong ô khoảng 17 × 9 m, nhìn xa 14 m | Đứng ngoài ô đó là an toàn mãi |
| Không có rượt đuổi | Khuất mắt khoảng 0,1 giây là bảo vệ thôi chạy, đổi sang đi bộ. Khoảng 4 giây là game báo đã thoát | Chưa kịp sợ đã hết |
| Không ai bắt nổi mình | Bảo vệ chạy 5,1 m/s, mình chạy 6,4 m/s | Cứ chạy thẳng là thoát |
| Bị bắt không đau | Phạt tối đa 300.000đ và mất giỏ. Giỏ bán được ở bất cứ đâu bằng phím B | Bán ngay sau mỗi con thì không mất gì |
| Bị đuổi còn có lời | Mỗi lần thoát được thưởng 150.000đ, không giới hạn | Có thể cố ý cho thấy để kiếm tiền |
| Nhiệm vụ không có thua | Qua ngày thì đổi bộ mới, không xét bộ cũ | Bỏ qua cũng được |

Có một điểm thuận lợi: địa hình Trị An đã được vẽ ra tới khoảng 400 m, chỉ là người chơi bị chặn lại. Mở rộng không phải làm lại từ đầu.

## 2. Chuyện thật ngoài đời và ý tưởng rút ra

Em đọc bài báo và mô tả video, **không xem được video**. Các vụ ở Trung Á phần lớn là dân đánh lưới chạy bằng xuồng máy, không phải người cầm cần. Vụ người câu bỏ chạy thì tìm thấy ở Trung Quốc.

| Chuyện thật | Đưa vào game |
|---|---|
| **Caspi, Kazakhstan:** xuồng ba máy bị tàu biên phòng và trực thăng đuổi khoảng 1 giờ 40 phút, vừa chạy vừa ném cá xuống biển ([Remarka](https://remarka.kz/news/view/47731)) | Bỏ bớt cá để chạy nhanh hơn. Bao cá rơi còn kéo được một người dừng lại nhặt |
| **Atyrau, Kazakhstan, 2019:** ba xe máy thùng cắt đuôi được trực thăng Mi-8. Theo bài báo, video do chính nhóm bị đuổi quay ([Azattyq Rýhy](https://rus.azattyq-ruhy.kz/incidents/3458-politseiskii-vertolet-ne-smog-dognat-brakonerov-na-mototsiklakh-video)) | Xe máy giấu sẵn là một lối thoát |
| **Bắc Caspi, 2017:** một người nhảy xuống nước, tàu tuần tra phải dừng lại vớt, người kia chạy thoát cùng cá ([Rossiyskaya Gazeta](https://rg.ru/2017/06/02/reg-ufo/video-na-kaspii-brakoner-prygnul-v-more-spasaias-ot-pogranichnikov.html)) | Nhảy khỏi thuyền; thuyền trống trôi tiếp làm mồi nhử ca nô |
| **Mangystau, Kazakhstan, 2023:** xuồng cao su lạng lách tốc độ cao để tránh biên phòng ([Lada.kz](https://www.lada.kz/aktau_news/incidents/111797-pogonyu-za-brakonerami-zasnyali-v-mangistau.html)) | Thuyền nhỏ chậm hơn nhưng cua gắt, chui được vào lau |
| **Hồ Issyk-Kul, Kyrgyzstan, 11/2026:** camera đêm trên tháp thấy nhóm đánh lưới tới bờ. Lưới được giấu dưới hố trong bụi cây ([24.kg](https://24.kg/article/na-issyk-kule-zaderzhali-brakonerov-s-pomoshyu-videokamer)) | Tháp canh có camera quay qua lại; hố giấu cá để quay lại lấy sau |
| **Nghi Tân, Trung Quốc, 7/2026:** drone có ảnh nhiệt, đèn rọi và loa phát hiện một người câu trái phép cách khoảng 200 m, vừa gọi loa vừa báo người dưới đất chạy tới ([Tứ Xuyên Quan Sát](https://cbgc.scol.com.cn/news/7762810)) | Mẫu cho drone: tìm, rọi, gọi loa, chỉ điểm |
| **Hoài An, Trung Quốc, 2/2026:** drone thấy nhóm chích điện cá. Tổ kiểm tra không đuổi mà nấp cạnh xe điện, chờ họ quay lại ([Nông nghiệp Hoài An](https://nyncj.huaian.gov.cn/col/12159_137667/art/17698752/1771025834522oAlIexTk.html)) | Để xe lộ liễu thì bị phục ở xe |
| **Trùng Khánh:** người câu đêm trốn trong lau không dám ra, bên ngoài gọi "không phạt tiền, không lấy cần đâu, ra nói chuyện" ([NetEase](https://m.163.com/v/video/VB45M6H7Q.html), chỉ đọc được tiêu đề) | Bảo vệ gọi dụ khi mình đang nấp. Có lúc thật, có lúc lừa |

**Ba bài học từ game khác:**

- **GTA V:** cảnh sát tìm quanh chỗ thấy mình lần cuối. Ở mức ba sao, trực thăng rọi đèn đêm để chỉ chỗ cho người dưới đất ([GTA Wiki](https://gta.wiki/wiki/Wanted_Level_in_GTA_V)). Drone sẽ giữ đúng vai này: **chỉ điểm, không tự bắt**.
- **Uncharted 4:** đội làm game từng cho máy tự loang vùng tìm kiếm ra khắp map, nhưng kết quả thất thường, nên chuyển sang điểm do người thiết kế đặt ([Matthew Gallant](https://gangles.ca/?p=483)). Em sẽ đặt tay các điểm lục soát.
- **Mark of the Ninja:** người chơi phải đọc được lính đang ở mức cảnh giác nào, và thất bại không bắt chơi lại đoạn dài ([Game Developer](https://gamedeveloper.com/design/-i-mark-of-the-ninja-i-s-five-stealth-design-rules)).

## 3. Một chuyến câu trộm sẽ như thế này

Một chuyến dài khoảng 8–12 phút:

1. **Vào:** chọn điểm vào, giấu xe máy, nhìn đường tuần và đường rút.
2. **Câu:** chỗ càng nhiều cá to thì càng trống trải, càng gần đường tuần.
3. **Lộ:** bị người thấy, drone rọi, hoặc cá lớn quẫy ồn.
4. **Chạy:** cắt dây hay cố kéo nốt? Ôm cả giỏ hay vứt bớt?
5. **Nấp:** chui vào lau, gầm nhà bè, ống cống. Tiếng chân và đèn pin đi ngang mặt.
6. **Rút:** cá **chỉ thành tiền khi ra tới lối thoát**. Đây là luật quan trọng nhất, thiếu nó thì bị đuổi không có gì để mất.

Đích nhắm là mỗi lần bị đuổi kéo dài **45–120 giây**, với ít nhất hai lần phải chọn đường.

## 4. Bản đồ Trị An mới

**Từ 120 × 78 m lên khoảng 600 × 420 m, tính cả mặt nước.** Chạy từ đầu này sang đầu kia mất hơn 1 phút rưỡi, trong khi một hơi nước rút chỉ được khoảng 9 giây. Em không chọn vài km, vì map quá rộng thì bảo vệ loãng và đi bộ chán.

| Khu | Có gì | Nguy hiểm | Đường thoát |
|---|---|---|---|
| Bến cũ | Điểm bắt đầu, cá nhỏ, ghe hỏng | Thấp | Đường mòn ra lộ |
| Rừng lau | Lau cao quá đầu, lạch nước hẹp | Vừa; drone ảnh nhiệt soi được | Lạch cho thuyền nhỏ |
| Làng bè | Nhà nổi, cầu ván, gầm sàn | Vừa; ván kêu cót két, chó sủa | Nhảy nước, bơi dưới gầm |
| Chân đập | Cá to nhất, đèn pha, tháp camera | Cao nhất | Ống cống, cầu thang |
| Đảo giữa hồ | Cá hiếm, chòi hoang | Dễ bị vây | Chỉ có thuyền (mở ở 7.2) |

- **Bốn lối thoát:** xe máy giấu, đường mòn ra lộ, ống cống, và thuyền người quen (7.2). Mỗi chuyến có một lối bị canh, nhìn từ xa thấy được.
- **Ít nhất 20 chỗ nấp**, để từ chỗ câu nào cũng có một chỗ trong khoảng 40 m, và mỗi khu có ít nhất hai đường ra.
- **Bản đồ giấy** trên phím M: hiện khu, lối thoát, hố giấu cá. Không hiện vị trí bảo vệ.

**Phần kỹ thuật**

- Chia địa hình thành ô 64 m với ba mức chi tiết. Lưới hiện tại càng xa càng thưa, cách 300 m thì mỗi ô khoảng 7 m, đi ra đó chân sẽ lún hoặc lơ lửng.
- Cỏ và bụi chỉ dựng quanh người chơi; ra xa dùng cây đơn giản.
- Vật cản xếp theo ô lưới. Hiện mỗi lần kiểm tra tầm nhìn phải dò toàn bộ vật cản, map lớn sẽ khựng.
- Sửa ở `terrain.ts`, `worldBuilder.ts`, `plants.ts`; thêm `world/zones.ts`.

## 5. Bảo vệ, drone, chỗ nấp

### Năm trạng thái, nhìn dáng và nghe tiếng là biết

| Trạng thái | Bảo vệ làm gì | Dấu hiệu |
|---|---|---|
| Đi tuần | Đi tuyến dài 150–250 m, có lúc dừng hút thuốc, đổi ca | Đi chậm, huýt sáo |
| Nghi ngờ | Dừng, nhìn, rồi đi tới xem | "Ai đó?", đèn quét lại |
| Truy đuổi | Chạy theo, gọi bộ đàm, người khác **chặn đầu** | Thổi còi, hô lớn |
| Lục soát | Tới chỗ thấy cuối, chia nhau soát 3–5 điểm gần đó trong 30–60 giây | Vạch lau, soi gầm, gọi dụ |
| Cảnh giác | Về tuyến nhưng nhìn kỹ hơn trong 2 phút | Đi nhanh, đèn luôn bật |

- **Số lượng:** 6 người chia theo khu, thường chỉ 1–3 người ở gần. Nhìn xa 35 m ban ngày, 20 m ban đêm.
- **Tốc độ:** lúc nước rút họ chạy 6,6 m/s, nhanh hơn mình một chút, nhưng cũng biết mệt. Chạy thẳng sẽ bị tóm; phải rẽ, nhảy, chui, hoặc vứt cá.
- **Công bằng:** mất 0,5–2,5 giây mới nhận ra mình, tuỳ khoảng cách. Bộ đàm trễ 3 giây. Họ chỉ biết điều đã thấy hoặc nghe, **không được đọc trộm vị trí người chơi**.
- **Tiếng ồn** khởi điểm: mồi chạm nước 6 m, ván cót két 10 m, cá quẫy 12 m, cá lớn nhảy 18 m.

### Drone

- Bay theo sông ở độ cao khoảng 18 m, quầng rọi rộng 14 m. Nghe tiếng vo ve trước khi thấy khoảng 5 giây.
- Thấy mình thì đứng lại, rọi đèn, gọi loa kiểu *"Bạn đang câu trái phép, thu cần và rời khỏi đây"*, và gửi vị trí cho bảo vệ mỗi 3 giây.
- **Ảnh nhiệt ban đêm:** thấy người trong lau và bụi thưa. Không thấy khi có mái che, trong ống cống, dưới tán dày, hoặc khi ngụp dưới nước. Đây là luật chơi, không phải mô phỏng chính xác.
- **Điểm yếu:** pin khoảng 90 giây mỗi lượt, gió mạnh hoặc mưa thì phải về. Không có súng, không bắn rơi drone.

### Chỗ nấp, mỗi loại có điểm yếu riêng

| Chỗ nấp | Tránh được | Bị lộ khi |
|---|---|---|
| Lau, bụi | Người, đèn pin | Drone ảnh nhiệt; động đậy khi có người gần |
| Ngụp nước | Cả ba | Hết hơi sau khoảng 20 giây; bọt nước |
| Gầm nhà bè, ống cống | Drone | Bị soi khi lục soát |
| Sau thuyền úp, tường | Tầm nhìn từ một phía | Bị vòng ra sau |

Khi nấp, máy quay hạ thấp, nghe tiếng thở và nhịp tim. Người lục soát tới sát thì giữ phím để nín thở. Nếu **đang bị nhìn thấy mà chui vào** thì sẽ bị lôi ra; phải cắt tầm nhìn trước.

### Đồ và chiêu khi chạy

- **Vứt bao cá:** nhẹ người, chạy nhanh thêm khoảng 10%, và có thể khiến một bảo vệ dừng lại.
- **Hố giấu cá:** ba hố mỗi map. Cá giấu còn đó tới chuyến sau, nhưng có khả năng bị tìm ra nếu khu đó vừa bị lục.
- **Ném đá** đánh lạc hướng, **trượt dốc**, **nhảy cầu ván**.
- **Phục ở xe:** nếu xe không giấu kỹ và vùng đang nóng, sẽ có người ngồi chờ. Tàn thuốc đỏ trong bụi là dấu hiệu để nhận ra.

### Độ nóng của vùng

| Mức | Có thêm |
|---|---|
| 0 | Người đi bộ |
| 1 | Drone bay theo giờ |
| 2 | Ca nô, một lối thoát bị canh |
| 3 | Truy quét: đủ mọi lực lượng, giá cá gấp đôi |

Bị thấy hoặc để lại dấu vết thì tăng; đổi hồ hoặc qua một đêm yên ổn thì giảm.

### Bị bắt

Bị túm thì có khoảng 1 giây để vùng ra, **mỗi chuyến một lần**. Hụt thì chọn:

- **Nộp phạt:** mất giỏ và 10% tiền, trong khoảng 300.000đ đến 2.000.000đ.
- **Bỏ hết cá để giật chạy:** không mất tiền, độ nóng tăng một mức.
- **Năn nỉ:** chỉ khi giỏ dưới 5 kg và chưa bị bắt trong đêm đó.

Cá trong hố và đồ nghề luôn được giữ. Không có đánh nhau với bảo vệ. Bỏ thưởng 150.000đ khi thoát; phần thưởng là giữ được giỏ cá.

## 6. Chỉ tiêu mỗi đêm và chế độ phạt

**Bối cảnh:** mình nợ một đầu nậu hư cấu. Mỗi đêm phải giao đủ một mức cá.

- **Một "ngày" là một đêm trong game**, từ 18:00 đến 6:00, khoảng 27 phút chơi, đủ cho 2–3 chuyến. Thoát giữa chừng thì lần sau chơi tiếp.
- **Không tính theo lịch thật:** hôm nào anh không mở game thì không bị phạt.
- **Chỉ tiêu:** 800.000đ tiền cá ở cấp 1, tăng dần tới 4.000.000đ. Theo giá hiện tại, 800.000đ tương đương ba con cỡ 5 kg.
- **Hai việc phụ mỗi đêm** lấy từ bộ nhiệm vụ cũ, làm thì có thưởng, bỏ thì không sao.

| Hụt chỉ tiêu | Hậu quả |
|---|---|
| Đêm thứ nhất | Phần thiếu cộng 20% vào nợ |
| Hai đêm liền | Bị giữ bộ cần xịn nhất tới khi trả đủ; vẫn còn cần thường |
| Ba đêm liền | Vào **chế độ phạt** |

**Chế độ phạt là một màn chơi riêng, 5–8 phút, chọn một trong hai:**

- **Lao động công ích:** nhặt rác, gỡ lưới ma dưới mắt bảo vệ. An toàn, xoá nợ, không có tiền. Đi đủ gần thì nghe lỏm được giờ đổi ca của chuyến sau.
- **Chuyến trả nợ:** một đêm ở độ nóng 3, đồ nghề cơ bản, phải mang ra một con cá chỉ định. Thắng thì xoá nợ và có thưởng; thua thì vẫn phải đi lao động.

**Lưới an toàn:** không bao giờ mất cấp, kỷ lục cá, bản đồ đã mở hay đồ đã mua. Đi hết màn lao động là chắc chắn sạch nợ, nên không ai bị kẹt. Có chế độ **câu thong thả** ban ngày, không chỉ tiêu, không phạt.

## 7. Thứ tự làm và điều kiện để đi tiếp

| Bản | Nội dung | Cỡ việc |
|---|---|---|
| **7.1** | Trị An rộng, bảo vệ mới, drone, chỗ nấp, lối thoát, hố giấu, bị bắt. **Rồi dừng cho anh chơi** | Rất lớn |
| 7.2 | Ca nô tuần tra, thuyền của mình, đảo, đủ bốn mức độ nóng | Lớn |
| 7.3 | Chỉ tiêu đêm, nợ, hai màn phạt | Vừa |
| 7.4 | Nhân ra các bản đồ khác | Lớn |
| Sau đó | Chiêu riêng từng kiểu cá, mưa bão, nhân vật, cá trùm theo plan cũ | |

Trong 7.1, độ nóng chỉ có mức 0 và 1. Ở 7.4, map biển khơi và map sàn hẹp vẫn nhỏ; mỗi nơi dùng kiểu trốn riêng, không ép thành rượt bộ.

**Thứ tự trong 7.1:** mở map và đo khung hình → bảo vệ và lục soát → chỗ nấp → drone → lối thoát, hố giấu, bị bắt → bot thử và chỉnh số. Nếu bước đầu không giữ được 60 FPS thì em giảm kích thước map trước khi làm tiếp.

**7.1 xong khi:**

1. Ở Trị An, 95% số hình vẽ trong 16,7 ms trên GTX 970M, đo ở cả năm khu và lúc đang bị đuổi có drone. Bản 7.0 đang ở 15,4 ms, **chỉ dư khoảng 1,3 ms**.
2. Bot chỉ chạy thẳng bị bắt ít nhất 70% số lần. Bot biết cắt tầm nhìn rồi nấp thoát được ít nhất 60%.
3. Trung vị một lần bị đuổi nằm trong 45–120 giây.
4. Bài kiểm tra chứng minh bảo vệ không biết vị trí mình khi không thấy và không nghe.
5. Từ mọi chỗ câu đều đi tới được ít nhất hai lối thoát; không bảo vệ nào kẹt quá 5 giây.
6. File lưu của bản 7.0 mở được, không mất gì.
7. Anh bị đuổi vài lần, kể lại được mình thoát hoặc bị bắt vì sao, và muốn chơi thêm chuyến nữa.

**Giữ khung hình:** số đèn thật cố định ở 2, đèn drone và ca nô dùng chùm sáng giả. Chỉ những bảo vệ ở gần mới chạy hoạt ảnh đầy đủ. Drone em dựng bằng code, khỏi cần tải model.

**Rủi ro chính**

| Rủi ro | Cách giữ |
|---|---|
| Map rộng mà trống | Dồn nội dung vào năm khu; mỗi 40 m phải có thứ để làm hoặc để nấp |
| Bảo vệ kẹt trong map phức tạp | Đi theo mạng điểm nối đặt sẵn, thử tự động từng tuyến |
| Bị bắt nhiều nên nản | Giữ cá trong hố; bắt trượt hai chuyến liền thì bảo vệ nhận ra mình chậm hơn |
| Phạt làm người chơi bỏ game | Không phạt theo lịch thật, luôn có đường sạch nợ. Em **không đọc được** hai nghiên cứu về nhiệm vụ hằng ngày và tâm lý sợ mất, nên phần này là phán đoán, phải thử |
| Model ca nô | Máy có file `motorboat.glb` nhưng không thấy trong sổ giấy phép; phải tìm nguồn hoặc thay trước 7.2 |

## 8. Bốn việc cần anh quyết

| # | Câu hỏi | Em khuyên |
|---|---|---|
| 1 | Làm 7.1 ở riêng Trị An rồi dừng cho anh chơi? | **Có** |
| 2 | Cá chỉ bán được khi ra tới lối thoát, bỏ bán ngay bằng phím B? | **Có.** Không có luật này thì bị đuổi mất hết căng thẳng |
| 3 | "Ngày" tính theo đêm trong game hay theo lịch thật? | **Đêm trong game**, để bận không chơi thì không bị phạt |
| 4 | Mức phạt như mục 6 là vừa, hay anh muốn nặng hơn? | **Giữ như mục 6** cho bản đầu, chơi thử rồi tăng |

Để bắt đầu 7.1, em chỉ cần câu 1 và 2.
