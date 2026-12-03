// @ts-nocheck
/* Course JSON template: sample file, validation and normalization.
   Ported from the original platform (courseJsonTemplate.controller.js). */

const CUE_TYPES = [
  "Bulb",
  "QuestionMark",
  "Stamp",
  "Magnifier",
  "Clown",
  "MagicHat",
  "GiftBox",
  "Anchor",
  "Fact",
  "DID you know???",
  "Hint",
  "MythBusters",
  "Guide from experience",
  "What next???",
  "On your mind???",
  "Tips and tricks",
  "Reference",
];
// Aliases from the old sample ({ type: info|tip|warning|error, text }), kept so
// JSON written against it still imports. Anything else must be a real cue type.
const LEGACY_CUE_MAP = {
  info: "Bulb",
  tip: "Tips and tricks",
  warning: "Hint",
  error: "Hint",
  note: "Fact",
};

const findCueType = (raw) => {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const v = raw.trim();
  const exact = CUE_TYPES.find((c) => c === v);
  if (exact) return exact;
  const ci = CUE_TYPES.find((c) => c.toLowerCase() === v.toLowerCase());
  if (ci) return ci;
  return LEGACY_CUE_MAP[v.toLowerCase()] || null;
};

// Turn whatever shape an extraCues block came in with into what the admin
// editor saves and the course renderer reads: { cueType, cueInfo } or
// { cueType: "MythBusters", myth, buster }.
const normalizeExtraCue = (data) => {
  const d = isPlainObject(data) ? data : {};
  // validateBlock has already rejected unknown cue types.
  const cueType = findCueType(d.cueType) || findCueType(d.type);
  if (cueType === "MythBusters") {
    return {
      cueType,
      myth: d.myth || d.text || d.cueInfo || "",
      buster: d.buster || "",
    };
  }
  return {
    cueType,
    cueInfo: d.cueInfo ?? d.text ?? d.content ?? d.message ?? "",
  };
};

// One sample block per cue type, so the downloaded template shows every option.
const CUE_SAMPLE_TEXT = {
  Bulb: "An idea worth remembering: variables store values you can reuse later.",
  QuestionMark: "Why do we need variables at all? Think about it before moving on.",
  Stamp: "Remember: const values cannot be reassigned.",
  Magnifier: "Look closely: = assigns a value, while === compares two values.",
  Clown: "Fun fact: the first computer bug was an actual moth stuck in a relay.",
  MagicHat: "Trick: use template literals like `Hello ${name}` to build strings.",
  GiftBox: "Bonus: console.table() prints arrays of objects as a neat table.",
  Anchor: "Key point to hold on to: JavaScript is case-sensitive.",
  Fact: "JavaScript was created in just 10 days in 1995.",
  "DID you know???": "JavaScript and Java are completely different languages.",
  Hint: "Stuck? Check your spelling, 'myVar' and 'MyVar' are different variables.",
  "Guide from experience": "Name variables after what they hold, not how they are used.",
  "What next???": "Next, you will learn how to make decisions with if/else.",
  "On your mind???": "Wondering about let vs var? Prefer let; var has confusing scoping.",
  "Tips and tricks": "Use Ctrl+/ in most editors to comment out a line quickly.",
  Reference: "MDN: https://developer.mozilla.org/en-US/docs/Web/JavaScript",
};
const CUE_TYPE_COMMENT = `One of: ${CUE_TYPES.join(", ")}. MythBusters uses myth + buster; every other type uses cueInfo.`;
const cueSampleBlock = (cueType) =>
  cueType === "MythBusters"
    ? {
        type: "extraCues",
        _comment: "MythBusters uses myth + buster instead of cueInfo.",
        data: {
          cueType,
          _comment_cueType: CUE_TYPE_COMMENT,
          myth: "Semicolons are always required in JavaScript.",
          buster:
            "Automatic semicolon insertion makes most of them optional, but using them avoids edge-case bugs.",
        },
      }
    : {
        type: "extraCues",
        _comment: `Extra cue "${cueType}": cueType + cueInfo.`,
        data: {
          cueType,
          _comment_cueType: CUE_TYPE_COMMENT,
          cueInfo: CUE_SAMPLE_TEXT[cueType] || "",
        },
      };

