
const fileInput = document.getElementById("fileInput");
const cameraInput = document.getElementById("cameraInput");
const dropZone = document.getElementById("dropZone");
const uploadContent = document.getElementById("uploadContent");
const previewWrap = document.getElementById("previewWrap");
const previewImage = document.getElementById("previewImage");
const fileStatus = document.getElementById("fileStatus");
const analyzeButton = document.getElementById("analyzeButton");
const removeImage = document.getElementById("removeImage");

// 請替換成你的 Cloudflare Worker 網址
const WORKER_URL = "https://restless-sunset-60f5.b11207042.workers.dev";

let selectedFile = null;
let previewUrl = null;

function useFile(file) {
  if (!file) return;

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    alert("請選擇 JPG、PNG 或 WEBP 格式的圖片。");
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    alert("圖片大小超過限制，請選擇小於 10MB 的圖片。");
    return;
  }

  selectedFile = file;

  if (previewUrl) URL.revokeObjectURL(previewUrl);

  previewUrl = URL.createObjectURL(file);
  previewImage.src = previewUrl;

  uploadContent.classList.add("hidden");
  previewWrap.classList.remove("hidden");

  fileStatus.textContent = `已選擇：${file.name}`;
  analyzeButton.disabled = false;
}

function clearFile() {
  selectedFile = null;
  fileInput.value = "";
  cameraInput.value = "";

  previewImage.removeAttribute("src");

  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;

  previewWrap.classList.add("hidden");
  uploadContent.classList.remove("hidden");

  fileStatus.textContent = "尚未選擇任何圖片。";
  analyzeButton.disabled = true;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const base64 = reader.result.split(",")[1];
      resolve(base64);
    };

    reader.onerror = () => reject(
      new Error("圖片讀取失敗，請重新選擇圖片。")
    );

    reader.readAsDataURL(file);
  });
}

fileInput.addEventListener("change", event => {
  useFile(event.target.files[0]);
});

cameraInput.addEventListener("change", event => {
  useFile(event.target.files[0]);
});

removeImage.addEventListener("click", clearFile);

["dragenter", "dragover"].forEach(type => {
  dropZone.addEventListener(type, event => {
    event.preventDefault();
    dropZone.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach(type => {
  dropZone.addEventListener(type, event => {
    event.preventDefault();
    dropZone.classList.remove("dragover");
  });
});

dropZone.addEventListener("drop", event => {
  useFile(event.dataTransfer.files[0]);
});

// 開始 AI 食物辨識與營養分析
analyzeButton.addEventListener("click", async () => {
  if (!selectedFile) {
    alert("請先上傳食物圖片！");
    return;
  }

  if (WORKER_URL.startsWith("請填入")) {
    alert("請先設定 Cloudflare Worker 網址。");
    return;
  }

  try {
    analyzeButton.disabled = true;
    analyzeButton.textContent = "AI 正在分析中...";
    fileStatus.textContent = "正在辨識食物，請稍候...";

    const imageBase64 = await fileToBase64(selectedFile);

    const response = await fetch(WORKER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        imageBase64,
        mimeType: selectedFile.type
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "AI 分析失敗，請稍後再試。");
    }

    displayResults(result);

    fileStatus.textContent = "食物分析完成！";

  } catch (error) {
    console.error("分析錯誤：", error);
    alert(error.message || "發生錯誤，請稍後再試。");
    fileStatus.textContent = "分析失敗，請重新嘗試。";

  } finally {
    analyzeButton.disabled = false;
    analyzeButton.textContent = "開始分析";
  }
});

// 顯示 AI 分析結果
function displayResults(data) {
  const resultSection = document.getElementById("resultSection");

  if (!resultSection) {
    alert("找不到營養分析結果區域。");
    return;
  }

  resultSection.classList.remove("hidden");

  const fields = {
    food_name: "食物名稱",
    ingredients: "主要食材",
    calories: "熱量（kcal）",
    protein: "蛋白質（g）",
    carbs: "碳水化合物（g）",
    fat: "脂肪（g）",
    health_score: "健康評分",
    advice: "飲食建議"
  };

  let html = `
    <h2>營養分析結果</h2>
    <div class="analysis-results">
  `;

  for (const [key, label] of Object.entries(fields)) {
    let value = data[key];

    if (value === undefined || value === null) {
      value = "暫無資料";
    }

    if (Array.isArray(value)) {
      value = value.join("、");
    }

    html += `
      <div class="result-item">
        <strong>${label}</strong>
        <p>${escapeHTML(String(value))}</p>
      </div>
    `;
  }

  html += "</div>";

  resultSection.innerHTML = html;
}

function escapeHTML(value) {
  return value.replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

