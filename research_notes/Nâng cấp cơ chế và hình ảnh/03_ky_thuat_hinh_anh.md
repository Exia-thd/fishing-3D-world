# Kỹ thuật hình ảnh cho cảnh hồ/biển ngoài trời, Three.js 0.172 WebGL2, GTX 970M 1480x900, 60 FPS

Quy ước: **Cited Findings** = có nguồn (URL, hoặc file trong repo ghi `[CODE]`). **Inferences** = suy luận của người nghiên cứu. **[ƯỚC]** = số ms ước lượng cho 970M, CHƯA đo; phải đo lại bằng GPU timer trước khi quyết. Không chạy game khi làm ghi chú này.

## Xếp hạng tổng: nên làm gì trước, theo lợi ích hình ảnh so với chi phí và rủi ro?

### Takeaway
Cảnh nặng nhất (67–72 FPS, tức khoảng 14–15 ms) chỉ còn khoảng 2–3 ms. Vì vậy: (1) sửa ánh sáng môi trường, sương và tone map, gần như miễn phí; (2) cắt tam giác thừa, trong đó có một file đá 54.122 tam giác đáng ra là 5.000; (3) rồi mới dựng một chuỗi hậu kỳ gọn: AO nửa độ phân giải, bloom, color grade, SMAA.

### Cited Findings
- Cảnh Trị An: 67–72 FPS, 676 draw call, 2,6 triệu tam giác; Hạ Long 60 FPS / 404 / 1,7 triệu — [CODE/ĐO] `00_khao_sat_game_hien_tai.md`
- Chi phí đã công bố của từng hiệu ứng nằm ở phần cuối (bảng GPU cũ), kèm URL.

### Inferences
Bảng dưới là đánh giá của người nghiên cứu, dựa trên nguồn ở các phần sau. "Lợi" thang 5.

| # | Kỹ thuật | Lợi | Chi phí 970M | Rủi ro | Thư viện / giấy phép |
|---|---|---|---|---|---|
| 1 | Sửa ambient: nửa dưới của env map đang sáng như chân trời; hạ env, bỏ cộng trùng với HemisphereLight | 5 | ~0 | Thấp, phải chỉnh lại 12 vùng | tự viết |
| 2 | Sương tách extinction/inscatter + sương theo độ cao tích phân; bớt haze gần | 5 | <0,2 ms [ƯỚC] | Thấp | công thức của IQ |
| 3 | Giảm lưới: boulder_01 54k→3–5k, thân cây xa, LOD cỏ, phản chiếu rút gọn | 1 (nhưng mở ngân sách) | TIẾT KIỆM, có lẽ vài ms [ƯỚC] | Thấp | meshoptimizer (đã có trong repo) |
| 4 | Grading + tone map trong một pass cuối, LUT hoặc vài tham số theo vùng/giờ | 4 | 0,1–0,3 ms [ƯỚC] | Thấp | postprocessing 6.39.6, Zlib |
| 5 | Mép nước mềm + bọt ven bờ theo độ sâu, dải bờ ướt rộng hơn | 4 | 0,1–0,4 ms [ƯỚC] | Thấp | tự viết |
| 6 | Lá xuyên sáng (translucency) + gió hai tầng | 4 | 0,1–0,4 ms [ƯỚC] | Thấp, vá thêm vào shader lá sẵn có | tự viết |
| 7 | AO nửa độ phân giải (N8AO) | 4 | 1–3 ms [ƯỚC, tin cậy thấp] | Vừa: thứ tự với nước và MSAA | n8ao 2.1.2, CC0 |
| 8 | Bloom mip, nửa độ phân giải | 3 (hoàng hôn, đêm cảng: 4–5) | 0,4–0,9 ms [ƯỚC] | Thấp | postprocessing |
| 9 | Gợn sóng tương tác quanh mồi/cá (mô phỏng heightfield 256²) | 4 (gắn thẳng với gameplay) | 0,1–0,3 ms [ƯỚC] | Vừa | tham khảo webgl-water, MIT |
| 10 | Khúc xạ màn hình cho nước | 3–4 | 0,3–0,8 ms [ƯỚC] | Vừa: phải tách pass đục/nước | tự viết |
| 11 | Mưa: vệt instanced + gợn mưa + bề mặt ướt + chớp | 4 khi có bão | 0,5–1,5 ms [ƯỚC] | Vừa | tự viết |
| 12 | Trộn đất theo độ cao (height blend) | 3 | ~0–0,2 ms [ƯỚC] | Thấp, cần kênh height | tự viết |
| 13 | God ray màn hình kiểu GPU Gems 3, chỉ bật khi mặt trời thấp và trong khung | 3 | 0,3–0,7 ms [ƯỚC] | Thấp | postprocessing có sẵn |
| 14 | Impostor cho rừng xa | 2 | Tiết kiệm thêm | Vừa–cao | octahedral-impostor, MIT |
| 15 | DOF chỉ ở màn khoe cá/màn mở đầu | 3 tại chỗ | 1–2 ms [ƯỚC], ngoài gameplay | Thấp | postprocessing |
| — | KHÔNG làm: SSR toàn màn, FFT ocean, volumetric raymarch thường trực, chuyển WebGPU | | | | |

Gói đề nghị cho cảnh nặng, sau khi làm #3: #1+2+4+5+6 (dưới ~1,3 ms), rồi #7 và #8 nếu số đo cho phép. Mỗi mục có công tắc và mức chất lượng riêng; game đã có `tuneResolution()` làm lưới an toàn (`src/main.ts`).

