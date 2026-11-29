
/* =========================================================
   1. 기본 설정 및 상태
========================================================= */

const TOTAL_QUESTIONS = 5;

let quizData = null;
let currentPattern = null;

let quizQuestions = [];
let wordQuizQuestions = [];

let activeQuestions = [];
let activeQuizType = "pattern";

let currentQuestionIndex = 0;
let correctAnswers = 0;
let selectedAnswer = false;


/* =========================================================
   2. HTML 요소 연결
========================================================= */

// 패턴 정보
const patternTitle = document.getElementById("pattern-title");
const patternMeaning = document.getElementById("pattern-meaning");

// 퀴즈 종류
const quizLabel = document.getElementById("quiz-label");

// 진행 상황
const questionNumber = document.getElementById("question-number");
const progressCount = document.getElementById("progress-count");
const progressFill = document.getElementById("progress-fill");

// 문제 영역
const questionType = document.getElementById("question-type");
const questionText = document.getElementById("question-text");
const questionGuide = document.getElementById("question-guide");

// 선택지
const answerList = document.getElementById("answer-list");

// 스펠링 입력
const spellingSection = document.getElementById("spelling-section");
const spellingLength = document.getElementById("spelling-length");
const spellingPrefix = document.getElementById("spelling-prefix");
const spellingInput = document.getElementById("spelling-input");
const spellingSubmitButton = document.getElementById(
    "spelling-submit-button"
);

// 정답 및 오답 설명
const feedbackSection = document.getElementById("feedback-section");
const feedbackTitle = document.getElementById("feedback-title");
const feedbackDescription = document.getElementById(
    "feedback-description"
);

// 다음 문제
const nextButton = document.getElementById("next-button");

// 퀴즈 화면
const quizMain = document.querySelector(".quiz-main");

// 기본 퀴즈 결과
const resultSection = document.getElementById("result-section");
const finalScore = document.getElementById("final-score");
const correctCount = document.getElementById("correct-count");

const retryButton = document.getElementById("retry-button");
const wordQuizButton = document.getElementById("word-quiz-button");

// 단어 퀴즈 결과
const wordResultSection = document.getElementById(
    "word-result-section"
);

const wordFinalScore = document.getElementById("word-final-score");
const wordCorrectCount = document.getElementById(
    "word-correct-count"
);

const wordRetryButton = document.getElementById(
    "word-retry-button"
);


/* =========================================================
   3. 데이터 불러오기
========================================================= */

async function loadQuizData() {

    const params = new URLSearchParams(window.location.search);

    const dataPath = params.get("data");
    const patternIndex = Number(params.get("pattern"));

    if (!dataPath) {
        throw new Error("퀴즈 데이터 주소가 전달되지 않았습니다.");
    }

    if (
        !params.has("pattern") ||
        !Number.isInteger(patternIndex) ||
        patternIndex < 0
    ) {
        throw new Error("패턴 번호가 올바르지 않습니다.");
    }

    const response = await fetch(`./${dataPath}`, {
        cache: "no-store"
    });
    
    if (!response.ok) {
        throw new Error("퀴즈 JSON 파일을 불러오지 못했습니다.");
    }

    const data = await response.json();

    if (!Array.isArray(data.patterns)) {
        throw new Error("JSON에 patterns 배열이 없습니다.");
    }

    const pattern = data.patterns[patternIndex];

    if (!pattern) {
        throw new Error("해당 패턴을 찾을 수 없습니다.");
    }

    if (!Array.isArray(pattern.sentences)) {
        throw new Error("패턴의 문장 데이터가 올바르지 않습니다.");
    }

    quizData = data;
    currentPattern = pattern;

}


/* =========================================================
   4. 공통 함수
========================================================= */

// 배열 순서 섞기
function shuffleArray(array) {

    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {

        const j = Math.floor(Math.random() * (i + 1));

        [result[i], result[j]] = [result[j], result[i]];

    }

    return result;

}


// 문자열 비교용 정규화
function normalizeText(value) {

    return String(value || "").trim().toLowerCase();

}


