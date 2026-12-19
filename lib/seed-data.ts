import type { Course, Exam, Question } from "@/lib/types";

export const SEED_COURSES: Course[] = [
  {
    id: "course-dev-foundations",
    slug: "developer-foundations",
    title: "Nền tảng Lập trình",
    subtitle: "Lập trình & Web cơ bản",
    description:
      "Rèn kỹ năng với các bài kiểm tra về biến, hàm, HTTP và gỡ lỗi. Dùng chế độ học để xem giải thích hoặc chế độ thi có giờ như bài tập trên lớp.",
    badgeLabel: "Bộ ôn thi DEV-101",
    totalQuestions: 24,
    examCount: 3,
    domainCount: 6,
  },
  {
    id: "course-data-foundations",
    slug: "data-foundations",
    title: "Nền tảng Dữ liệu",
    subtitle: "SQL, bảng tính & biểu đồ",
    description:
      "Luyện truy vấn, làm sạch dữ liệu và trực quan hóa với câu hỏi tình huống gắn với bài tập hàng tuần.",
    badgeLabel: "Bộ ôn thi DATA-101",
    totalQuestions: 12,
    examCount: 2,
    domainCount: 4,
  },
];

export const SEED_EXAMS: Exam[] = [
  {
    id: "exam-dev-1",
    courseId: "course-dev-foundations",
    label: "Bài 1",
    title: "Bài luyện 1: JavaScript & HTML cơ bản",
    questionCount: 8,
    durationMinutes: 20,
    passingScore: 72,
    sortOrder: 1,
  },
  {
    id: "exam-dev-2",
    courseId: "course-dev-foundations",
    label: "Bài 2",
    title: "Bài luyện 2: Hàm & API",
    questionCount: 8,
    durationMinutes: 20,
    passingScore: 72,
    sortOrder: 2,
  },
  {
    id: "exam-dev-3",
    courseId: "course-dev-foundations",
    label: "Bài 3",
    title: "Bài luyện 3: Gỡ lỗi & Git",
    questionCount: 8,
    durationMinutes: 25,
    passingScore: 72,
    sortOrder: 3,
  },
  {
    id: "exam-data-1",
    courseId: "course-data-foundations",
    label: "Bài 1",
    title: "Bài luyện 1: SQL SELECT & JOIN",
    questionCount: 6,
    durationMinutes: 15,
    passingScore: 70,
    sortOrder: 1,
  },
  {
    id: "exam-data-2",
    courseId: "course-data-foundations",
    label: "Bài 2",
    title: "Bài luyện 2: Biểu đồ & tổng hợp",
    questionCount: 6,
    durationMinutes: 15,
    passingScore: 70,
    sortOrder: 2,
  },
];

function q(
  id: string,
  examId: string,
  sortOrder: number,
  body: string,
  explanation: string,
  choices: { id: string; body: string; correct?: boolean }[],
): Question {
  return {
    id,
    examId,
    body,
    explanation,
    sortOrder,
    choices: choices.map((c) => ({
      id: c.id,
      questionId: id,
      body: c.body,
      isCorrect: Boolean(c.correct),
    })),
  };
}