### Gaps
- Không có số đo tách theo pass (shadow / reflection / main / transparent). Nên thêm `EXT_disjoint_timer_query_webgl2` nếu máy hỗ trợ trước khi chọn #7.

## Hậu kỳ: dùng thư viện nào, AO, khử răng cưa, bloom, LUT, god ray, DOF và tone mapper nào?

### Takeaway
Chọn pmndrs `postprocessing` 6.39.6 + `n8ao` 2.1.2 (đều hợp three 0.172) với SMAA. Không xây trên GTAOPass/SSRPass của three vì r188 đã xoá chúng. AgX cộng một bước grading là điểm khởi đầu tốt cho cảnh tự nhiên; ACES vẫn là phương án giữ nguyên hợp lệ.

### Cited Findings
**Thư viện**
- `postprocessing` 6.39.6: giấy phép Zlib, peer `three >= 0.168.0 < 0.188.0` — [package.json](https://cdn.jsdelivr.net/npm/postprocessing@6.39.6/package.json)
- `EffectPass` tự gộp nhiều hiệu ứng để giảm số lần vẽ; mọi pass toàn màn dùng một tam giác duy nhất — [README](https://cdn.jsdelivr.net/npm/postprocessing@6.39.6/README.md)
- README khuyên: tạo renderer với `antialias:false, stencil:false, depth:false`; renderer để `NoToneMapping`, thêm `ToneMappingEffect` ở cuối; dùng `HalfFloatType` để tránh banding — [README](https://cdn.jsdelivr.net/npm/postprocessing@6.39.6/README.md)
- Có sẵn bloom, LUT, DOF, god rays, vignette, SMAA (Antialiasing), SSAO, tone mapping — [README](https://cdn.jsdelivr.net/npm/postprocessing@6.39.6/README.md)
- Hạn chế v6 do chính tác giả nêu: composer tạo hai render target và MSAA áp lên cả hai; hỗ trợ DepthTexture còn hạn chế — [issue #419](https://github.com/pmndrs/postprocessing/issues/419)
- three r188 xoá `GTAOPass`, `SAOPass`, `SSAOPass`, `SSRPass`, `ReflectorForSSRPass`, `TAARenderPass`; r182 bỏ dần `PCFSoftShadowMap` trên WebGLRenderer — [Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- three 0.172 trong repo vẫn có đủ các pass này — [CODE] `node_modules/three/examples/jsm/postprocessing`

**AO**
- `n8ao` 2.1.2, CC0-1.0, peer `three >=0.137`, `postprocessing >=6.30.0` — [npm registry](https://registry.npmjs.org/n8ao/latest)
- README: khuyên three r161+; có `N8AOPostPass` cho pmndrs, đặt sau `RenderPass`; `halfRes` thường nhanh hơn 2–4 lần, đổi lấy chi tiết nhỏ và độ ổn định theo thời gian; không có WebGPU — [README](https://raw.githubusercontent.com/N8python/n8ao/master/README.md)
- README: khử răng cưa phần cứng không chạy đúng với AO, nên dùng SMAA. Vật trong suốt không ghi depth không gây che khuất; chế độ `transparencyAware` vẽ mọi vật trong suốt hai lần và tự bật khi có vật trong suốt — [README](https://raw.githubusercontent.com/N8python/n8ao/master/README.md)
- Mức mẫu: Performance 8 AO/4 denoise, Low 16/4, Medium 16/8, High 64/8 — [README](https://raw.githubusercontent.com/N8python/n8ao/master/README.md)
- Benchmark công bố duy nhất: Apple M5 Max, 1080p, Medium khoảng 0,7–0,8 ms — [README](https://raw.githubusercontent.com/N8python/n8ao/master/README.md). KHÔNG quy đổi trực tiếp sang 970M được.

**Khử răng cưa**
- SMAA 1x: 1,02 ms; MSAA 2x/4x/8x thêm 1,57/2,3/4,3 ms; 1080p, GeForce GTX 470 — [bài SMAA](https://www.iryoku.com/smaa/downloads/SMAA-Enhanced-Subpixel-Morphological-Antialiasing.pdf)
- Mã SMAA cho phép dùng và phân phối tự do — [LICENSE](https://raw.githubusercontent.com/iryoku/smaa/master/LICENSE.txt)
- Alpha-to-coverage cần MSAA, với 4x chỉ có 5 mức độ mờ — [Wikipedia](https://en.wikipedia.org/wiki/Alpha_to_coverage)
- three 0.172 đã làm sắc alpha khi bật `alphaToCoverage` (`smoothstep(alphaTest, alphaTest + fwidth(a), a)`) — [CODE] `node_modules/three/src/renderers/shaders/ShaderChunk/alphatest_fragment.glsl.js`

**Tone mapping và màu**
- Don McCurdy: AgX cố ý có tương phản mặc định thấp, là điểm khởi đầu tốt hơn cho color grading; tương phản/bão hoà nên nằm ở bước grading riêng — [three.js forum](https://discourse.threejs.org/t/tone-mapping-overview/75204)
- AgX "Punchy" từng được đề xuất cho three nhưng PR đóng mà không merge — [PR 27618](https://github.com/mrdoob/three.js/pull/27618). Trong 0.172 bước `agxLook` cũng bị comment — [CODE] `tonemapping_pars_fragment.glsl.js`
- Khronos Neutral nhắm giữ đúng màu gốc vật liệu — [modelviewer.dev](https://modelviewer.dev/examples/tone-mapping)

**God ray, blur**
- God ray màn hình: lấy mẫu dọc tia về phía mặt trời, có `density/weight/decay/exposure`; chạy được ở độ phân giải thấp; nhấp nháy khi vật che cắt mép màn hình, cần mờ dần khi nhìn vuông góc với mặt trời — [GPU Gems 3 ch.13](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process)
- `three-good-godrays` 0.12.2: raymarch qua shadow map, cần pmndrs, three `<0.188` — [repo](https://github.com/Ameobea/three-good-godrays); giấy phép dạng zlib cho phép thương mại — [LICENSE](https://raw.githubusercontent.com/Ameobea/three-good-godrays/main/LICENSE)
- Kawase tốn ít hơn Gaussian tối ưu 1,5–3 lần; Gaussian ở buffer 1/2 và 1/4 lần lượt 0,5 và 0,17 ms tại 2560x1600 trên R9-290X — [Intel](https://intel.com/content/www/us/en/developer/articles/technical/an-investigation-of-fast-real-time-gpu-based-image-blur-algorithms.html)

### Inferences
- **Vì sao pmndrs thay vì EffectComposer của three:** gộp bloom + god ray + LUT + tone map + vignette vào một pass, trong khi three chạy mỗi hiệu ứng một pass toàn màn. Băng thông 970M (~120 GB/s) khiến số lần đọc/ghi HalfFloat toàn màn trở nên quan trọng. Ghim đúng phiên bản và giữ three < 0.188.
- **Thứ tự pass đề nghị:** bóng → phản chiếu → cảnh đục (HalfFloat + depth texture) → AO → copy màu/depth → nước và hạt trong suốt → bloom/god ray → grade + tone map → SMAA. AO phải xong TRƯỚC nước: nước `depthWrite:false`, nên AO sau nước sẽ in bóng của đáy hồ lên mặt nước, còn `transparencyAware` thì vẽ nước hai lần.
- AO nhân lên màu đã có sương sẽ làm bẩn vật ở xa. Cần cho AO mờ dần theo khoảng cách (khoảng 40–80 m) hoặc theo hệ số sương.
- **Tone map khi dùng composer:** three chỉ áp tone map khi vẽ thẳng ra canvas ([CODE] `WebGLPrograms.js` dòng 165–171). Các shader nước/trời có `#include <tonemapping_fragment>` sẽ tự ra tuyến tính trong render target, không phải sửa.
- **SMAA hay MSAA:** mặc định SMAA vì AO và khúc xạ cần depth đơn mẫu. Đánh đổi: lá alpha-test có thể lấp lánh hơn. Phải so A/B với phương án MSAA 2–4x + `alphaToCoverage`, không AO màn hình.
- **Tone mapper:** thử AgX + grading tăng tương phản/bão hoà; nếu chỉ thay ACES bằng AgX trần thì cảnh đang nhạt sẽ còn nhạt hơn. Neutral hợp ảnh sản phẩm hơn cảnh HDR có mặt trời/hoàng hôn.
- **LUT:** một LUT 32³ mỗi tâm trạng (trưa, hoàng hôn, đêm, bão), nội suy hai LUT; giá gần như cố định.
- **DOF:** chỉ ở màn khoe cá và màn mở đầu.
- `renderer.setPixelRatio(min(dpr, 1.5))` ([CODE] `main.ts`): Windows đặt scale 125–150% thì số pixel tăng 1,56–2,25 lần, mọi ước lượng hậu kỳ tăng theo. Nên cho hậu kỳ một trần pixel riêng.

### Gaps
- Không tìm thấy benchmark so trực tiếp pmndrs với EffectComposer của three, hay N8AO trên GPU Maxwell.
- Không mở được bài gốc của Ben Golus về alpha-to-coverage (403).

## Nước: sóng, hấp thụ, khúc xạ, phản chiếu, bọt bờ, lấp lánh, gợn mưa, gợn tương tác?

### Takeaway
Giữ phản chiếu phẳng và nâng sóng sin lên Gerstner 4–6 sóng; đầu tư vào mép nước mềm, khúc xạ màn hình và gợn tương tác. FFT và SSR không đáng tiền cho hồ yên và camera thấp trên 970M.

### Cited Findings
- Nước hiện tại: 3 sóng sin, normal map lăn tăn 3 tầng, độ sâu lấy từ lưới 1 m, phản chiếu phẳng 0,42x mỗi chiều, độ mờ mép chỉ `smoothstep(0, 0.035, depth)` — [CODE] `src/world/water.ts`
- Hấp thụ theo bước sóng, tán xạ và caustic ĐÃ được áp cho mọi vật dưới nước qua `opaque_fragment` — [CODE] `src/world/atmosphere.ts` (`FOG_APPLY`)
- Khúc xạ màn hình: lệch UV theo normal, nhân với chênh lệch depth đã kẹp để tắt dần ở mép; nếu mẫu lệch rơi vào vật trước mặt nước thì quay về UV gốc; bám tâm texel để hết viền — [Catlike Coding](https://catlikecoding.com/unity/tutorials/flow/looking-through-water/) (trang không ghi giấy phép code: chỉ học ý tưởng, tự viết)
- Crest dùng độ sâu đáy để giảm sóng lớn ở chỗ cạn, sinh bọt gần bờ và tô màu nước nông; bọt theo ngưỡng độ sâu nên bề rộng dải bọt đổi theo độ dốc bờ — [tài liệu Crest](https://crest.readthedocs.io/en/4.9/user/ocean-simulation.html)
- Gợn mưa thủ tục (Lagarde): texture vòng tròn (R = khoảng cách tâm, GB = hướng, A = lệch thời gian), 4 lớp bật dần theo cường độ mưa; sinh texture 256² mất ~0,14–0,15 ms trên PS3/Xbox 360 — [Water drop 2b](https://seblagarde.wordpress.com/2013/01/03/water-drop-2b-dynamic-rain-and-its-effects/)
- SSR trên Xbox One trong AC4: khoảng 1–2 ms cả chuỗi — [Wronski GDC14](https://bartwronski.com/wp-content/uploads/2014/03/ac4_gdc.pdf)

**Nguồn tham khảo mã mở**

| Dự án | Giấy phép | Dùng được gì |
|---|---|---|
| [WaterThreeJS](https://gitee.com/theyn/WaterThreeJS) | MIT (theo trang Gitee; đây là bản fork, nên kiểm lại bản gốc) | three + WebGL2: Gerstner, Beer–Lambert, bọt bờ, glint, god ray dưới nước, Snell. Nhắm GPU desktop, không công bố số đo |
| [webgl-water](https://raw.githubusercontent.com/evanw/webgl-water/master/main.js) | MIT (ghi ở đầu file) | Mô phỏng gợn heightfield, caustic |
| [tuxalin/water-shader](https://github.com/tuxalin/water-shader) | [MIT](https://raw.githubusercontent.com/tuxalin/water-shader/master/LICENSE) | Bọt bờ, tắt màu theo độ sâu; HLSL/GLSL, phải port |

### Inferences
- **Mép cắt cứng ven bờ** có hai nguyên nhân khả dĩ: dải mờ chỉ 3,5 cm độ sâu; và độ sâu lấy từ lưới 1 m trong khi lưới đất gần người chơi có bước khác (~0,7 m), nên đường bờ của hai bên lệch nhau. Cách rẻ: nới dải mờ lên 0,15–0,3 m, làm nhiễu ngưỡng bằng noise, giảm phản chiếu khi độ sâu < 0,3 m. Khi có depth texture thì dùng độ dày nước thật theo pixel.
- **Bọt:** thay `line` hình sin đều bằng 2–3 dải bọt chạy vào bờ theo pha `depth - t`, cắt bằng noise và mờ khi rút; hạ độ trắng tối đa, giảm tỉ lệ ô để bớt dạng "lưới".
- **Khúc xạ:** màu dưới nước đã bị hấp thụ sẵn trong vật liệu, nên shader nước chỉ được LỆCH UV, không nhân Beer–Lambert lần nữa. Lợi ích chính là đáy và cá lung linh, tức cảm giác "có nước".
- **Phản chiếu:** SSR thiếu mất phần ngoài màn hình (đồi, trời phía trên), đúng thứ mặt hồ cần nhất; giữ phẳng. Tối ưu: chỉ vẽ địa hình thô, cây xa, nhà và bảo vệ; bỏ vật chìm hẳn dưới nước; cân nhắc cập nhật cách khung khi camera gần đứng yên. Làm mờ theo chiều dọc và theo khoảng cách để bớt giống gương.
- **Gerstner:** 4–6 sóng trong vertex shader, giảm biên độ theo độ sâu. `waveAt()` ở CPU phải khớp công thức vì phao và mồi dùng nó; Gerstner dịch ngang nên cần lặp 2–3 bước để tìm độ cao tại (x,z). Rẻ hơn: giữ sin nhưng làm nhọn đỉnh, không dịch ngang.
- **Lấp lánh:** đang có `pow(nh,900)`. Thêm glint thưa: ngưỡng noise tần số cao theo ô thế giới, chỉ trong vệt mặt trời, rồi để bloom lo phần toả.
- **Gợn tương tác:** một cặp render target 256² HalfFloat phủ ~24x24 m quanh mồi, 1 pass mô phỏng mỗi khung; bơm lực từ mồi, dây, cá theo mồi, cá quẫy, giọt nước. Đọc trong shader nước làm normal phụ. Đây là chỗ hình ảnh giúp gameplay nhất: cho thấy vệt cá bám mồi mà không cần UI. Bản rẻ hơn nữa: mảng 16 vòng tròn giải tích trong uniform.

### Gaps
- Không có số ms công bố cho các shader nước three.js nêu trên.
- Mảng màu cyan/đỏ ở rạn san hô chưa được chẩn đoán; cần xem trực tiếp trong game.

## Sương và ánh sáng: sửa cảnh nhạt, sương độ cao, aerial perspective, tia nắng, hoàng hôn?

### Takeaway
Sương không phải thủ phạm duy nhất. Theo code, sương chỉ phủ khoảng 12–19% ở 100 m với các vùng ẩm; phần nhạt còn lại nhiều khả năng do ánh sáng môi trường quá mạnh và sáng cả từ dưới lên. Sửa ambient trước, sương sau.

### Cited Findings
- `FOG_D = haze * 0.5 * (1 + cloud*0.7)`; haze: SEAsiaMekong 0,0026, AmazonCongo 0,0042, UrbanHarbor 0,0036 — [CODE] `atmosphere.ts`, `worldBuilder.ts` dòng 26–37
- Sương là một hệ số trộn chung về `hazeColor`; phần độ cao chỉ xét độ cao của điểm đích, không tích phân dọc tia — [CODE] `FOG_APPLY`
- `environmentIntensity = 1.05` cộng với HemisphereLight 0,85 (thêm tới 0,45 ban đêm và 0,7 lúc nắng thấp) — [CODE] `Atmosphere.update`
- Env map nướng từ `skyColor`, trong đó `h = max(d.y, 0)`: mọi hướng nhìn XUỐNG đều trả về màu chân trời — [CODE] `SKY_GLSL`
- Công thức sương tốt hơn (Inigo Quilez): tách `pixel*(1-ext) + fog*ins`, tới 6 hệ số RGB; sương độ cao có nghiệm kín `(a/b)*exp(-ro.y*b)*(1-exp(-t*rd.y*b))/rd.y`; màu sương ngả vàng về phía mặt trời — [iquilezles.org](https://iquilezles.org/articles/fog/)
- Volumetric fog bằng froxel trong AC4: tổng 1,1 ms trên Xbox One, dùng compute shader — [Wronski GDC14](https://bartwronski.com/wp-content/uploads/2014/03/ac4_gdc.pdf)

### Inferences
- Tính từ công thức (không mây): SEAsia 12% sương ở 100 m, 32% ở 300 m; Amazon 19% và 47%. Mây 50% tăng mật độ thêm 35%.
- **Sửa ambient:** (a) trong `skyScene`, tô nửa dưới bằng albedo đất/nước tối của vùng thay vì màu chân trời; (b) bỏ hoặc giảm mạnh HemisphereLight ban ngày vì env đã chứa trời; (c) thử env 0,5–0,7, giữ mặt trời; (d) chỉnh lại exposure. Bóng râm sẽ có hướng, gầm cây tối, cảnh có khối. Chi phí 0 ms.
- **Sương mới:** hệ số RGB riêng (xanh tán xạ nhiều hơn, đỏ giữ lâu hơn) cho đồi xa ngả xanh thay vì xám; khoảng 15–25 m đầu gần như không sương; dải sương thấp sát mặt nước buổi sớm bằng thành phần độ cao có `b` lớn. Khi `rd.y` gần 0 phải dùng nhánh giới hạn `a*exp(-ro.y*b)*t`.
- Có đúng MỘT chỗ sửa (`FOG_APPLY`) cho mọi vật liệu, nhưng `water.ts` tự tính sương riêng (`1-exp(-dist*FOG_D)`), nên phải đổi đồng thời, nếu không chân trời sẽ có vết nối.
- **Hoàng hôn:** hạ ambient thêm, để bóng ngả xanh và nắng ngả cam (grading tách shadow/highlight), tăng `GLOW` quanh mặt trời thay vì tăng haze đều.
- **Tia nắng:** god ray màn hình là đủ. `three-good-godrays` chỉ thấy bóng trong ±34 m của shadow camera hiện tại, hợp tia xuyên tán lá gần, và đắt hơn. Có thể giả bằng vài tấm quad additive ở rừng/dưới nước.
- **Bóng tiếp xúc cho cây xa hơn 34 m:** đốm tối vẽ sẵn vào màu đỉnh/lớp đất dưới gốc cây, 0 ms.

### Gaps
- Tỉ lệ đóng góp ambient so với sương là suy từ code. Kiểm nhanh: chụp cùng góc với `environmentIntensity = 0` rồi với `FOG_D = 0`.

## Cây cỏ và địa hình: gió, xuyên sáng, impostor, LOD, gom lệnh vẽ, trộn đất; cắt 2,6 triệu tam giác và 676 draw call ở đâu trước?

### Takeaway
Cắt `boulder_01.glb` (54.122 tam giác, mục tiêu trong script là 5.000), thân cây rừng xa và cỏ xa trước; gom đá/đạo cụ clone lẻ thành instanced. Chưa cần impostor hay thư viện mới.

### Cited Findings
**Đếm từ repo (đọc file và chạy `makeTree` ngoài game)**
- `public/assets/gpu/ph/boulder_01.glb`: 54.122 tam giác, 57.880 đỉnh; bản trong `dist` giống hệt. Script đặt đích 5.000 với `error: 0.05` — [CODE] `tools/assets/fetch-polyhaven.mjs` dòng 13, 36
- `boulder_01` nằm trong `rockKeys` của 8/12 vùng, và là `rockKeys[0]` (dùng cho đá chìm) ở cả 8 vùng đó — [CODE] `worldBuilder.ts` dòng 26–37, 773
- Đá đặt bằng `prop()` → `cloneProp()`: mỗi viên là mesh riêng, mặc định đổ bóng — [CODE] `worldBuilder.ts` 311, 758; `assetManager.ts` 79
- Tam giác mỗi cây xa (thân + lá): broad 240+60, rain 456+78, mangrove 504+60, palm 374+108, conifer 24+86. Cọ xa có thân nặng hơn cọ gần (374 so với 160) ở seed đã thử, do quả dừa là khối cầu đủ chi tiết — chạy `src/world/plants.ts`
- Mỗi loại cây xa tối đa 620 cây, ô 130 m, có vẽ trong phản chiếu — [CODE] `placePlants`
- Cỏ: 55 tam giác/bụi, tới 5.400 bụi (~297k), chỉ ở camera chính; lau 75 tam giác/bụi — [CODE] `worldBuilder.ts`, `plants.ts`
- Địa hình 230x230 ô = 105.800 tam giác, một mesh, vẽ lại cả trong phản chiếu — [CODE] `terrain.ts`

**Kỹ thuật**
- meshoptimizer trong repo đã có cờ `Permissive`, `simplifyWithAttributes`, `simplifySloppy` — [CODE] `node_modules/meshoptimizer/meshopt_simplifier.d.ts`
- `BatchedMesh`: gom nhiều hình khác nhau chung vật liệu; mặc định cắt khung nhìn và sắp xếp từng vật — [three docs](https://threejs.org/docs/pages/BatchedMesh.html). 0.172 dùng `WEBGL_multi_draw` — [CODE] `WebGLIndexedBufferRenderer.js`
- `@three.ez/instanced-mesh` 0.3.16, MIT, three >=0.159 — [npm](https://registry.npmjs.org/@three.ez/instanced-mesh/latest); có LOD theo instance, LOD riêng cho bóng, BVH để cắt khung nhìn — [repo](https://github.com/agargaro/instanced-mesh)
- `octahedral-impostor`: [MIT](https://raw.githubusercontent.com/agargaro/octahedral-impostor/main/LICENSE); demo 200.000 cây, lưới rút gọn từ 15–100, impostor từ 100 trở đi; tác giả nói còn phải làm thêm mới thật sự dùng được, chưa có crossfade — [forum](https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735)
- Gió Crysis: uốn chính theo độ cao + rung chi tiết điều khiển bằng màu đỉnh (R độ cứng mép, G lệch pha từng lá, B độ cứng lá, A là AO nướng sẵn); sóng tam giác thay sin — [GPU Gems 3 ch.16](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-16-vegetation-procedural-animation-and-shading-crysis)
- Xuyên sáng rẻ: `I_back = saturate(dot(V, -(L + N*δ)))^p * s` — [Alan Zucconi](https://www.alanzucconi.com/2017/08/30/fast-subsurface-scattering-1/), dựa trên [bài Frostbite](https://www.ea.com/frostbite/news/approximating-translucency-for-a-fast-cheap-and-convincing-subsurface-scattering-look)
- Trộn đất theo chiều cao texture cho chuyển tiếp tự nhiên hơn trộn alpha — [Wikipedia](https://en.wikipedia.org/wiki/Texture_splatting); cách làm: lấy chiều cao lớn nhất trừ một độ sâu làm ngưỡng rồi trộn phần vượt ngưỡng — [InnoGames](https://blog.innogames.com/?p=338)

### Inferences
- **Ước phần của đá:** vùng Mekong có 7 đá bờ (khoảng một nửa là boulder_01) và tới ~4 đá chìm; mỗi viên vẽ ở pass chính, có thể thêm phản chiếu và bóng. Riêng boulder_01 có thể chiếm cỡ 0,4–1 triệu tam giác ở cảnh nặng. Cần xác nhận bằng `renderer.info`.
- `simplify` dừng sớm có lẽ do đỉnh bị tách theo UV/normal (số đỉnh lớn hơn số tam giác). Thử `Permissive` hoặc `simplifyWithAttributes`, hoặc bake normal map từ bản gốc. Tạo thêm LOD ~800 tam giác cho xa và phản chiếu.
- **Thứ tự cắt đề nghị:**
  1. boulder_01 → 3–5k tam giác; không vẽ đá chìm trong phản chiếu.
  2. Cây xa: bỏ cành, thân 4 cạnh 1 đoạn, bỏ dừa → ~70–120 tam giác/cây thay vì 300–560. Rừng nhiệt đới hiện có trần ~816k tam giác trước khi cắt khung nhìn, nhân đôi khi tính phản chiếu.
  3. Cỏ: ngoài 15 m dùng bụi 4–5 lá, 1–2 đoạn, mỗi lá to hơn; mờ dần bằng co chiều cao ở 35–45 m. Ngân sách dư dùng để tăng mật độ quanh chân nhân vật.
  4. Phản chiếu: địa hình thô riêng (~64x64), bỏ bụi, đạo cụ nhỏ.
  5. Đạo cụ/đá: gom theo khoá thành InstancedMesh (hàm `scatterProp` có sẵn). Đây là phần giảm draw call lớn nhất; cây gần chia ô 34 m x biến thể x (thân+lá) là phần thứ hai, gom bằng BatchedMesh hoặc ô to hơn.
- Có thể đạt mục tiêu ~1–1,3 triệu tam giác và 300–400 draw call mà không thêm thư viện [ƯỚC].
- **Số tam giác chưa chắc là nút cổ chai.** 970M có thể đang nghẽn pixel (lá alpha-test, đất 4 lớp với tới ~16+ lần đọc texture, nước). Phép thử: hạ pixel ratio còn 0,5; FPS tăng mạnh thì nghẽn pixel và cần giảm overdraw trước.
- **Gió/xuyên sáng:** `foliageMaterial` đã có gió đơn; thêm rung lá tần số cao và gust noise chung với nước (`airNoise`), để gió chạy qua cỏ và mặt hồ cùng lúc. Xuyên sáng: nhân với màu lá ngả vàng và bóng đổ; `δ≈0,2–0,4, p≈4–8` là điểm bắt đầu gợi ý.
- `@three.ez/instanced-mesh` có nguy cơ đụng vào code `onBeforeCompile` đang đọc `instanceMatrix[3]`; chỉ xét khi cách tự làm không đủ.
- GPU grass sinh trong shader không cần: vài nghìn bụi instanced là nhỏ.

### Gaps
- Không đọc được công thức gốc của Mishkinis về height blend (403).
- Không có số tam giác/ms theo từng pass của game.

## Thời tiết: mưa, bão, bề mặt ướt, chớp, dải sương, đom đóm rẻ nhất làm sao?

### Takeaway
Cả bộ có thể dựng từ thứ đang có (uniform `AIR`, shader đất/nước, Points). Phần đắt duy nhất là tô chồng của vệt mưa, nên giới hạn số vệt, độ rộng và độ mờ.

### Cited Findings
- Lagarde, bộ mưa trên PS3/Xbox 360 ở 1280x720: tổng ~2,8 ms; vệt mưa hai pass ~1,7 ms; texture gợn 0,14–0,15 ms; bắn nước ~0,25–0,33 ms — [Water drop 2b](https://seblagarde.wordpress.com/2013/01/03/water-drop-2b-dynamic-rain-and-its-effects/)
- AC4 trên Xbox One: cập nhật tới 320k hạt <0,1 ms, nhưng VẼ hạt mưa 0,4–4,0 ms — [Wronski GDC14](https://bartwronski.com/wp-content/uploads/2014/03/ac4_gdc.pdf)
- Bề mặt ướt: `factor = lerp(1, 0.2, porosity)`; `diffuse *= lerp(1, factor, wet)`; `gloss = lerp(1, gloss, lerp(1, factor, 0.5*wet))`; vũng nước thì trộn normal về normal đỉnh; vũng khô chậm hơn chỗ khác — [Water drop 3b](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/)
- Mưa gắn chặt vào camera sẽ trôi theo người chơi; cách sửa là hộp hạt quanh camera và sinh lại khi ra ngoài — [GameDev.net](https://gamedev.net/forums/topic/654661-methods-for-drawing-rain/5149579/?page=2)
- Game đã có `cloudCover01`, gió, `ActiveStormFront` nhưng chưa vẽ gì — [CODE] `00_khao_sat_game_hien_tai.md`

### Inferences
- **Mưa:** 2.000–4.000 quad instanced trong hộp 20x12x20 m; vị trí tính trong vertex shader bằng `mod(seed + v*t - camPos, box)`, không cập nhật CPU. Nghiêng theo gió, alpha thấp, bật `NO_REFLECT_LAYER`. Ẩn dưới mái bằng cờ vùng đơn giản.
- **Gợn mưa trên nước:** 2–3 lớp vòng tròn giải tích, tắt sau ~40 m, thay bằng tăng độ nhám.
- **Ướt:** uniform `uWet` trong shader đất (đã có dải ướt ven bờ) và patch nhẹ cho đá/gỗ; tăng trong ~30 s, khô trong vài phút.
- **Chớp:** KHÔNG thêm đèn, vì đổi số đèn sẽ biên dịch lại shader. Nhân `HORIZON/ZENITH/GLOW` trong `AIR` và cường độ DirectionalLight theo đường 2–3 nhịp trong 0,25 s; tia sét là một quad additive; tiếng sấm trễ theo khoảng cách. Không nướng lại PMREM. Thêm tuỳ chọn giảm nhấp nháy cho người nhạy cảm ánh sáng.
- **Dải sương trên hồ:** 6–12 tấm billboard lớn với noise trôi, mờ khi gần camera và gần mặt nước; hoặc dùng luôn sương độ cao. Tấm lớn gây overdraw, giữ ít.
- **Đom đóm:** 60–150 Points, chuyển động và nhấp nháy trong vertex shader, HDR để bloom bắt; chi phí không đáng kể. Cùng cách cho phấn hoa, muỗi, lá rơi.
- **Bão là một tổ hợp trạng thái** (mây, sương, gió, sóng, bọt đầu sóng, mưa, LUT). Nên lái bằng MỘT biến `storm01` để mọi thứ đồng bộ và để gameplay đọc chung.

### Gaps
- Không có số đo mưa WebGL công bố trên GPU cùng lớp.

## WebGPURenderer/TSL cuối 2026 đã khác gì, có đáng chuyển không?

### Takeaway
Không chuyển. Tài liệu three vẫn khuyên WebGLRenderer cho ứng dụng thuần WebGL2, và mọi ShaderMaterial/`onBeforeCompile`/ShaderChunk của game phải viết lại, trong khi có báo cáo CPU chậm hơn ~2 lần ở cảnh nhiều mesh.

### Cited Findings
- Manual: WebGPURenderer còn ở trạng thái thử nghiệm dù đã trưởng thành nhiều; WebGLRenderer vẫn được bảo trì và là lựa chọn khuyên dùng cho ứng dụng thuần WebGL2, nhưng không có tính năng lớn mới — [three manual](https://threejs.org/manual/pages/webgpurenderer.html)
- `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile` và `EffectComposer` không được hỗ trợ; phải port sang node/TSL — [three manual](https://threejs.org/manual/pages/webgpurenderer.html)
- Người dùng đo r183, 4.000 mesh, RTX 4090 Laptop: CPU 4,5 ms (WebGL) so với 9,7 ms (WebGPU); khung đầu 32 so với 167 ms; bản `forceWebGL` còn chậm hơn (10,3 / 344 ms) — [forum, 05/2026](https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904). Một người đo, không phải benchmark chính thức
- r186–r188 (09–12/2026) có nhiều tối ưu: chia sẻ node build, compile pipeline song song, gộp lệnh BatchedMesh; r188 ra ngày 21/12/2026 — [GitHub releases](https://api.github.com/repos/mrdoob/three.js/releases?per_page=8)
- `PostProcessing` đổi tên thành `RenderPipeline` ở r183; API còn đổi liên tục — [Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)

### Inferences
- Phải viết lại: nước, trời, sương/hấp thụ/caustic trong ShaderChunk, đất, lá, cá bơi. Đó là gần như toàn bộ hình ảnh của game, đổi lại không có lợi hình ảnh trực tiếp trên 970M.
- **Cũng không nên nâng three trong đợt này.** 0.172 hợp với cả ba thư viện. Nâng lên r181+ đổi chất lượng PMREM, r182 đổi bóng mềm; nâng r188 làm `postprocessing` 6.39.6 và `three-good-godrays` 0.12.2 ra ngoài khoảng hỗ trợ.
- Xem lại khi cần compute thật (hàng trăm nghìn hạt, GPU culling) và nhắm GPU mới hơn.

### Gaps
- Số đo r183 có trước các tối ưu r186–r188; không tìm thấy phép đo lại trên r188.

## Chi phí GPU đã công bố cho phần cứng cũ tương tự là bao nhiêu?

### Takeaway
Có số tin được cho AO, SMAA/MSAA, volumetric fog, SSR và mưa trên GTX 470/580/680, PS4 và Xbox One. Không có số nào đo trên chính 970M hay trong WebGL.

### Cited Findings
| Hiệu ứng | Chi phí | Phần cứng, độ phân giải | Nguồn |
|---|---|---|---|
| SAO (AO + blur) | 0,81 ms / 1,59 ms | GTX 680, 1280x720 / 1920x1080 | [NVIDIA SAO](https://research.nvidia.com/sites/default/files/pubs/2012-06_Scalable-Ambient-Obscurance/McGuire12SAO.pdf) |
| SAO | 2,26 ms | GTX 580, 1080p | [NVIDIA SAO](https://research.nvidia.com/sites/default/files/pubs/2012-06_Scalable-Ambient-Obscurance/McGuire12SAO.pdf) |
| GTAO | 0,5 ms | PS4, 1080p | [Activision](https://www.iryoku.com/downloads/Practical-Realtime-Strategies-for-Accurate-Indirect-Occlusion.pdf) |
| SMAA 1x | 1,02 ms | GTX 470, 1080p | [SMAA](https://www.iryoku.com/smaa/downloads/SMAA-Enhanced-Subpixel-Morphological-Antialiasing.pdf) |
| MSAA 2x / 4x / 8x (phần thêm) | 1,57 / 2,3 / 4,3 ms | GTX 470, 1080p | như trên |
| Volumetric fog (froxel) | 1,1 ms | Xbox One | [Wronski](https://bartwronski.com/wp-content/uploads/2014/03/ac4_gdc.pdf) |
| SSR cả chuỗi | ~1–2 ms | Xbox One | như trên |
| Vẽ hạt mưa | 0,4–4,0 ms | Xbox One | như trên |
| Bộ mưa đầy đủ | ~2,8 ms | PS3 / Xbox 360, 720p | [Lagarde](https://seblagarde.wordpress.com/2013/01/03/water-drop-2b-dynamic-rain-and-its-effects/) |
| Gaussian blur buffer 1/2, 1/4 | 0,5 / 0,17 ms | R9-290X, 2560x1600 | [Intel](https://intel.com/content/www/us/en/developer/articles/technical/an-investigation-of-fast-real-time-gpu-based-image-blur-algorithms.html) |
| N8AO Medium | ~0,7–0,8 ms | Apple M5 Max, 1080p | [n8ao](https://raw.githubusercontent.com/N8python/n8ao/master/README.md) |

- GTX 970M: ~2,66 TFLOPS, 83 GTexel/s, 192-bit, ~120 GB/s; GTX 970 desktop: 3,92 TFLOPS, ~224 GB/s — [technical.city](https://technical.city/en/video/GeForce-GTX-970-vs-GeForce-GTX-970M)

### Inferences
- 1480x900 = 1,33 triệu pixel = 64% của 1080p.
- [ƯỚC] từ các số trên: SMAA 0,3–0,7 ms; AO kiểu SAO ~1,1–1,5 ms; bloom mip 0,4–0,9 ms; pass cuối 0,1–0,3 ms. N8AO half-res 1–3 ms là phỏng đoán theo số mẫu, tin cậy thấp.
- Tổng hậu kỳ đầy đủ [ƯỚC] ~2–4,5 ms. Vì vậy ở cảnh nặng, phải cắt lưới/overdraw trước. Bỏ MSAA của canvas khi chuyển sang SMAA sẽ trả lại một phần.
- Số trên console/PC gốc thường dùng compute, async hoặc API thấp; WebGL2 qua ANGLE không có compute, nên coi chúng là cận dưới.

### Gaps
- Không tìm thấy timing bloom, god ray, DOF, N8AO trên GTX 960/970/970M. Tìm kiếm chỉ ra chênh lệch FPS trong game, không tách được theo hiệu ứng.
- Mọi con số 970M ở đây phải thay bằng số đo thật trên máy.
