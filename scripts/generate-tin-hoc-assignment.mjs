import { writeFileSync } from "fs";
import { join } from "path";

const partA = [
  {
    id: "q01",
    prompt:
      "Trí tuệ nhân tạo (AI) được hiểu phù hợp nhất là gì?",
    options: [
      "Một thiết bị chỉ dùng để lưu trữ dữ liệu.",
      "Khả năng của hệ thống máy tính thực hiện một số nhiệm vụ thường cần trí tuệ con người.",
      "Một loại mạng máy tính chỉ hoạt động khi có Internet.",
      "Một phần mềm chỉ dùng để soạn thảo văn bản.",
    ],
    correct: "b",
  },
  {
    id: "q02",
    prompt:
      "Nội dung nào sau đây là một ứng dụng của AI được đề cập trong đời sống?",
    options: [
      "Nhận dạng khuôn mặt và dịch máy.",
      "Thay dây cáp mạng.",
      "Tăng dung lượng ổ cứng bằng cách đổi tên tệp.",
      "Định dạng văn bản bằng cách căn lề.",
    ],
    correct: "a",
  },
  {
    id: "q03",
    prompt:
      "Thiết bị nào có chức năng kết nối các mạng khác nhau và chuyển tiếp dữ liệu giữa chúng?",
    options: ["Hub.", "Switch.", "Router.", "Máy in."],
    correct: "c",
  },
  {
    id: "q04",
    prompt: "Phát biểu nào mô tả đúng về Wi-Fi?",
    options: [
      "Là phương thức kết nối mạng không dây sử dụng sóng vô tuyến.",
      "Là một giao thức chỉ dùng để gửi thư điện tử.",
      "Là thiết bị lưu trữ dữ liệu ngoại tuyến.",
      "Là phần mềm tạo bảng tính.",
    ],
    correct: "a",
  },
  {
    id: "q05",
    prompt:
      "Trong bộ giao thức TCP/IP, giao thức IP chủ yếu đảm nhiệm chức năng nào?",
    options: [
      "Định dạng trang in.",
      "Địa chỉ hoá và định tuyến gói dữ liệu giữa các mạng.",
      "Kiểm tra chính tả văn bản.",
      "Nén hình ảnh trước khi tải lên mạng.",
    ],
    correct: "b",
  },
  {
    id: "q06",
    prompt: "Phát biểu nào đúng về giao thức TCP?",
    options: [
      "TCP hỗ trợ truyền dữ liệu tin cậy, có kiểm soát việc truyền và nhận dữ liệu.",
      "TCP là thiết bị phát Wi-Fi.",
      "TCP dùng để thiết kế giao diện trang web.",
      "TCP là định dạng tệp bảng tính.",
    ],
    correct: "a",
  },
  {
    id: "q07",
    prompt: "Trong HTML, thẻ nào thường dùng để tạo một siêu liên kết?",
    options: ["<p>", "<a>", "<table>", "<img>"],
    correct: "b",
  },
  {
    id: "q08",
    prompt: "CSS được sử dụng chủ yếu để làm gì trong thiết kế trang web?",
    options: [
      "Quản lí địa chỉ IP.",
      "Tạo và định dạng cách trình bày, giao diện của trang web.",
      "Quản lí tiến độ dự án.",
      "Quét virus trên máy tính.",
    ],
    correct: "b",
  },
  {
    id: "q09",
    prompt:
      "Trong phần mềm quản lí dự án GanttProject, biểu đồ Gantt giúp người quản lí theo dõi nội dung nào?",
    options: [
      "Tiến độ, thời gian bắt đầu/kết thúc và mối quan hệ giữa các nhiệm vụ.",
      "Chỉ số nhiệt độ của máy tính.",
      "Lịch sử duyệt web của người dùng.",
      "Danh sách các địa chỉ email.",
    ],
    correct: "a",
  },
  {
    id: "q10",
    prompt:
      "Khi chia sẻ tệp hoặc thư mục trên mạng, “quyền truy cập” dùng để xác định điều gì?",
    options: [
      "Màu sắc của biểu tượng tệp.",
      "Người dùng được phép xem, sửa hoặc thực hiện thao tác nào với tài nguyên.",
      "Tốc độ xử lí của CPU.",
      "Kích thước màn hình của người nhận.",
    ],
    correct: "b",
  },
];

