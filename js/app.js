const list = document.getElementById("patternList");
const searchInput = document.getElementById("searchInput");
const emptyState = document.getElementById("emptyState");

const loadingState = document.getElementById("loadingState");
const loadingText = document.getElementById("loadingText");
const loadingBar = document.getElementById("loadingBar");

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


/* 로딩 UI 제어 */

function setLoading(isLoading, percent = 0, text = "학습 자료를 불러오는 중...") {
  if (!loadingState) return;

  loadingState.hidden = !isLoading;

  if (isLoading) {
    emptyState.hidden = true;
    if (loadingBar) loadingBar.style.width = `${percent}%`;
    if (loadingText) loadingText.textContent = text;
  }
}


/* JSON 목록 불러오기 (병렬 처리 + 브라우저 캐시 활용 + 진행률 표시) */

async function loadPatterns() {
  setLoading(true, 10, "목록 정보를 확인하는 중...");

  try {
    // list.json은 새 파일 추가 여부를 반영할 수 있도록 기본 캐시 또는 쿼리 버전 관리 권장
    const response = await fetch("data/list.json");

    if (!response.ok) {
      throw new Error("list.json을 불러오지 못했습니다.");
    }

    const fileList = await response.json();

    if (!Array.isArray(fileList)) {
      throw new Error("list.json 형식이 올바르지 않습니다.");
    }

    const totalFiles = fileList.length;

    if (totalFiles === 0) {
      patterns = [];
      setLoading(false);
      renderPatterns();
      return;
    }

    let completedCount = 0;
    setLoading(true, 15, `학습 자료 불러오는 중 (0/${totalFiles})`);

    // 모든 JSON 파일을 병렬로 동시에 요청 (브라우저 캐시 재사용)
    const fileResults = await Promise.all(
      fileList.map(async fileName => {
        const filePath = `data/${fileName}`;

        try {
          const fileResponse = await fetch(filePath);

          if (!fileResponse.ok) {
            console.error(`${fileName} 파일을 불러오지 못했습니다.`);
            return null;
          }

          const data = await fileResponse.json();
          return { fileName, filePath, data };
        } catch (err) {
          console.error(`${fileName} 처리 중 오류:`, err);
          return null;
        } finally {
          completedCount++;
          const percent = Math.round(15 + (completedCount / totalFiles) * 85);
          setLoading(
            true,
            percent,
            `학습 자료 불러오는 중 (${completedCount}/${totalFiles})`
          );
        }
      })
    );

    // list.json 순서대로 패턴 정리
    const loadedPatterns = [];

    for (const result of fileResults) {
      if (!result || !Array.isArray(result.data?.patterns)) {
        if (result) console.error(`${result.fileName}에 patterns 배열이 없습니다.`);
        continue;
      }

      result.data.patterns.forEach((pattern, index) => {
        if (!pattern.pattern_en) return;

        const sentences = Array.isArray(pattern.sentences)
          ? pattern.sentences
          : [];

        loadedPatterns.push({
          title: pattern.pattern_en,
          meaning: pattern.pattern_kr || "",
          level: pattern.level || result.data.level || "왕초보",
          lesson: `LESSON ${String(loadedPatterns.length + 1).padStart(2, "0")}`,
          count: sentences.length,
          filePath: result.filePath,
          patternIndex: index
        });
      });
    }

    patterns = loadedPatterns;

    // 100% 완료 바를 잠깐 보여준 뒤 목록 렌더링
    setLoading(true, 100, "완료!");
    setTimeout(() => {
      setLoading(false);
      renderPatterns();
    }, 180);

  } catch (error) {
    console.error(error);
    setLoading(false);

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
    const searchText = `
      ${pattern.title}
      ${pattern.meaning}
      ${pattern.lesson}
    `.toLowerCase();

    return searchText.includes(keyword);
  });

  list.innerHTML = filtered.map(pattern => {
    const highlightedTitle = escapeHtml(pattern.title)
      .replace("~", "<em>~</em>");

    return `
      <article class="pattern-card">
        <div class="card-topline">
          <span class="lesson-number">
            ${escapeHtml(pattern.lesson)}
          </span>
        </div>

        <h3>${highlightedTitle}</h3>

        <p class="meaning">
          ${escapeHtml(pattern.meaning)}
        </p>

        <div class="card-bottom">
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