// 중복되지 않는 오답 선택지 가져오기
function getWrongChoices(pool, correctAnswer, count = 3) {

    const correctValue = normalizeText(correctAnswer);

    const uniqueItems = [];

    pool.forEach(item => {

        if (!item) return;

        const value = String(item).trim();

        if (!value) return;

        const alreadyExists = uniqueItems.some(
            existing => normalizeText(existing) === normalizeText(value)
        );

        if (
            !alreadyExists &&
            normalizeText(value) !== correctValue
        ) {
            uniqueItems.push(value);
        }

    });

    return shuffleArray(uniqueItems).slice(0, count);

}


// 정답과 오답을 섞어 선택지 만들기
function makeOptions(correctAnswer, wrongAnswers) {

    if (wrongAnswers.length !== 3) {
        throw new Error("4지선다 선택지를 만들 수 없습니다.");
    }

    return shuffleArray([
        correctAnswer,
        ...wrongAnswers
    ]);

}


// 문장 속 특정 단어를 빈칸으로 바꾸기
function makeBlankSentence(sentence, word) {

    const escapedWord = word.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
    );

    const regex = new RegExp(
        escapedWord,
        "i"
    );

    return sentence.replace(regex, "_____");

}


/* =========================================================
   5. 기본 문장 퀴즈 문제 생성
========================================================= */

function createQuestions(pattern) {

    const sentences = pattern.sentences || [];

    if (sentences.length < 5) {
        throw new Error(
            "문장 퀴즈를 만들려면 문장이 최소 5개 필요합니다."
        );
    }

    const questions = [];

    const koreanPool = sentences.map(item => item.kr);
    const englishPool = sentences.map(item => item.en);

    const keywordPool = sentences.flatMap(item =>
        (item.keywords || []).map(keyword => keyword.en)
    );


    // -----------------------------------------------------
    // 유형 1: 영어 문장 → 한국어 뜻 (2문제)
    // -----------------------------------------------------

    const type1Candidates = shuffleArray(sentences);

    const type1Sentences = [];

    for (const sentence of type1Candidates) {

        if (type1Sentences.length >= 2) break;

        const wrongAnswers = getWrongChoices(
            koreanPool,
            sentence.kr
        );

        if (wrongAnswers.length < 3) continue;

        type1Sentences.push(sentence);

        questions.push({

            kind: "choice",

            type: "문장 뜻 고르기",

            question: sentence.en,

            guide: "이 문장의 뜻으로 알맞은 것을 골라보세요.",

            options: makeOptions(
                sentence.kr,
                wrongAnswers
            ),

            answer: sentence.kr,

            explanation:
                `"${sentence.en}"의 뜻은 "${sentence.kr}"입니다.`

        });

    }


    if (type1Sentences.length !== 2) {
        throw new Error(
            "문장 뜻 고르기 문제를 2개 만들 수 없습니다."
        );
    }


    // -----------------------------------------------------
    // 유형 2: 한국어 뜻 → 영어 문장 (2문제)
    // -----------------------------------------------------

    const usedSentences = type1Sentences.map(item => item.en);

    const type2Candidates = shuffleArray(
        sentences.filter(item => !usedSentences.includes(item.en))
    );

    let type2Count = 0;

    for (const sentence of type2Candidates) {

        if (type2Count >= 2) break;

        const wrongAnswers = getWrongChoices(
            englishPool,
            sentence.en
        );

        if (wrongAnswers.length < 3) continue;

        questions.push({

            kind: "choice",

            type: "영어 문장 고르기",

            question: sentence.kr,

            guide: "이 뜻에 맞는 영어 문장을 골라보세요.",

            options: makeOptions(
                sentence.en,
                wrongAnswers
            ),

            answer: sentence.en,

            explanation:
                `"${sentence.kr}"는 "${sentence.en}"라고 표현합니다.`

        });

        type2Count++;

    }


    if (type2Count !== 2) {
        throw new Error(
            "영어 문장 고르기 문제를 2개 만들 수 없습니다."
        );
    }


    // -----------------------------------------------------
    // 유형 3: 빈칸에 들어갈 단어 (1문제)
    // -----------------------------------------------------

    const blankCandidates = shuffleArray(
        sentences.flatMap(sentence =>
            (sentence.keywords || [])
                .filter(keyword =>
                    keyword.en &&
                    sentence.en.toLowerCase().includes(
                        keyword.en.toLowerCase()
                    )
                )
                .map(keyword => ({
                    sentence,
                    keyword
                }))
        )
    );

    let blankCreated = false;

    for (const candidate of blankCandidates) {

        const sentence = candidate.sentence;
        const keyword = candidate.keyword;

        const wrongAnswers = getWrongChoices(
            keywordPool,
            keyword.en
        );

        if (wrongAnswers.length < 3) continue;

        const blankSentence = makeBlankSentence(
            sentence.en,
            keyword.en
        );

        if (blankSentence === sentence.en) continue;

        questions.push({

            kind: "choice",

            type: "빈칸에 들어갈 단어",

            question: blankSentence,

            guide: "빈칸에 들어갈 알맞은 단어를 골라보세요.",

            options: makeOptions(
                keyword.en,
                wrongAnswers
            ),

            answer: keyword.en,

            explanation:
                `"${keyword.en}"은(는) "${keyword.kr}"라는 뜻입니다.`

        });

        blankCreated = true;

        break;

    }


    if (!blankCreated) {
        throw new Error(
            "빈칸 문제를 만들 수 없습니다. JSON의 keywords를 확인해 주세요."
        );
    }


    if (questions.length !== TOTAL_QUESTIONS) {
        throw new Error(
            "기본 퀴즈 문제를 5개 만들지 못했습니다."
        );
    }

    return shuffleArray(questions);

}