const partB = [
  {
    id: "q11",
    prompt:
      "Một gia đình có máy tính để bàn, laptop và điện thoại. Các thiết bị cần truy cập Internet qua mạng Wi-Fi. Hãy nêu thiết bị mạng phù hợp để phát Wi-Fi và giải thích ngắn gọn vai trò của thiết bị đó.",
    modelAnswer:
      "Router Wi-Fi hoặc bộ phát Wi-Fi; kết nối mạng nội bộ không dây và định tuyến kết nối ra Internet.",
  },
  {
    id: "q12",
    prompt:
      "Em nhận được email thông báo “tài khoản sẽ bị khóa”, yêu cầu nhấn vào một đường link lạ và nhập mật khẩu. Hãy nêu ít nhất ba việc em nên làm để bảo vệ tài khoản và dữ liệu cá nhân.",
    modelAnswer:
      "Không nhấn link/không cung cấp mật khẩu; kiểm tra người gửi và địa chỉ trang; truy cập dịch vụ bằng địa chỉ chính thức; báo người lớn/giáo viên/quản trị; đổi mật khẩu nếu đã lộ và bật xác thực nhiều yếu tố nếu có.",
  },
  {
    id: "q13",
    prompt:
      "Một trang web giới thiệu câu lạc bộ có tiêu đề, một đoạn giới thiệu, một hình ảnh và liên kết đến trang đăng kí. Hãy nêu các thành phần HTML phù hợp để tạo tiêu đề, đoạn văn, hình ảnh và liên kết.",
    modelAnswer:
      "<h1> hoặc <h2> cho tiêu đề; <p> cho đoạn văn; <img> cho hình ảnh; <a> cho liên kết.",
  },
  {
    id: "q14",
    prompt:
      "Trong một dự án làm video, các nhiệm vụ gồm: viết kịch bản, thu thập tư liệu, dựng phim, biên tập và phát hành. Hãy sắp xếp một thứ tự thực hiện hợp lí và nêu một cặp nhiệm vụ có thể cần hoàn thành trước nhiệm vụ khác.",
    modelAnswer:
      "Ví dụ: viết kịch bản → thu thập tư liệu → dựng phim → biên tập → phát hành. Chấp nhận cách sắp xếp hợp lí khác; nêu đúng quan hệ phụ thuộc.",
  },
  {
    id: "q15",
    prompt:
      "Một bảng tính lưu danh sách học sinh gồm các cột Họ tên, Lớp, Điểm Tin học. Giáo viên muốn tìm các học sinh có điểm từ 8 trở lên và sắp xếp theo điểm giảm dần. Em sẽ sử dụng chức năng nào của phần mềm bảng tính? Mô tả các bước chính.",
    modelAnswer:
      "Dùng Filter để lọc điểm >= 8; dùng Sort để sắp xếp điểm giảm dần. Chấp nhận mô tả thao tác tương đương chính xác.",
  },
];

