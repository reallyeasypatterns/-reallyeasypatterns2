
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

    console.log("1. 퀴즈 데이터 로딩 시작");

    const params = new URLSearchParams(window.location.search);

    const dataPath = params.get("data");
    const patternIndex = Number(params.get("pattern"));

    console.log("2. URL:", window.location.href);
    console.log("3. dataPath:", dataPath);
    console.log("4. patternIndex:", patternIndex);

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

    const requestPath = new URL(dataPath, window.location.href);

    console.log("5. 실제 JSON 요청 주소:", requestPath.href);

    const response = await fetch(requestPath, {
        cache: "no-store"
    });

    console.log("6. JSON 응답 상태:", response.status);

    if (!response.ok) {
        throw new Error("퀴즈 JSON 파일을 불러오지 못했습니다.");
    }

    const data = await response.json();

    console.log("7. JSON 데이터:", data);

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

    console.log("8. 패턴 데이터 로딩 성공:", currentPattern);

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


// 기존 문자열 형식과 객체 형식 모두 지원
function normalizeKeyword(keyword) {

    // 객체 형식
    if (
        keyword &&
        typeof keyword === "object" &&
        !Array.isArray(keyword)
    ) {

        const en = String(keyword.en || "").trim();
        const kr = String(keyword.kr || "").trim();

        if (!en || !kr) return null;

        return {
            en,
            kr
        };

    }

    // 문자열 형식
    // 예: "learn 배우다"
    // 예: "take a break 잠깐 쉬다"
    if (typeof keyword === "string") {

        const match = keyword.trim().match(
            /^(.+?)\s+([가-힣].*)$/
        );

        if (!match) return null;

        return {
            en: match[1].trim(),
            kr: match[2].trim()
        };

    }

    return null;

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
            existing =>
                normalizeText(existing) === normalizeText(value)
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
        `\\b${escapedWord}\\b`,
        "i"
    );

    return sentence.replace(regex, "_____");

}


// 선택지에 대응하는 뜻 또는 문장 찾기
function findTranslation(pool, selectedValue, sourceKey, targetKey) {

    const selected = normalizeText(selectedValue);

    const matchedItem = pool.find(item =>
        normalizeText(item[sourceKey]) === selected
    );

    return matchedItem
        ? matchedItem[targetKey]
        : "";

}


// 보기 전체의 관련 내용 저장
function createOptionMeanings(
    options,
    pool,
    sourceKey,
    targetKey
) {

    const meanings = {};

    options.forEach(option => {

        meanings[option] = findTranslation(
            pool,
            option,
            sourceKey,
            targetKey
        );

    });

    return meanings;

}


/* =========================================================
   5. 문제 해설 생성
========================================================= */

function createQuestionExplanation(
    question,
    selectedOption = null,
    isCorrect = false
) {

    let explanation = "";


    // -----------------------------------------------------
    // 오답을 선택한 경우
    // -----------------------------------------------------

    if (!isCorrect && selectedOption !== null) {

        explanation += `내가 선택한 답: ${selectedOption}`;

        const selectedMeaning =
            question.optionMeanings?.[selectedOption];

        if (selectedMeaning) {

            explanation += `\n관련 내용: ${selectedMeaning}`;

        }

        explanation += "\n\n";

    }


    // -----------------------------------------------------
    // 빈칸 문제 해설
    // -----------------------------------------------------

    if (question.kind === "blank") {

        explanation += "완성된 영어 문장\n";
        explanation += question.completedSentence;

        explanation += "\n\n문장 뜻\n";
        explanation += question.sentenceMeaning;

        explanation += "\n\n빈칸 단어\n";
        explanation += `${question.answer} = ${question.keywordMeaning}`;

        explanation += "\n\n";

    }


    // -----------------------------------------------------
    // 보기 전체 해설
    // -----------------------------------------------------

    explanation += "보기 전체 해설\n";

    question.options.forEach((option, index) => {

        const meaning =
            question.optionMeanings?.[option] || "";

        const isAnswer = option === question.answer;

        explanation += `\n${index + 1}. ${option}`;

        if (isAnswer) {
            explanation += " (정답)";
        }

        if (meaning) {
            explanation += `\n   ${question.optionMeaningLabel || "관련 내용"}: ${meaning}`;
        }

        explanation += "\n";

    });


    // -----------------------------------------------------
    // 최종 정답
    // -----------------------------------------------------

    explanation += `\n정답: ${question.answer}`;

    if (
        question.kind !== "blank" &&
        question.explanation
    ) {
        explanation += `\n${question.explanation}`;
    }

    return explanation;

}