/* =========================================================
   6. 단어 데이터 만들기
========================================================= */

// 기존 문자열 형식과 객체 형식 모두 지원
function normalizeKeyword(keyword) {

    // 기존 객체 형식
    if (
        keyword &&
        typeof keyword === "object" &&
        !Array.isArray(keyword)
    ) {

        return {
            en: String(keyword.en || "").trim(),
            kr: String(keyword.kr || "").trim()
        };

    }

    // 기존 문자열 형식
    // 예: "learn 배우다"
    if (typeof keyword === "string") {

        const parts = keyword.trim().split(/\s+/);

        if (parts.length < 2) return null;

        return {
            en: parts[0],
            kr: parts.slice(1).join(" ")
        };

    }

    return null;

}


// 키워드 데이터 수집 및 중복 제거
function createWordPool(pattern) {

    const allKeywords = pattern.sentences.flatMap(sentence =>
        (sentence.keywords || [])
            .map(normalizeKeyword)
            .filter(Boolean)
    );

    const wordPool = [];
    const usedWords = new Set();

    allKeywords.forEach(keyword => {

        if (!keyword.en || !keyword.kr) return;

        const key = normalizeText(keyword.en);

        if (usedWords.has(key)) return;

        usedWords.add(key);

        wordPool.push(keyword);

    });

    return wordPool;

}


/* =========================================================
   7. 단어 퀴즈 문제 생성
========================================================= */