export const SEED_QUESTIONS: Question[] = [
  q("q-dev1-1", "exam-dev-1", 1, "Which HTML element is best for the main page heading?", "Use a single <h1> for the primary page title.", [
    { id: "q-dev1-1-a", body: "<h1>" , correct: true },
    { id: "q-dev1-1-b", body: "<title>" },
    { id: "q-dev1-1-c", body: "<header>" },
    { id: "q-dev1-1-d", body: "<p>" },
  ]),
  q("q-dev1-2", "exam-dev-1", 2, "In JavaScript, `const` means:", "const bindings cannot be reassigned to a new value.", [
    { id: "q-dev1-2-a", body: "The variable cannot be reassigned", correct: true },
    { id: "q-dev1-2-b", body: "The value is always a constant number" },
    { id: "q-dev1-2-c", body: "The variable is private to a class" },
    { id: "q-dev1-2-d", body: "The variable is only available on the server" },
  ]),
  q("q-dev1-3", "exam-dev-1", 3, "CSS Flexbox `justify-content: center` aligns items:", "justify-content controls alignment along the main axis.", [
    { id: "q-dev1-3-a", body: "Along the main axis", correct: true },
    { id: "q-dev1-3-b", body: "Along the cross axis only" },
    { id: "q-dev1-3-c", body: "Inside a grid cell" },
    { id: "q-dev1-3-d", body: "Relative to the viewport height" },
  ]),
  q("q-dev1-4", "exam-dev-1", 4, "Which HTTP method is idempotent and commonly used to fetch data?", "GET requests should not change server state.", [
    { id: "q-dev1-4-a", body: "GET", correct: true },
    { id: "q-dev1-4-b", body: "POST" },
    { id: "q-dev1-4-c", body: "PATCH" },
    { id: "q-dev1-4-d", body: "CONNECT" },
  ]),
  q("q-dev1-5", "exam-dev-1", 5, "A relative URL `/dashboard` is resolved from:", "Browser resolves relative paths from the current origin.", [
    { id: "q-dev1-5-a", body: "The same host as the current page", correct: true },
    { id: "q-dev1-5-b", body: "Always localhost" },
    { id: "q-dev1-5-c", body: "The DNS root domain only" },
    { id: "q-dev1-5-d", body: "A CDN edge node" },
  ]),
  q("q-dev1-6", "exam-dev-1", 6, "JSON stands for:", "JSON is a text format for structured data interchange.", [
    { id: "q-dev1-6-a", body: "JavaScript Object Notation", correct: true },
    { id: "q-dev1-6-b", body: "Java Standard Output Notation" },
    { id: "q-dev1-6-c", body: "Joined Script Object Network" },
    { id: "q-dev1-6-d", body: "Just Simple Object Names" },
  ]),
  q("q-dev1-7", "exam-dev-1", 7, "Which tool runs in the browser DevTools console?", "The console evaluates JavaScript in page context.", [
    { id: "q-dev1-7-a", body: "JavaScript REPL", correct: true },
    { id: "q-dev1-7-b", body: "PostgreSQL shell" },
    { id: "q-dev1-7-c", body: "Docker daemon" },
    { id: "q-dev1-7-d", body: "Webpack compiler UI" },
  ]),
  q("q-dev1-8", "exam-dev-1", 8, "Accessibility: images that convey information should have:", "Alt text describes non-decorative images for assistive tech.", [
    { id: "q-dev1-8-a", body: "Meaningful alt text", correct: true },
    { id: "q-dev1-8-b", body: "Empty title only" },
    { id: "q-dev1-8-c", body: "role=\"presentation\" always" },
    { id: "q-dev1-8-d", body: "No attributes" },
  ]),
  q("q-dev2-1", "exam-dev-2", 1, "A pure function:", "Same inputs should always yield same outputs without side effects.", [
    { id: "q-dev2-1-a", body: "Returns the same output for the same input", correct: true },
    { id: "q-dev2-1-b", body: "Must use global variables" },
    { id: "q-dev2-1-c", body: "Cannot accept parameters" },
    { id: "q-dev2-1-d", body: "Always runs asynchronously" },
  ]),
  q("q-dev2-2", "exam-dev-2", 2, "REST APIs often represent collections at:", "Plural nouns for collections is a common REST convention.", [
    { id: "q-dev2-2-a", body: "/resources", correct: true },
    { id: "q-dev2-2-b", body: "/doGetAll" },
    { id: "q-dev2-2-c", body: "/rpc?action=list" },
    { id: "q-dev2-2-d", body: "/handler.collection" },
  ]),
  q("q-dev2-3", "exam-dev-2", 3, "HTTP status 404 means:", "404 indicates the server did not find the requested resource.", [
    { id: "q-dev2-3-a", body: "Not Found", correct: true },
    { id: "q-dev2-3-b", body: "Unauthorized" },
    { id: "q-dev2-3-c", body: "Too Many Requests" },
    { id: "q-dev2-3-d", body: "Gateway Timeout" },
  ]),
  q("q-dev2-4", "exam-dev-2", 4, "`async/await` is syntax for:", "await pauses until a Promise settles.", [
    { id: "q-dev2-4-a", body: "Working with Promises", correct: true },
    { id: "q-dev2-4-b", body: "Parallel CPU threads in JS" },
    { id: "q-dev2-4-c", body: "CSS animations" },
    { id: "q-dev2-4-d", body: "Database migrations" },
  ]),
  q("q-dev2-5", "exam-dev-2", 5, "Environment variables in Next.js for the browser must be prefixed with:", "Only NEXT_PUBLIC_* are exposed to client bundles.", [
    { id: "q-dev2-5-a", body: "NEXT_PUBLIC_", correct: true },
    { id: "q-dev2-5-b", body: "PUBLIC_" },
    { id: "q-dev2-5-c", body: "CLIENT_" },
    { id: "q-dev2-5-d", body: "BROWSER_" },
  ]),
  q("q-dev2-6", "exam-dev-2", 6, "Fetching in a Server Component runs:", "Server Components execute on the server during render.", [
    { id: "q-dev2-6-a", body: "On the server", correct: true },
    { id: "q-dev2-6-b", body: "Only in the browser" },
    { id: "q-dev2-6-c", body: "In Web Workers only" },
    { id: "q-dev2-6-d", body: "In the CDN cache layer only" },
  ]),
  q("q-dev2-7", "exam-dev-2", 7, "CORS mainly addresses:", "Browsers restrict cross-origin requests unless allowed by the server.", [
    { id: "q-dev2-7-a", body: "Cross-origin browser requests", correct: true },
    { id: "q-dev2-7-b", body: "SQL injection" },
    { id: "q-dev2-7-c", body: "Password hashing" },
    { id: "q-dev2-7-d", body: "File system permissions" },
  ]),
  q("q-dev2-8", "exam-dev-2", 8, "An API route in the App Router typically lives under:", "Route handlers use app/api/.../route.ts.", [
    { id: "q-dev2-8-a", body: "app/api", correct: true },
    { id: "q-dev2-8-b", body: "pages/static" },
    { id: "q-dev2-8-c", body: "public/handlers" },
    { id: "q-dev2-8-d", body: "middleware/routes" },
  ]),
  q("q-dev3-1", "exam-dev-3", 1, "A breakpoint in debugging:", "Execution pauses so you can inspect state.", [
    { id: "q-dev3-1-a", body: "Pauses execution at a line", correct: true },
    { id: "q-dev3-1-b", body: "Deletes unused variables" },
    { id: "q-dev3-1-c", body: "Compiles TypeScript" },
    { id: "q-dev3-1-d", body: "Minifies production assets" },
  ]),
  q("q-dev3-2", "exam-dev-3", 2, "`git commit` records:", "Commits snapshot staged changes in local history.", [
    { id: "q-dev3-2-a", body: "A snapshot in local history", correct: true },
    { id: "q-dev3-2-b", body: "A deploy to Vercel automatically" },
    { id: "q-dev3-2-c", body: "Remote branch deletion" },
    { id: "q-dev3-2-d", body: "Database backup" },
  ]),
  q("q-dev3-3", "exam-dev-3", 3, "Unit tests should be:", "Fast, isolated tests target small units of code.", [
    { id: "q-dev3-3-a", body: "Fast and focused", correct: true },
    { id: "q-dev3-3-b", body: "Manual only" },
    { id: "q-dev3-3-c", body: "Run only in production" },
    { id: "q-dev3-3-d", body: "Written after launch only" },
  ]),
  q("q-dev3-4", "exam-dev-3", 4, "A linter primarily helps:", "Linters enforce style and catch common mistakes early.", [
    { id: "q-dev3-4-a", body: "Catch style and common errors", correct: true },
    { id: "q-dev3-4-b", body: "Host static files" },
    { id: "q-dev3-4-c", body: "Encrypt database columns" },
    { id: "q-dev3-4-d", body: "Replace version control" },
  ]),
  q("q-dev3-5", "exam-dev-3", 5, "TypeScript adds:", "Static types help during development.", [
    { id: "q-dev3-5-a", body: "Static typing", correct: true },
    { id: "q-dev3-5-b", body: "A new runtime VM" },
    { id: "q-dev3-5-c", body: "Mandatory SQL support" },
    { id: "q-dev3-5-d", body: "Browser polyfills only" },
  ]),
  q("q-dev3-6", "exam-dev-3", 6, "`console.error` is best for:", "Use error level for failures worth tracking.", [
    { id: "q-dev3-6-a", body: "Logging failures", correct: true },
    { id: "q-dev3-6-b", body: "Styling components" },
    { id: "q-dev3-6-c", body: "Routing navigation" },
    { id: "q-dev3-6-d", body: "Compressing images" },
  ]),
  q("q-dev3-7", "exam-dev-3", 7, "A merge conflict happens when:", "Git cannot auto-merge divergent changes.", [
    { id: "q-dev3-7-a", body: "Two branches edit the same lines", correct: true },
    { id: "q-dev3-7-b", body: "You run npm install" },
    { id: "q-dev3-7-c", body: "The app uses HTTPS" },
    { id: "q-dev3-7-d", body: "Tailwind is enabled" },
  ]),
  q("q-dev3-8", "exam-dev-3", 8, "Production stack traces in client bundles should be:", "Avoid leaking internals; use error monitoring on the server.", [
    { id: "q-dev3-8-a", body: "Hidden or minimized", correct: true },
    { id: "q-dev3-8-b", body: "Always fully verbose" },
    { id: "q-dev3-8-c", body: "Stored in localStorage" },
    { id: "q-dev3-8-d", body: "Printed in UI for users" },
  ]),
  q("q-data1-1", "exam-data-1", 1, "SQL `SELECT * FROM students` returns:", "SELECT retrieves rows from a table.", [
    { id: "q-data1-1-a", body: "All columns for each row", correct: true },
    { id: "q-data1-1-b", body: "Only table schema" },
    { id: "q-data1-1-c", body: "A new table" },
    { id: "q-data1-1-d", body: "Only primary keys by default" },
  ]),
  q("q-data1-2", "exam-data-1", 2, "INNER JOIN keeps rows where:", "Inner join requires matching keys on both sides.", [
    { id: "q-data1-2-a", body: "Join keys match in both tables", correct: true },
    { id: "q-data1-2-b", body: "Either table has null keys only" },
    { id: "q-data1-2-c", body: "No indexes exist" },
    { id: "q-data1-2-d", body: "Tables have different names" },
  ]),
  q("q-data1-3", "exam-data-1", 3, "WHERE filters:", "WHERE restricts rows before grouping/aggregation.", [
    { id: "q-data1-3-a", body: "Rows", correct: true },
    { id: "q-data1-3-b", body: "Columns permanently" },
    { id: "q-data1-3-c", body: "Database users" },
    { id: "q-data1-3-d", body: "CSS classes" },
  ]),
  q("q-data1-4", "exam-data-1", 4, "Primary keys should be:", "PKs uniquely identify rows.", [
    { id: "q-data1-4-a", body: "Unique per row", correct: true },
    { id: "q-data1-4-b", body: "Always nullable" },
    { id: "q-data1-4-c", body: "Shared across all rows" },
    { id: "q-data1-4-d", body: "Only strings" },
  ]),
  q("q-data1-5", "exam-data-1", 5, "COUNT(*) counts:", "COUNT(*) tallies rows in the result set.", [
    { id: "q-data1-5-a", body: "Rows", correct: true },
    { id: "q-data1-5-b", body: "Columns" },
    { id: "q-data1-5-c", body: "Indexes" },
    { id: "q-data1-5-d", body: "Transactions only" },
  ]),
  q("q-data1-6", "exam-data-1", 6, "ORDER BY sorts:", "ORDER BY controls row sequence in output.", [
    { id: "q-data1-6-a", body: "Result rows", correct: true },
    { id: "q-data1-6-b", body: "Table filenames" },
    { id: "q-data1-6-c", body: "API routes" },
    { id: "q-data1-6-d", body: "Git branches" },
  ]),
  q("q-data2-1", "exam-data-2", 1, "A bar chart is best for:", "Bars compare discrete categories.", [
    { id: "q-data2-1-a", body: "Comparing categories", correct: true },
    { id: "q-data2-1-b", body: "Continuous time series only" },
    { id: "q-data2-1-c", body: "Network topology" },
    { id: "q-data2-1-d", body: "Source code diffs" },
  ]),
  q("q-data2-2", "exam-data-2", 2, "GROUP BY is used with:", "Aggregates like AVG need GROUP BY for per-group summaries.", [
    { id: "q-data2-2-a", body: "Aggregate functions", correct: true },
    { id: "q-data2-2-b", body: "HTML templates" },
    { id: "q-data2-2-c", body: "Image alt text" },
    { id: "q-data2-2-d", body: "SSH keys" },
  ]),
  q("q-data2-3", "exam-data-2", 3, "Null in spreadsheets often means:", "Missing or unknown values are often null/blank.", [
    { id: "q-data2-3-a", body: "Missing value", correct: true },
    { id: "q-data2-3-b", body: "Zero always" },
    { id: "q-data2-3-c", body: "Error in CPU" },
    { id: "q-data2-3-d", body: "Encrypted text" },
  ]),
  q("q-data2-4", "exam-data-2", 4, "AVG(column) returns:", "Average of non-null numeric values in the group.", [
    { id: "q-data2-4-a", body: "Mean of values", correct: true },
    { id: "q-data2-4-b", body: "Maximum value only" },
    { id: "q-data2-4-c", body: "Row count always" },
    { id: "q-data2-4-d", body: "Schema name" },
  ]),
  q("q-data2-5", "exam-data-2", 5, "Normalization reduces:", "Normalization limits redundant data across tables.", [
    { id: "q-data2-5-a", body: "Data duplication", correct: true },
    { id: "q-data2-5-b", body: "Need for indexes always" },
    { id: "q-data2-5-c", body: "All query cost" },
    { id: "q-data2-5-d", body: "User authentication" },
  ]),
  q("q-data2-6", "exam-data-2", 6, "A pie chart can mislead when:", "Too many slices make comparison hard.", [
    { id: "q-data2-6-a", body: "There are many similar-sized slices", correct: true },
    { id: "q-data2-6-b", body: "Data is sorted" },
    { id: "q-data2-6-c", body: "Labels are present" },
    { id: "q-data2-6-d", body: "Values are percentages" },
  ]),
];

export function getSeedQuestionsForExam(examId: string): Question[] {
  return SEED_QUESTIONS.filter((question) => question.examId === examId).sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );
}