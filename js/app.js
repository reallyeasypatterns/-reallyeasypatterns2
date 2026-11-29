
const list = document.getElementById("patternList");
const searchInput = document.getElementById("searchInput");
const emptyState = document.getElementById("emptyState");

let patterns = [];


/* HTML 특수문자 처리 */

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}


/* JSON 목록 불러오기 */

async function loadPatterns() {

  try {

    const response = await fetch("data/list.json", {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("list.json을 불러오지 못했습니다.");
    }

    const fileList = await response.json();

    if (!Array.isArray(fileList)) {
      throw new Error("list.json 형식이 올바르지 않습니다.");
    }

    const loadedPatterns = [];

    for (const fileName of fileList) {

      const filePath = `data/${fileName}`;

      const fileResponse = await fetch(filePath, {
        cache: "no-store"
      });

      if (!fileResponse.ok) {
        console.error(`${fileName} 파일을 불러오지 못했습니다.`);
        continue;
      }

      const data = await fileResponse.json();

      if (!Array.isArray(data.patterns)) {
        console.error(`${fileName}에 patterns 배열이 없습니다.`);
        continue;
      }

      data.patterns.forEach((pattern, index) => {

        if (!pattern.pattern_en) return;

        const sentences = Array.isArray(pattern.sentences)
          ? pattern.sentences
          : [];

        loadedPatterns.push({

          title: pattern.pattern_en,
          meaning: pattern.pattern_kr || "",
          level: pattern.level || data.level || "왕초보",
          lesson: `LESSON ${String(loadedPatterns.length + 1).padStart(2, "0")}`,
          count: sentences.length,

          filePath,
          patternIndex: index

        });

      });

    }

    patterns = loadedPatterns;

    renderPatterns();

  } catch (error) {

    console.error(error);

    list.innerHTML = `
      <p class="empty-state">
        학습 자료를 불러오지 못했습니다.
      </p>
    `;

  }

}


/* 패턴 목록 출력 */

function renderPatterns() {

  const keyword = searchInput.value.trim().toLowerCase();

  const filtered = patterns.filter(pattern => {

    const searchText =
      `${pattern.title} ${pattern.meaning}`
      .toLowerCase();

    return searchText.includes(keyword);

  });


  list.innerHTML = filtered.map((pattern, index) => {

    const levelClass =
      pattern.level === "기초" ? "basic" : "beginner";

    const highlightedTitle = escapeHtml(pattern.title)
      .replace("~", "<em>~</em>");

    return `

      <article class="pattern-card">

        <div class="card-topline">

          <span class="level-tag ${levelClass}">
            ${escapeHtml(pattern.level)}
          </span>

          <span class="lesson-number">
            ${escapeHtml(pattern.lesson)}
          </span>

        </div>

        <h3>${highlightedTitle}</h3>

        <p class="meaning">
          ${escapeHtml(pattern.meaning)}
        </p>

        <div class="card-bottom">

          <span class="sentence-count">
            문장 ${pattern.count}개 · 단어 학습
          </span>

          <button
            class="start-button"
            data-index="${patterns.indexOf(pattern)}"
          >
            학습하기 <span>→</span>
          </button>

        </div>

      </article>

    `;

  }).join("");


  emptyState.hidden = filtered.length > 0;

  const resultCount = document.getElementById("resultCount");
  const patternCount = document.getElementById("patternCount");

  if (resultCount) {
    resultCount.textContent = filtered.length;
  }

  if (patternCount) {
    patternCount.textContent = patterns.length;
  }

}


/* 검색 */

searchInput.addEventListener("input", renderPatterns);


/* 학습하기 버튼 */

list.addEventListener("click", event => {

  const button = event.target.closest(".start-button");

  if (!button) return;

  const pattern = patterns[Number(button.dataset.index)];

  if (!pattern) return;

  const params = new URLSearchParams({

    data: pattern.filePath,
    pattern: pattern.patternIndex

  });

  location.href = `quiz.html?${params.toString()}`;

});


/* 초기 실행 */

loadPatterns();