function createWordQuestions(pattern) {

    const wordPool = createWordPool(pattern);

    if (wordPool.length < 5) {
        throw new Error(
            "단어 퀴즈를 만들려면 서로 다른 키워드가 최소 5개 필요합니다."
        );
    }

    const englishPool = wordPool.map(word => word.en);
    const koreanPool = wordPool.map(word => word.kr);

    const selectedWords = shuffleArray(wordPool).slice(0, 5);

    const questions = [];


    // -----------------------------------------------------
    // 유형 1: 한글 뜻 → 영어 단어 (2문제)
    // -----------------------------------------------------

    selectedWords.slice(0, 2).forEach(word => {

        const wrongAnswers = getWrongChoices(
            englishPool,
            word.en
        );

        if (wrongAnswers.length < 3) {
            throw new Error(
                "한글에서 영어 단어를 고르는 선택지를 만들 수 없습니다."
            );
        }

        questions.push({

            kind: "choice",

            type: "한글 뜻 → 영어 단어",

            question: word.kr,

            guide: "이 뜻에 맞는 영어 단어를 골라보세요.",

            options: makeOptions(
                word.en,
                wrongAnswers
            ),

            answer: word.en,

            explanation:
                `"${word.kr}"는 영어로 "${word.en}"입니다.`

        });

    });


    // -----------------------------------------------------
    // 유형 2: 영어 단어 → 한글 뜻 (2문제)
    // -----------------------------------------------------

    selectedWords.slice(2, 4).forEach(word => {

        const wrongAnswers = getWrongChoices(
            koreanPool,
            word.kr
        );

        if (wrongAnswers.length < 3) {
            throw new Error(
                "영어 단어에서 한글 뜻을 고르는 선택지를 만들 수 없습니다."
            );
        }

        questions.push({

            kind: "choice",

            type: "영어 단어 → 한글 뜻",

            question: word.en,

            guide: "이 영어 단어의 뜻으로 알맞은 것을 골라보세요.",

            options: makeOptions(
                word.kr,
                wrongAnswers
            ),

            answer: word.kr,

            explanation:
                `"${word.en}"은(는) "${word.kr}"라는 뜻입니다.`

        });

    });


    // -----------------------------------------------------
    // 유형 3: 스펠링 직접 입력 (1문제)
    // -----------------------------------------------------

    const spellingWord = selectedWords[4];

    questions.push({

        kind: "spelling",

        type: "스펠링 완성하기",

        question: spellingWord.kr,

        guide: "영어 단어의 나머지 철자를 입력해 보세요.",

        answer: spellingWord.en,

        firstLetter: spellingWord.en.charAt(0),

        explanation:
            `"${spellingWord.kr}"의 영어 단어는 "${spellingWord.en}"입니다.`

    });


    if (questions.length !== TOTAL_QUESTIONS) {
        throw new Error(
            "단어 퀴즈 문제를 5개 만들지 못했습니다."
        );
    }

    return shuffleArray(questions);

}


/* =========================================================
   7. 단어 퀴즈 문제 생성
========================================================= */

function createWordQuestions(pattern) {

    const wordPool = createWordPool(pattern);

    if (wordPool.length < 5) {
        throw new Error(
            "단어 퀴즈를 만들려면 서로 다른 키워드가 최소 5개 필요합니다."
        );
    }

    const englishPool = wordPool.map(word => word.en);
    const koreanPool = wordPool.map(word => word.kr);

    const selectedWords = shuffleArray(wordPool).slice(0, 5);

    const questions = [];


    // -----------------------------------------------------
    // 유형 1: 한글 뜻 → 영어 단어 (2문제)
    // -----------------------------------------------------

    selectedWords.slice(0, 2).forEach(word => {

        const wrongAnswers = getWrongChoices(
            englishPool,
            word.en
        );

        if (wrongAnswers.length < 3) {
            throw new Error(
                "한글에서 영어 단어를 고르는 선택지를 만들 수 없습니다."
            );
        }

        questions.push({

            kind: "choice",

            type: "한글 뜻 → 영어 단어",

            question: word.kr,

            guide: "이 뜻에 맞는 영어 단어를 골라보세요.",

            options: makeOptions(
                word.en,
                wrongAnswers
            ),

            answer: word.en,

            explanation:
                `"${word.kr}"는 영어로 "${word.en}"입니다.`

        });

    });


    // -----------------------------------------------------
    // 유형 2: 영어 단어 → 한글 뜻 (2문제)
    // -----------------------------------------------------

    selectedWords.slice(2, 4).forEach(word => {

        const wrongAnswers = getWrongChoices(
            koreanPool,
            word.kr
        );

        if (wrongAnswers.length < 3) {
            throw new Error(
                "영어 단어에서 한글 뜻을 고르는 선택지를 만들 수 없습니다."
            );
        }

        questions.push({

            kind: "choice",

            type: "영어 단어 → 한글 뜻",

            question: word.en,

            guide: "이 영어 단어의 뜻으로 알맞은 것을 골라보세요.",

            options: makeOptions(
                word.kr,
                wrongAnswers
            ),

            answer: word.kr,

            explanation:
                `"${word.en}"은(는) "${word.kr}"라는 뜻입니다.`

        });

    });


    // -----------------------------------------------------
    // 유형 3: 스펠링 직접 입력 (1문제)
    // -----------------------------------------------------

    const spellingWord = selectedWords[4];

    questions.push({

        kind: "spelling",

        type: "스펠링 완성하기",

        question: spellingWord.kr,

        guide: "영어 단어의 나머지 철자를 입력해 보세요.",

        answer: spellingWord.en,

        firstLetter: spellingWord.en.charAt(0),

        explanation:
            `"${spellingWord.kr}"의 영어 단어는 "${spellingWord.en}"입니다.`

    });


    if (questions.length !== TOTAL_QUESTIONS) {
        throw new Error(
            "단어 퀴즈 문제를 5개 만들지 못했습니다."
        );
    }

    return shuffleArray(questions);

}