/* =========================================================
   6. 기본 문장 퀴즈 문제 생성
========================================================= */

function createQuestions(pattern) {

    const sentences = pattern.sentences || [];

    if (sentences.length < 5) {
        throw new Error(
            "문장 퀴즈를 만들려면 문장이 최소 5개 필요합니다."
        );
    }

    const questions = [];

    const koreanPool = sentences
        .map(item => item.kr)
        .filter(Boolean);

    const englishPool = sentences
        .map(item => item.en)
        .filter(Boolean);


    // 키워드 문자열과 객체를 모두 정규화
    const normalizedKeywords = sentences.flatMap(sentence =>
        (sentence.keywords || [])
            .map(normalizeKeyword)
            .filter(Boolean)
    );

    const keywordPool = normalizedKeywords.map(
        keyword => keyword.en
    );


    // -----------------------------------------------------
    // 유형 1: 영어 문장 → 한국어 뜻 (2문제)
    // -----------------------------------------------------

    const type1Candidates = shuffleArray(sentences);

    const type1Sentences = [];

    for (const sentence of type1Candidates) {

        if (type1Sentences.length >= 2) break;

        if (!sentence.en || !sentence.kr) continue;

        const wrongAnswers = getWrongChoices(
            koreanPool,
            sentence.kr
        );

        if (wrongAnswers.length < 3) continue;

        type1Sentences.push(sentence);

        const options = makeOptions(
            sentence.kr,
            wrongAnswers
        );

        // 모든 한국어 보기의 영어 문장 저장
        const optionMeanings = createOptionMeanings(
            options,
            sentences,
            "kr",
            "en"
        );

        questions.push({

            kind: "choice",

            type: "문장 뜻 고르기",

            question: sentence.en,

            guide: "이 문장의 뜻으로 알맞은 것을 골라보세요.",

            options,

            answer: sentence.kr,

            optionMeanings,

            optionMeaningLabel: "영어 문장",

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
        sentences.filter(item =>
            item.en &&
            item.kr &&
            !usedSentences.includes(item.en)
        )
    );

    let type2Count = 0;

    for (const sentence of type2Candidates) {

        if (type2Count >= 2) break;

        const wrongAnswers = getWrongChoices(
            englishPool,
            sentence.en
        );

        if (wrongAnswers.length < 3) continue;

        const options = makeOptions(
            sentence.en,
            wrongAnswers
        );

        // 모든 영어 보기의 한국어 뜻 저장
        const optionMeanings = createOptionMeanings(
            options,
            sentences,
            "en",
            "kr"
        );

        questions.push({

            kind: "choice",

            type: "영어 문장 고르기",

            question: sentence.kr,

            guide: "이 뜻에 맞는 영어 문장을 골라보세요.",

            options,

            answer: sentence.en,

            optionMeanings,

            optionMeaningLabel: "뜻",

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
        sentences.flatMap(sentence => {

            const keywords = (sentence.keywords || [])
                .map(normalizeKeyword)
                .filter(keyword =>
                    keyword &&
                    keyword.en &&
                    keyword.kr
                );

            return keywords
                .filter(keyword => {

                    const escapedWord = keyword.en.replace(
                        /[.*+?^${}()|[\]\\]/g,
                        "\\$&"
                    );

                    const regex = new RegExp(
                        `\\b${escapedWord}\\b`,
                        "i"
                    );

                    return regex.test(sentence.en || "");

                })
                .map(keyword => ({
                    sentence,
                    keyword
                }));

        })
    );

    console.log("빈칸 문제 후보:", blankCandidates);

    let blankCreated = false;

    for (const candidate of blankCandidates) {

        const sentence = candidate.sentence;
        const keyword = candidate.keyword;

        const wrongAnswers = getWrongChoices(
            keywordPool,
            keyword.en
        );

        if (wrongAnswers.length < 3) continue;

        const options = makeOptions(
            keyword.en,
            wrongAnswers
        );

        // 빈칸이 포함된 영어 문장
        const blankSentence = makeBlankSentence(
            sentence.en,
            keyword.en
        );

        // 모든 보기의 한국어 뜻 저장
        const optionMeanings = createOptionMeanings(
            options,
            normalizedKeywords,
            "en",
            "kr"
        );

        questions.push({

            kind: "blank",

            type: "빈칸에 들어갈 단어",

            question: blankSentence,

            // 문제 화면에 표시할 한국어 뜻
            guide:
                `문장 뜻: ${sentence.kr}\n\n` +
                "빈칸에 들어갈 알맞은 단어를 골라보세요.",

            options,

            answer: keyword.en,

            optionMeanings,

            optionMeaningLabel: "뜻",

            // 정답을 선택한 후 보여줄 완성 문장
            completedSentence: sentence.en,

            // 완성 문장의 한국어 뜻
            sentenceMeaning: sentence.kr,

            // 빈칸 단어의 뜻
            keywordMeaning: keyword.kr,

            explanation:
                `"${keyword.en}"은(는) "${keyword.kr}"라는 뜻입니다.`

        });

        blankCreated = true;

        break;

    }


    console.log("전체 문장 수:", sentences.length);
    console.log("키워드 풀:", keywordPool);
    console.log("키워드 풀 개수:", keywordPool.length);
    console.log("빈칸 후보 개수:", blankCandidates.length);
    console.log("빈칸 생성 여부:", blankCreated);


    if (!blankCreated) {

        alert(
            "문장 수: " + sentences.length +
            "\n키워드 수: " + keywordPool.length +
            "\n빈칸 후보 수: " + blankCandidates.length
        );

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
   7. 단어 데이터 만들기
========================================================= */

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
   8. 단어 퀴즈 문제 생성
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

        const options = makeOptions(
            word.en,
            wrongAnswers
        );

        // 모든 영어 보기의 한국어 뜻 저장
        const optionMeanings = createOptionMeanings(
            options,
            wordPool,
            "en",
            "kr"
        );

        questions.push({

            kind: "choice",

            type: "한글 뜻 → 영어 단어",

            question: word.kr,

            guide: "이 뜻에 맞는 영어 단어를 골라보세요.",

            options,

            answer: word.en,

            optionMeanings,

            optionMeaningLabel: "뜻",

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

        const options = makeOptions(
            word.kr,
            wrongAnswers
        );

        // 모든 한국어 보기의 영어 단어 저장
        const optionMeanings = createOptionMeanings(
            options,
            wordPool,
            "kr",
            "en"
        );

        questions.push({

            kind: "choice",

            type: "영어 단어 → 한글 뜻",

            question: word.en,

            guide: "이 영어 단어의 뜻으로 알맞은 것을 골라보세요.",

            options,

            answer: word.kr,

            optionMeanings,

            optionMeaningLabel: "영어 단어",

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
   9. 퀴즈 시작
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
   10. 문제 화면 표시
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

    // 문장 뜻과 안내 문구의 줄바꿈 표시
    questionGuide.style.whiteSpace = "pre-line";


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
   11. 정답 확인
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

    feedbackSection.classList.remove(
        "correct-feedback",
        "wrong-feedback"
    );

    if (isCorrect) {

        feedbackSection.classList.add("correct-feedback");

        feedbackTitle.textContent = "정답입니다!";

        if (question.kind === "spelling") {

            feedbackDescription.textContent =
                `정답: ${question.answer}\n\n` +
                question.explanation;

        } else {

            // 정답이어도 보기 전체 해설 표시
            feedbackDescription.textContent =
                createQuestionExplanation(
                    question,
                    null,
                    true
                );

        }

    } else {

        feedbackSection.classList.add("wrong-feedback");

        feedbackTitle.textContent = "아쉬워요!";

        // 스펠링 문제와 4지선다 문제 구분
        if (question.kind === "spelling") {

            const fullAnswer =
                question.firstLetter + selectedOption;

            feedbackDescription.textContent =
                `내가 입력한 철자: ${fullAnswer}\n\n` +
                `정답: ${question.answer}\n` +
                question.explanation;

        } else {

            // 내가 선택한 답 + 보기 전체 해설 표시
            feedbackDescription.textContent =
                createQuestionExplanation(
                    question,
                    selectedOption,
                    false
                );

        }

    }

    nextButton.disabled = false;

}


/* =========================================================
   12. 스펠링 정답 확인 버튼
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
   13. 다음 문제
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
   14. 결과 화면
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
   15. 버튼 이벤트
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
   16. 최초 실행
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