// Every EditorJS block type our system supports, with field descriptions
// embedded as comments in the data values so an AI knows exactly what to fill.
const SAMPLE_COURSE_JSON = {
  _comment:
    "Remove all _comment fields before submitting. Fields marked (required) must be present.",
  course: {
    courseName: "Introduction to JavaScript (required)",
    tagLine: "Learn JavaScript from scratch (required)",
    price: 0,
    priceType: "codecoins",
    rewardCoins: 10,
    hadDiscount: false,
    discountPrice: 0,
    language: "Lua",
    courseCategory: ["Programming"],
    _comment_on_language:
      "The language is not the literal language. Its programming language like: Java, Python, C#, C++, C, Kotlin, Scala, Mojo, ...",
    _comment_on_courseCategory:
      "Array of category ids (UUID) or exact category names, from GET /api/coursesCategory. Every category must already exist.",
    difficulty: "Beginner",
    duration: "4 hours",
    requirement: "Basic computer knowledge",
    courseDescription: "A comprehensive intro to JavaScript fundamentals.",
    skillsGained: ["Variables", "Functions", "DOM manipulation"],
    metaKeywords: ["javascript", "programming", "web development"],
    seoTitle: "Learn JavaScript - Beginner Course",
    seoDescription: "Start your JavaScript journey with hands-on exercises.",
    isFeatured: false,
    foundationCourse: false,
    isCertified: true,
    rewardedPremium: true,
    chapterPassMark: 60,
    thumbnail: "https://example.com/thumbnail.jpg",
  },
  lessons: [
    {
      lessonTitle: "Getting Started (required)",
      chapters: [
        {
          chapterTitle: "What is JavaScript? (required)",
          isFree: true,
          isLocked: false,
          content: [
            {
              title: "Introduction (required)",
              contentType: "reading",
              _comment_contentType: "Allowed values: reading, quiz, exercise",
              text: {
                time: 1700000000000,
                blocks: [
                  {
                    type: "heading",
                    data: {
                      text: "Welcome to JavaScript",
                      level: 2,
                      _comment: "level: 1-6. type=heading renders as H1-H6.",
                    },
                  },
                  {
                    type: "paragraph",
                    _comment:
                      "Plain paragraph. data.text supports basic inline HTML like <b>, <i>, <code>.",
                    data: {
                      text: "JavaScript is a lightweight, interpreted programming language.",
                    },
                  },
                  {
                    type: "list",
                    _comment: "Bullet or numbered list.",
                    data: {
                      style: "unordered",
                      _comment_style: "unordered = bullets, ordered = numbered",
                      items: ["Item one", "Item two", "Item three"],
                    },
                  },
                  {
                    type: "heading",
                    data: { text: "Code Example", level: 3 },
                  },
                  {
                    type: "code",
                    _comment: "Syntax-highlighted code block.",
                    data: {
                      code: "console.log('Hello, World!');",
                    },
                  },
                  {
                    type: "quote",
                    _comment: "Blockquote with optional caption.",
                    data: {
                      text: "Any fool can write code that a computer can understand.",
                      caption: "Martin Fowler",
                      alignment: "left",
                    },
                  },
                  {
                    type: "delimiter",
                    _comment: "Visual horizontal divider. No data needed.",
                    data: {},
                  },
                  {
                    type: "table",
                    _comment: "Table block. First row can be a header row.",
                    data: {
                      withHeadings: true,
                      content: [
                        ["Type", "Example", "Description"],
                        ["String", '"hello"', "Text value"],
                        ["Number", "42", "Numeric value"],
                        ["Boolean", "true", "True or false"],
                      ],
                    },
                  },
                  {
                    type: "simpleImage",
                    _comment: "Image with caption and alt text.",
                    data: {
                      url: "https://example.com/image.png",
                      caption: "JavaScript logo",
                      withBorder: false,
                      withBackground: false,
                      stretched: false,
                    },
                  },
                  {
                    type: "youtube",
                    _comment:
                      "Embeds a YouTube video. url = full YouTube watch URL.",
                    data: {
                      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                    },
                  },
                  // Every extra cue type, one block each. Allowed cueType values:
                  // Bulb, QuestionMark, Stamp, Magnifier, Clown, MagicHat, GiftBox,
                  // Anchor, Fact, DID you know???, Hint, MythBusters,
                  // Guide from experience, What next???, On your mind???,
                  // Tips and tricks, Reference
                  ...CUE_TYPES.map(cueSampleBlock),
                  {
                    type: "CodeRunner",
                    _comment:
                      "Interactive inline code runner (live-execute block).",
                    data: {
                      code: "let x = 5;\nlet y = 10;\nconsole.log(x + y);",
                      language: "javascript",
                      _comment_language:
                        "Supported: javascript, python, c, cpp, java",
                    },
                  },
                  {
                    type: "TryItYourself",
                    _comment:
                      "Full playground embed. User writes and runs code.",
                    data: {
                      language: "javascript",
                      starterCode:
                        "// Write your code here\nfunction greet(name) {\n  return 'Hello, ' + name;\n}\nconsole.log(greet('World'));",
                    },
                  },
                  {
                    type: "HTMLTryYourself",
                    _comment: "HTML/CSS/JS live preview playground.",
                    data: {
                      html: "<h1>Hello</h1>",
                      css: "h1 { color: blue; }",
                      js: "console.log('loaded');",
                    },
                  },
                  {
                    type: "ImgAndContent",
                    _comment: "Side-by-side image + text layout block.",
                    data: {
                      image: "https://example.com/side-image.png",
                      content:
                        "JavaScript was created by Brendan Eich in 1995.",
                      imagePosition: "left",
                      _comment_imagePosition: "left or right",
                    },
                  },
                  {
                    type: "MCQs",
                    _comment:
                      "Multiple-choice quiz block. correctAnswer is 0-based index.",
                    data: {
                      question:
                        "Which keyword declares a block-scoped variable?",
                      options: ["var", "let", "function", "import"],
                      correctAnswer: 1,
                      explanation:
                        "'let' is block-scoped. 'var' is function-scoped.",
                    },
                  },
                  {
                    type: "TrueOrFalse",
                    _comment: "True/False question block.",
                    data: {
                      question: "JavaScript is a compiled language.",
                      answer: false,
                      explanation:
                        "JavaScript is interpreted/JIT-compiled at runtime.",
                    },
                  },
                  {
                    type: "fillInTheBlanks",
                    _comment: "Single blank fill-in question.",
                    data: {
                      question:
                        "The ___ keyword declares a constant in JavaScript.",
                      answer: "const",
                      hint: "It cannot be reassigned after declaration.",
                    },
                  },
                  {
                    type: "multipleBlanks",
                    _comment:
                      "Sentence with multiple fill-in blanks. Use ___ for each blank.",
                    data: {
                      question:
                        "___ and ___ are block-scoped variable keywords.",
                      answers: ["let", "const"],
                      hint: "Introduced in ES6.",
                    },
                  },
                  {
                    type: "matchTheFollowing",
                    _comment: "Match left items to right items.",
                    data: {
                      pairs: [
                        { left: "let", right: "Block-scoped variable" },
                        { left: "const", right: "Immutable binding" },
                        { left: "var", right: "Function-scoped variable" },
                      ],
                    },
                  },
                  {
                    type: "ContinueBtn",
                    _comment:
                      "Renders a 'Continue' / 'Next' navigation button. No data needed.",
                    data: {},
                  },
                ],
              },
            },
            {
              title: "Practice Exercise",
              contentType: "reading",
              text: {
                time: 1700000001000,
                blocks: [
                  {
                    type: "heading",
                    data: { text: "Try It Yourself", level: 2 },
                  },
                  {
                    type: "TryItYourself",
                    data: {
                      language: "javascript",
                      starterCode:
                        "// Write a function that returns the square of a number\nfunction square(n) {\n  // your code here\n}",
                    },
                  },
                ],
              },
            },
          ],
        },
        {
          chapterTitle: "Variables and Data Types",
          isFree: false,
          isLocked: true,
          content: [
            {
              title: "Declaring Variables",
              contentType: "reading",
              text: {
                time: 1700000002000,
                blocks: [
                  {
                    type: "heading",
                    data: { text: "var, let, and const", level: 2 },
                  },
                  {
                    type: "paragraph",
                    data: {
                      text: "ES6 introduced <b>let</b> and <b>const</b> as block-scoped alternatives to <b>var</b>.",
                    },
                  },
                  {
                    type: "code",
                    data: {
                      code: "const name = 'Alice';\nlet age = 30;\nvar legacy = true;",
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    },
    {
      lessonTitle: "Functions and Scope",
      chapters: [
        {
          chapterTitle: "Defining Functions",
          isFree: false,
          isLocked: true,
          content: [
            {
              title: "Function Declaration vs Expression",
              contentType: "reading",
              text: {
                time: 1700000003000,
                blocks: [
                  {
                    type: "heading",
                    data: { text: "Functions", level: 2 },
                  },
                  {
                    type: "paragraph",
                    data: { text: "Functions are reusable blocks of code." },
                  },
                  {
                    type: "code",
                    data: {
                      code: "function add(a, b) { return a + b; }\nconst multiply = (a, b) => a * b;",
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    },
  ],
};

const ALLOWED_BLOCK_TYPES = new Set([
  "paragraph",
  "heading",
  "list",
  "code",
  "quote",
  "delimiter",
  "table",
  "simpleImage",
  "youtube",
  "extraCues",
  "CodeRunner",
  "TryItYourself",
  "HTMLTryYourself",
  "ImgAndContent",
  "MCQs",
  "TrueOrFalse",
  "fillInTheBlanks",
  "multipleBlanks",
  "matchTheFollowing",
  "ContinueBtn",
]);

const ALLOWED_CONTENT_TYPES = new Set(["reading", "quiz", "exercise"]);

const isPlainObject = (v) =>
  v !== null && typeof v === "object" && !Array.isArray(v);

// Strip any keys that start with "_comment" (template annotation fields)
const stripComments = (obj) => {
  if (Array.isArray(obj)) return obj.map(stripComments);
  if (!isPlainObject(obj)) return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith("_comment")) continue;
    out[k] = stripComments(v);
  }
  return out;
};

const validateBlock = (block, path) => {
  if (!isPlainObject(block)) return `${path}: block must be an object`;
  if (typeof block.type !== "string")
    return `${path}: block.type must be a string`;
  if (!ALLOWED_BLOCK_TYPES.has(block.type))
    return `${path}: unknown block type "${block.type}". Allowed: ${[
      ...ALLOWED_BLOCK_TYPES,
    ].join(", ")}`;
  if (block.data !== undefined && !isPlainObject(block.data))
    return `${path}: block.data must be an object`;
  if (block.type === "extraCues") {
    const d = block.data || {};
    const raw = d.cueType ?? d.type;
    if (!findCueType(raw))
      return `${path}: extraCues cueType "${raw ?? ""}" is not valid. Use one of: ${CUE_TYPES.join(", ")}`;
  }
  // Reject prototype pollution vectors
  const dangerousKeys = ["__proto__", "constructor", "prototype"];
  for (const k of dangerousKeys) {
    if (Object.prototype.hasOwnProperty.call(block.data || {}, k))
      return `${path}: forbidden key "${k}" in block.data`;
  }
  return null;
};

const validatePage = (page, path) => {
  if (!isPlainObject(page)) return [`${path}: content page must be an object`];
  const errs = [];
  if (!page.title || typeof page.title !== "string")
    errs.push(`${path}.title: required string`);
  if (page.contentType && !ALLOWED_CONTENT_TYPES.has(page.contentType))
    errs.push(
      `${path}.contentType: must be one of ${[...ALLOWED_CONTENT_TYPES].join(
        ", ",
      )}`,
    );
  const text = page.text;
  if (text) {
    if (!isPlainObject(text)) {
      errs.push(`${path}.text: must be object`);
    } else if (text.blocks !== undefined) {
      if (!Array.isArray(text.blocks)) {
        errs.push(`${path}.text.blocks: must be array`);
      } else {
        text.blocks.forEach((b, i) => {
          const e = validateBlock(b, `${path}.text.blocks[${i}]`);
          if (e) errs.push(e);
        });
      }
    }
  }
  return errs;
};

const validateChapter = (chapter, path) => {
  if (!isPlainObject(chapter)) return [`${path}: chapter must be an object`];
  const errs = [];
  if (!chapter.chapterTitle || typeof chapter.chapterTitle !== "string")
    errs.push(`${path}.chapterTitle: required string`);
  if (chapter.content !== undefined) {
    if (!Array.isArray(chapter.content))
      errs.push(`${path}.content: must be array`);
    else
      chapter.content.forEach((p, i) =>
        errs.push(...validatePage(p, `${path}.content[${i}]`)),
      );
  }
  return errs;
};

const validateLesson = (lesson, path) => {
  if (!isPlainObject(lesson)) return [`${path}: lesson must be an object`];
  const errs = [];
  if (!lesson.lessonTitle || typeof lesson.lessonTitle !== "string")
    errs.push(`${path}.lessonTitle: required string`);
  if (lesson.chapters !== undefined) {
    if (!Array.isArray(lesson.chapters))
      errs.push(`${path}.chapters: must be array`);
    else
      lesson.chapters.forEach((c, i) =>
        errs.push(...validateChapter(c, `${path}.chapters[${i}]`)),
      );
  }
  return errs;
};

const validateCoursePayload = (body) => {
  const errs = [];
  if (!isPlainObject(body)) return ["payload must be an object"];
  const { course, lessons } = body;

  if (!isPlainObject(course)) {
    errs.push("course: required object");
  } else {
    if (!course.courseName || typeof course.courseName !== "string")
      errs.push("course.courseName: required string");
    if (!course.tagLine || typeof course.tagLine !== "string")
      errs.push("course.tagLine: required string");
    if (course.price !== undefined && typeof course.price !== "number")
      errs.push("course.price: must be number");
    
    if (
      course.skillsGained !== undefined &&
      !Array.isArray(course.skillsGained)
    )
      errs.push("course.skillsGained: must be array");
    if (
      course.metaKeywords !== undefined &&
      !Array.isArray(course.metaKeywords)
    )
      errs.push("course.metaKeywords: must be array");
    if (course.courseFaqs !== undefined) {
      if (!Array.isArray(course.courseFaqs))
        errs.push("course.courseFaqs: must be array");
      else
        course.courseFaqs.forEach((f, i) => {
          if (!isPlainObject(f))
            errs.push(`course.courseFaqs[${i}]: must be object`);
          else {
            if (typeof f.question !== "string")
              errs.push(`course.courseFaqs[${i}].question: must be string`);
            if (typeof f.answer !== "string")
              errs.push(`course.courseFaqs[${i}].answer: must be string`);
          }
        });
    }
    if (!course?.courseCategory) {
      errs.push("course.courseCategory: must be an array of category ids or names");
    }
  }

  if (lessons !== undefined) {
    if (!Array.isArray(lessons)) {
      errs.push("lessons: must be array");
    } else {
      lessons.forEach((l, i) =>
        errs.push(...validateLesson(l, `lessons[${i}]`)),
      );
    }
  }

  return errs;
};

/* -------------------------------------------------------------------------- */
/*  Create full course from JSON                                                */
/* -------------------------------------------------------------------------- */

const normalizeBlock = (block) => {
  if (!isPlainObject(block)) return block;
  if (block.type === "extraCues") {
    return { ...block, data: normalizeExtraCue(block.data) };
  }
  return block;
};

const normalizePageItem = (page, fallbackIndex) => {
  if (!isPlainObject(page))
    return {
      index: fallbackIndex,
      title: "",
      contentType: "reading",
      text: { time: 0, blocks: [] },
    };
  let text;
  if (page.text && Array.isArray(page.text.blocks)) {
    text = {
      time: page.text.time || 0,
      blocks: page.text.blocks.map(normalizeBlock),
    };
  } else if (Array.isArray(page.blocks)) {
    text = { time: page.time || 0, blocks: page.blocks.map(normalizeBlock) };
  } else {
    text = { time: 0, blocks: [] };
  }
  return {
    index: typeof page.index === "number" ? page.index : fallbackIndex,
    title: page.title || "",
    contentType: page.contentType || "reading",
    text,
  };
};


export { SAMPLE_COURSE_JSON, stripComments, validateCoursePayload, normalizePageItem, isPlainObject };