const partC = [
  {
    id: "q16",
    prompt:
      "Một nhóm học sinh thực hiện dự án “Thiết kế website giới thiệu trường”. Dự án có các nhiệm vụ: khảo sát nội dung, viết nội dung, thiết kế giao diện, xây dựng trang web, kiểm thử và công bố.\na) Hãy đề xuất trình tự thực hiện các nhiệm vụ.\nb) Chỉ ra ít nhất hai mối quan hệ phụ thuộc giữa các nhiệm vụ.\nc) Nếu nhiệm vụ “viết nội dung” chậm 3 ngày và nhiệm vụ “xây dựng trang web” chỉ có thể bắt đầu sau khi có nội dung, hãy phân tích ảnh hưởng có thể xảy ra đến tiến độ dự án.",
    modelAnswer:
      "Trình tự hợp lí; xác định đúng quan hệ phụ thuộc; phân tích được chậm trễ ở nhiệm vụ tiền đề có thể làm lùi thời điểm bắt đầu và ảnh hưởng các nhiệm vụ sau.",
    gradingNotes: "Phần C — tiêu chí chấm câu 16.",
  },
  {
    id: "q17",
    prompt:
      "Một cửa hàng nhỏ muốn dùng bảng tính để phân tích doanh thu. Dữ liệu có các trường: Ngày bán, Mã sản phẩm, Tên sản phẩm, Nhóm hàng, Số lượng, Đơn giá.\na) Hãy xác định công thức hoặc cách tính để tạo thêm cột Thành tiền.\nb) Nêu cách lọc các giao dịch thuộc một nhóm hàng cụ thể.\nc) Nêu cách tổng hợp doanh thu theo nhóm hàng và cách biểu diễn kết quả phù hợp.\nd) Giải thích vì sao cần kiểm tra dữ liệu trước khi phân tích.",
    modelAnswer:
      "Thành tiền = Số lượng × Đơn giá; lọc theo Nhóm hàng; tổng hợp theo nhóm bằng hàm/tính năng tổng hợp hoặc bảng tổng hợp phù hợp; dùng biểu đồ cột/thanh để so sánh; kiểm tra dữ liệu thiếu, sai kiểu, trùng lặp hoặc giá trị bất thường.",
  },
  {
    id: "q18",
    prompt:
      "Một máy tính trong phòng học hoạt động chậm và xuất hiện nhiều cửa sổ quảng cáo bất thường. Học sinh nghi ngờ máy đã cài phần mềm không mong muốn.\na) Nêu quy trình xử lí an toàn ở mức người dùng phổ thông.\nb) Trình bày những lưu ý khi cài đặt hoặc gỡ bỏ phần mềm để tránh cài nhầm phần mềm độc hại hoặc xóa nhầm thành phần cần thiết.\nc) Vì sao không nên tải phần mềm từ các trang web không rõ nguồn gốc?",
    modelAnswer:
      "Ngắt kết nối mạng khi cần; không tiếp tục nhấn quảng cáo; quét bằng công cụ bảo mật đáng tin cậy; kiểm tra/gỡ ứng dụng đáng ngờ; sao lưu dữ liệu và nhờ người có chuyên môn khi cần. Chỉ tải từ nguồn chính thức.",
  },
  {
    id: "q19",
    prompt:
      "Một trường học muốn xây dựng mạng LAN cho phòng tin học gồm 25 máy tính, một máy in mạng và kết nối Internet.\na) Đề xuất các thiết bị mạng cơ bản cần có và mô tả vai trò của từng thiết bị.\nb) Giải thích vì sao switch phù hợp để kết nối các máy tính trong mạng LAN.\nc) Phân biệt vai trò của switch và router trong mô hình này.\nd) Nêu hai biện pháp giúp bảo vệ tài nguyên được chia sẻ trong mạng.",
    modelAnswer:
      "Switch để kết nối các thiết bị trong LAN; router kết nối LAN với Internet và định tuyến; có thể cần modem/thiết bị đầu cuối và điểm truy cập Wi-Fi. Bảo vệ bằng mật khẩu, phân quyền, tường lửa/cập nhật.",
  },
  {
    id: "q20",
    prompt:
      "Một giáo viên giao bài tập trực tuyến và yêu cầu học sinh nộp tệp qua thư mục dùng chung. Sau đó giáo viên muốn tổng hợp điểm, tìm học sinh chưa nộp và đánh giá kết quả. Hãy đề xuất một quy trình làm việc hoàn chỉnh, trong đó nêu: a) Cách tổ chức thư mục và đặt tên tệp; b) Cách thiết lập quyền chia sẻ; c) Cách dùng bảng tính để xác định học sinh chưa nộp và tổng hợp điểm; d) Ít nhất hai rủi ro về an toàn thông tin và cách hạn chế.",
    modelAnswer:
      "Thư mục/tên tệp có quy ước; quyền học sinh chỉ tải lên hoặc truy cập phần cần thiết, giáo viên quản lí; dùng danh sách lớp kết hợp trạng thái nộp và hàm đếm/lọc/tổng hợp; rủi ro lộ dữ liệu, sửa/xóa nhầm, mã độc — nêu biện pháp phù hợp.",
  },
];

function mapSingle(item, sectionId, points) {
  const options = item.options.map((text, index) => ({
    id: String.fromCharCode(97 + index),
    text,
  }));
  return {
    id: item.id,
    sectionId,
    type: "single_choice",
    points,
    prompt: item.prompt,
    options,
    correctOptionId: item.correct,
  };
}

function mapEssay(item, sectionId, points) {
  return {
    id: item.id,
    sectionId,
    type: "essay",
    points,
    prompt: item.prompt,
    modelAnswer: item.modelAnswer,
    gradingNotes: item.gradingNotes ?? undefined,
  };
}

const doc = {
  id: "bai-kiem-tra-dau-vao-tin-hoc-12",
  title: "Bài kiểm tra đầu vào – Tin học 12",
  description:
    "Focuses on developing students' practical IT skills and their ability to use technology to solve real-world problems. Students learn about artificial intelligence (AI), computer networks, Internet technologies, digital citizenship, web development, data processing, and practical applications of information technology.",
  durationMinutes: 45,
  passingScore: 8,
  instructions:
    "Phần A: chọn một phương án đúng nhất. Phần B và C: trình bày cách suy nghĩ, các bước thực hiện hoặc giải thích ngắn gọn.",
  sections: [
    {
      id: "part-a",
      title: "Phần A – Ôn tập lý thuyết (10 câu)",
      description: "Mỗi câu 0,5 điểm.",
    },
    {
      id: "part-b",
      title: "Phần B – Vận dụng thấp (5 câu)",
      description: "Mỗi câu 0,6 điểm.",
    },
    {
      id: "part-c",
      title: "Phần C – Vận dụng cao (5 câu)",
      description: "Mỗi câu 0,4 điểm.",
    },
  ],
  questions: [
    ...partA.map((q) => mapSingle(q, "part-a", 0.5)),
    ...partB.map((q) => mapEssay(q, "part-b", 0.6)),
    ...partC.map((q) => mapEssay(q, "part-c", 0.4)),
  ],
};

const out = join(
  process.cwd(),
  "assignments",
  "bai-kiem-tra-dau-vao-tin-hoc-12.json",
);
writeFileSync(out, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
console.log("Wrote", out);