/* =========================================================
   8. 퀴즈 시작
========================================================= */

function startQuiz(mode = "pattern") {

    activeQuizType = mode;

    currentQuestionIndex = 0;
    correctAnswers = 0;
    selectedAnswer = false;

    // 결과 화면 닫기
    resultSection.hidden = true;
    wordResultSection.hidden = true;

    // 퀴즈 화면 표시
    quizMain.hidden = false;

    // 패턴 정보 표시
    patternTitle.textContent =
        currentPattern.pattern_en || "";

    patternMeaning.textContent =
        currentPattern.pattern_kr || "";


    try {

        if (mode === "pattern") {

            quizLabel.textContent = "PATTERN QUIZ";

            quizQuestions = createQuestions(currentPattern);

            activeQuestions = quizQuestions;

        } else {

            quizLabel.textContent = "WORD QUIZ";

            wordQuizQuestions = createWordQuestions(currentPattern);

            activeQuestions = wordQuizQuestions;

        }

        showQuestion();

    } catch (error) {

        console.error(error);

        quizMain.hidden = true;

        alert(error.message);

    }

}


/* =========================================================
   9. 문제 화면 표시
========================================================= */

function showQuestion() {

    selectedAnswer = false;

    const question = activeQuestions[currentQuestionIndex];

    const questionIndex = currentQuestionIndex + 1;

    questionNumber.textContent =
        `QUESTION ${questionIndex}`;

    progressCount.textContent =
        `${questionIndex} / ${TOTAL_QUESTIONS}`;

    progressFill.style.width =
        `${(questionIndex / TOTAL_QUESTIONS) * 100}%`;

    questionType.textContent = question.type;

    questionText.textContent = question.question;

    questionGuide.textContent = question.guide;


    // 피드백 초기화
    feedbackSection.hidden = true;

    feedbackSection.classList.remove(
        "correct-feedback",
        "wrong-feedback"
    );

    // 다음 문제 버튼 초기화
    nextButton.disabled = true;

    nextButton.textContent =
        questionIndex === TOTAL_QUESTIONS
            ? "결과 확인하기"
            : "다음 문제";


    // 기존 선택지 초기화
    answerList.innerHTML = "";


    // -----------------------------------------------------
    // 스펠링 문제
    // -----------------------------------------------------

    if (question.kind === "spelling") {

        answerList.hidden = true;
        spellingSection.hidden = false;

        const firstLetter = question.firstLetter;

        spellingPrefix.textContent = firstLetter.toUpperCase();

        spellingLength.textContent =
            question.answer.length;

        spellingInput.value = "";

        spellingInput.maxLength =
            Math.max(0, question.answer.length - 1);

        spellingInput.disabled = false;

        spellingSubmitButton.disabled = false;

        spellingInput.placeholder = "나머지 철자 입력";

        spellingInput.focus();

        return;

    }


    // -----------------------------------------------------
    // 4지선다 문제
    // -----------------------------------------------------

    spellingSection.hidden = true;
    answerList.hidden = false;

    const numberLabels = ["①", "②", "③", "④"];

    question.options.forEach((option, index) => {

        const button = document.createElement("button");

        button.className = "answer-button";
        button.type = "button";

        button.dataset.answer = option;

        const number = document.createElement("span");
        number.className = "answer-number";
        number.textContent = numberLabels[index];

        const text = document.createElement("span");
        text.className = "answer-text";
        text.textContent = option;

        button.appendChild(number);
        button.appendChild(text);

        button.addEventListener("click", () => {
            checkAnswer(button, option);
        });

        answerList.appendChild(button);

    });

}


/* =========================================================
   10. 정답 확인
========================================================= */

function checkAnswer(button, selectedOption) {

    if (selectedAnswer) return;

    selectedAnswer = true;

    const question = activeQuestions[currentQuestionIndex];

    let isCorrect = false;


    // -----------------------------------------------------
    // 스펠링 문제 채점
    // -----------------------------------------------------

    if (question.kind === "spelling") {

        const fullAnswer =
            question.firstLetter + selectedOption;

        isCorrect =
            normalizeText(fullAnswer) ===
            normalizeText(question.answer);

        // 입력 및 버튼 비활성화
        spellingInput.disabled = true;
        spellingSubmitButton.disabled = true;

    }


    // -----------------------------------------------------
    // 4지선다 문제 채점
    // -----------------------------------------------------

    else {

        isCorrect =
            selectedOption === question.answer;

        // 모든 선택지 비활성화
        const buttons = answerList.querySelectorAll(
            ".answer-button"
        );

        buttons.forEach(item => {

            item.disabled = true;

            if (item.dataset.answer === question.answer) {
                item.classList.add("correct");
            }

        });

        // 선택한 답이 오답이면 오답 표시
        if (!isCorrect && button) {
            button.classList.add("wrong");
        }

    }


    // 정답 개수 계산
    if (isCorrect) {
        correctAnswers++;
    }


    // -----------------------------------------------------
    // 피드백 표시
    // -----------------------------------------------------

    feedbackSection.hidden = false;

    if (isCorrect) {

        feedbackSection.classList.add("correct-feedback");

        feedbackTitle.textContent = "정답입니다!";

    } else {

        feedbackSection.classList.add("wrong-feedback");

        feedbackTitle.textContent = "아쉬워요!";

    }

    feedbackDescription.textContent =
        question.explanation;

    nextButton.disabled = false;

}


/* =========================================================
   11. 스펠링 정답 확인 버튼
========================================================= */

function checkSpellingAnswer() {

    if (selectedAnswer) return;

    const typedAnswer = spellingInput.value.trim();

    if (!typedAnswer) {

        alert("나머지 철자를 입력해 주세요.");

        spellingInput.focus();

        return;

    }

    checkAnswer(null, typedAnswer);

}


/* =========================================================
   12. 다음 문제
========================================================= */

function goToNextQuestion() {

    if (!selectedAnswer) return;

    currentQuestionIndex++;

    if (currentQuestionIndex >= TOTAL_QUESTIONS) {

        showResult();

    } else {

        showQuestion();

    }

}


/* =========================================================
   13. 결과 화면
========================================================= */

function showResult() {

    quizMain.hidden = true;

    const score = correctAnswers * 20;

    if (activeQuizType === "pattern") {

        // 기본 문장 퀴즈 결과
        resultSection.hidden = false;

        finalScore.textContent = score;

        correctCount.textContent =
            `${TOTAL_QUESTIONS}문제 중 ${correctAnswers}문제 정답`;

    } else {

        // 단어 퀴즈 결과
        wordResultSection.hidden = false;

        wordFinalScore.textContent = score;

        wordCorrectCount.textContent =
            `${TOTAL_QUESTIONS}문제 중 ${correctAnswers}문제 정답`;

    }

}


/* =========================================================
   14. 버튼 이벤트
========================================================= */

// 기본 퀴즈 다음 문제
nextButton.addEventListener(
    "click",
    goToNextQuestion
);


// 기본 퀴즈 다시 풀기
retryButton.addEventListener(
    "click",
    () => startQuiz("pattern")
);


// 단어 퀴즈 시작
wordQuizButton.addEventListener(
    "click",
    () => startQuiz("word")
);


// 단어 퀴즈 다시 풀기
wordRetryButton.addEventListener(
    "click",
    () => startQuiz("word")
);


// 스펠링 정답 확인
spellingSubmitButton.addEventListener(
    "click",
    checkSpellingAnswer
);


// 스펠링 입력 중 Enter 키를 누르면 정답 확인
spellingInput.addEventListener("keydown", event => {

    if (event.key === "Enter") {

        event.preventDefault();

        checkSpellingAnswer();

    }

});


/* =========================================================
   15. 최초 실행
========================================================= */

async function initializeQuiz() {

    try {

        await loadQuizData();

        startQuiz("pattern");

    } catch (error) {

        console.error(error);

        alert(
            `퀴즈를 시작할 수 없습니다.\n${error.message}`
        );

    }

}

initializeQuiz();
