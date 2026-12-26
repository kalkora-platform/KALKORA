const STORAGE_KEY = "kalkora_projects";
let editingProjectId = null;

const $ = id => document.getElementById(id);

const rupiah = value => new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
}).format(value);

function getProjects() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveProjects(projects) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
}

function addItem() {
  const container = $("itemsContainer");
  const number = container.children.length + 1;

  const item = document.createElement("div");
  item.className = "work-item";

  item.innerHTML = `
    <h4>Item Pekerjaan ${number}</h4>
    <label>Nama Pekerjaan</label>
    <input class="item-name" type="text" placeholder="Contoh: Pekerjaan pemasangan">

    <div class="item-grid">
      <div>
        <label>Volume</label>
        <input class="item-volume" type="number" min="0" step="any" value="1">
      </div>
      <div>
        <label>Satuan</label>
        <select class="item-unit">
          <option value="m²">m²</option>
          <option value="m'">m'</option>
          <option value="m³">m³</option>
          <option value="unit">Unit</option>
          <option value="titik">Titik</option>
          <option value="ls">Ls</option>
        </select>
      </div>
      <div>
        <label>Harga Satuan (Rp)</label>
        <input class="item-price" type="number" min="0" step="any" value="0">
      </div>
    </div>

    <div class="item-subtotal">Subtotal: Rp 0</div>
    <button type="button" class="remove-item">Hapus Item</button>
  `;

  container.appendChild(item);

  item.querySelectorAll("input").forEach(input => {
    input.addEventListener("input", calculate);
  });

  item.querySelector(".remove-item").addEventListener("click", () => {
    item.remove();
    calculate();
    renumberItems();
  });

  calculate();
}

function renumberItems() {
  $("itemsContainer").querySelectorAll(".work-item h4").forEach((heading, index) => {
    heading.textContent = `Item Pekerjaan ${index + 1}`;
  });
}

function readItems() {
  return [...$("itemsContainer").querySelectorAll(".work-item")].map(item => {
    const name = item.querySelector(".item-name").value.trim();
    const volume = Number(item.querySelector(".item-volume").value);
    const unit = item.querySelector(".item-unit").value;
    const price = Number(item.querySelector(".item-price").value);

    return {
      name,
      volume,
      unit,
      price,
      subtotal: volume * price
    };
  });
}

function calculate() {
  const items = readItems();
  let total = 0;

  $("itemsContainer").querySelectorAll(".work-item").forEach((item, index) => {
    const rawSubtotal = items[index]?.subtotal ?? 0;
    const subtotal = Number.isFinite(rawSubtotal) && rawSubtotal >= 0
      ? rawSubtotal
      : 0;

    total += subtotal;

    item.querySelector(".item-subtotal").textContent =
      "Subtotal: " + rupiah(subtotal);
  });

  $("grandTotal").textContent = rupiah(total);
  return total;
}

function saveProject() {
  const name = $("projectName").value.trim();
  const items = readItems();

  if (!name) {
    const message = "Masukkan nama proyek terlebih dahulu.";
    $("saveMessage").textContent = message;
    alert(message);
    $("projectName").focus();
    return;
  }

  if (!items.length || items.some(item =>
    !item.name || !Number.isFinite(item.volume) ||
    item.volume <= 0 || !Number.isFinite(item.price) ||
    item.price < 0
  )) {
    $("saveMessage").textContent =
      "Lengkapi nama, volume, dan harga setiap item dengan benar.";
    return;
  }

  try {
    const projects = getProjects();
    const budget = calculate();
    let project;
    let message;

    if (editingProjectId !== null) {
      const index = projects.findIndex(
        p => String(p.id) === String(editingProjectId)
      );

      if (index === -1) {
        $("saveMessage").textContent = "Proyek yang diedit tidak ditemukan.";
        return;
      }

      const oldProject = projects[index];
      const unchanged =
        JSON.stringify(oldProject.items) === JSON.stringify(items) &&
        Number(oldProject.budget) === budget;

      project = {
        ...oldProject,
        name,
        items,
        budget,
        ...(unchanged ? {} : { analysis: undefined })
      };

      if (!unchanged) delete project.analysis;

      projects[index] = project;
      message = "Perubahan proyek berhasil disimpan!";
    } else {
      project = {
        id: Date.now().toString(),
        name,
        items,
        budget,
        createdAt: new Date().toISOString()
      };

      projects.unshift(project);
      message = "Proyek berhasil disimpan!";
    }

    saveProjects(projects);

    populateRabProjects();

    editingProjectId = null;
    $("saveProjectBtn").textContent = "Simpan Proyek";
    $("saveMessage").textContent = message;
    $("projectName").value = "";
    $("itemsContainer").innerHTML = "";

    addItem();
    renderDashboard();
    renderProjects();
    refreshAnalysisProjectSelect(project.id);
  } catch {
    $("saveMessage").textContent =
      "Penyimpanan gagal. Periksa kapasitas penyimpanan browser.";
  }
}

function renderDashboard() {
  const projects = getProjects();

  const totalBudget = projects.reduce(
    (sum, project) => sum + Number(project.budget || 0), 0
  );

  const totalProfit = projects.reduce(
    (sum, project) => sum + Number(project.analysis?.profitValue || 0), 0
  );

  const totalSelling = projects.reduce(
    (sum, project) => sum + Number(project.analysis?.sellingPrice || 0), 0
  );

  $("totalProjects").textContent = projects.length;
  $("totalBudget").textContent = rupiah(totalBudget);
  $("totalProfit").textContent = rupiah(totalProfit);
  $("totalSelling").textContent = rupiah(totalSelling);
}

function editProject(projectId) {
  const project = getProjects().find(p => String(p.id) === String(projectId));

  if (!project) {
    alert("Proyek tidak ditemukan.");
    return;
  }

  editingProjectId = String(project.id);

  $("projectName").value = project.name;
  $("itemsContainer").innerHTML = "";

  project.items.forEach(data => {
    addItem();

    const item = $("itemsContainer").lastElementChild;
    item.querySelector(".item-name").value = data.name;
    item.querySelector(".item-volume").value = data.volume;
    item.querySelector(".item-unit").value = data.unit;
    item.querySelector(".item-price").value = data.price;
  });

  calculate();

  $("saveProjectBtn").textContent = "Simpan Perubahan";
  $("saveMessage").textContent = "Mode edit: " + project.name;

  $("projectName").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderProjects() {
  const container = $("projectList");
  const projects = getProjects();

  container.innerHTML = "";

  if (!projects.length) {
    container.textContent = "Belum ada proyek tersimpan.";
    return;
  }

  projects.forEach(project => {
    const card = document.createElement("article");
    card.className = "project-card";

    const title = document.createElement("h3");
    title.textContent = project.name;

    const count = document.createElement("p");
    count.textContent = `${project.items.length} item pekerjaan`;

    const budget = document.createElement("strong");
    budget.textContent = rupiah(project.budget);

    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.addEventListener("click", () => {
      editProject(project.id);
    });

    const remove = document.createElement("button");
    remove.textContent = "Hapus";
    remove.addEventListener("click", () => {
      if (!confirm(`Hapus proyek "${project.name}"?`)) return;

      saveProjects(getProjects().filter(p => p.id !== project.id));
      refreshAnalysisProjectSelect("active");
      renderDashboard();
      renderProjects();
    });

    card.append(title, count, budget, edit, remove);
    container.appendChild(card);
  });
}

$("addItemBtn").addEventListener("click", addItem);

$("newProjectBtn").addEventListener("click", () => {
  editingProjectId = null;

  $("projectName").value = "";
  $("itemsContainer").innerHTML = "";

  addItem();

  $("saveProjectBtn").textContent = "Simpan Proyek";
  $("saveMessage").textContent = "Siap membuat proyek baru.";

  calculate();
});

$("saveProjectBtn").addEventListener("click", saveProject);

// KALKORA: PERBAIKAN EVENT KALKULATOR PROYEK
const projectItemsContainer = $("itemsContainer");

const overheadInput = $("analysisOverhead");

if (overheadInput) {
  overheadInput.addEventListener("focus", () => {
    if (overheadInput.value === "0") {
      overheadInput.value = "";
    }
  });

  overheadInput.addEventListener("blur", () => {
    if (overheadInput.value.trim() === "") {
      overheadInput.value = "0";
      updateProfitAnalysis();
    }
  });
}


projectItemsContainer.addEventListener("focusin", event => {
  if (
    event.target.matches(".item-volume, .item-price") &&
    event.target.value === "0"
  ) {
    event.target.value = "";
  }
});


projectItemsContainer.addEventListener("input", event => {
  if (event.target.matches(".item-volume, .item-price")) {
    calculate();
  }
});

projectItemsContainer.addEventListener("change", event => {
  if (event.target.matches(".item-volume, .item-price")) {
    calculate();
  }
});

addItem();
renderDashboard();
renderProjects();

// KALKORA MATERIAL CALCULATOR
const materialContainer = document.getElementById("materialContainer");
const addMaterialBtn = document.getElementById("addMaterialBtn");
const materialGrandTotal = document.getElementById("materialGrandTotal");

function rupiahMaterial(value) {
  return "Rp" + Math.round(value).toLocaleString("id-ID");
}

function addMaterial() {
  const row = document.createElement("div");
  row.className = "work-item material-item";

  row.innerHTML = `
    <div class="item-grid">
      <input type="text" class="material-name" placeholder="Nama Material">
      <input type="text" class="material-unit" placeholder="Satuan (kg, sak, m²)">
      <input type="number" class="material-volume" placeholder="Jumlah" min="0" step="any">
      <input type="number" class="material-price" placeholder="Harga Satuan" min="0" step="any">
    </div>
    <div class="item-subtotal">
      Subtotal: <strong>Rp0</strong>
      <button type="button" class="remove-material">Hapus</button>
    </div>
  `;

  materialContainer.appendChild(row);

  row.querySelectorAll("input").forEach(input => {
    input.addEventListener("input", calculateMaterials);
  });

  row.querySelector(".remove-material").addEventListener("click", () => {
    row.remove();
    calculateMaterials();
  });

  calculateMaterials();
}

function calculateMaterials() {
  let grandTotal = 0;

  document.querySelectorAll(".material-item").forEach(row => {
    const rawVolume = Number(row.querySelector(".material-volume").value);
    const rawPrice = Number(row.querySelector(".material-price").value);

    const volume = Number.isFinite(rawVolume) && rawVolume > 0
      ? rawVolume : 0;
    const price = Number.isFinite(rawPrice) && rawPrice > 0
      ? rawPrice : 0;

    const subtotal = volume * price;
    grandTotal += subtotal;

    row.querySelector(".item-subtotal strong").textContent =
      rupiahMaterial(subtotal);
  });

  materialGrandTotal.textContent = rupiahMaterial(grandTotal);
}

if (materialContainer && addMaterialBtn && materialGrandTotal) {
  addMaterialBtn.addEventListener("click", addMaterial);
  addMaterial();
}

// KALKORA LABOR CALCULATOR
const laborContainer = document.getElementById("laborContainer");
const addLaborBtn = document.getElementById("addLaborBtn");
const laborGrandTotal = document.getElementById("laborGrandTotal");

function rupiahLabor(value) {
  return "Rp" + Math.round(value).toLocaleString("id-ID");
}

function addLabor() {
  const row = document.createElement("div");
  row.className = "work-item labor-item";

  row.innerHTML = `
    <div class="item-grid">
      <input type="text" class="labor-name" placeholder="Jenis Tenaga Kerja">
      <input type="number" class="labor-count" placeholder="Jumlah Pekerja" min="0" step="1">
      <input type="number" class="labor-wage" placeholder="Upah per Hari" min="0" step="any">
      <input type="number" class="labor-days" placeholder="Jumlah Hari" min="0" step="any">
    </div>
    <div class="item-subtotal">
      Subtotal: <strong>Rp0</strong>
      <button type="button" class="remove-labor">Hapus</button>
    </div>
  `;

  laborContainer.appendChild(row);

  row.querySelectorAll("input").forEach(input => {
    input.addEventListener("input", calculateLabor);
  });

  row.querySelector(".remove-labor").addEventListener("click", () => {
    row.remove();
    calculateLabor();
  });

  calculateLabor();
}

function calculateLabor() {
  let grandTotal = 0;

  document.querySelectorAll(".labor-item").forEach(row => {
    const rawCount = Number(row.querySelector(".labor-count").value);
    const rawWage = Number(row.querySelector(".labor-wage").value);
    const rawDays = Number(row.querySelector(".labor-days").value);

    const count = Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 0;
    const wage = Number.isFinite(rawWage) && rawWage > 0 ? rawWage : 0;
    const days = Number.isFinite(rawDays) && rawDays > 0 ? rawDays : 0;

    const subtotal = count * wage * days;
    grandTotal += subtotal;

    row.querySelector(".item-subtotal strong").textContent =
      rupiahLabor(subtotal);
  });

  laborGrandTotal.textContent = rupiahLabor(grandTotal);
}
if (laborContainer && addLaborBtn && laborGrandTotal) {
  addLaborBtn.addEventListener("click", addLabor);
  addLabor();
}

// KALKORA PROFIT & COST ANALYSIS
const analysisElements = {
  project: document.getElementById("analysisProjectCost"),
  projectSelect: document.getElementById("analysisProjectSelect"),
  material: document.getElementById("analysisMaterialCost"),
  labor: document.getElementById("analysisLaborCost"),
  direct: document.getElementById("analysisDirectCost"),
  overhead: document.getElementById("analysisOverhead"),
  method: document.getElementById("analysisMethod"),
  profit: document.getElementById("analysisProfit"),
  base: document.getElementById("analysisBaseCost"),
  profitValue: document.getElementById("analysisProfitValue"),
  selling: document.getElementById("analysisSellingPrice")
};

function readAnalysisMoney(id) {
  const element = document.getElementById(id);
  if (!element) return 0;

  return Number(element.textContent.replace(/[^\d]/g, "")) || 0;
}

function formatAnalysisMoney(value) {
  return "Rp" + Math.round(value).toLocaleString("id-ID");
}

function refreshAnalysisProjectSelect(selectedId) {
  const select = analysisElements.projectSelect;
  if (!select) return;

  const projects = getProjects();
  const currentId = selectedId || select.value;

  select.innerHTML = '<option value="active">Project Calculator Aktif</option>';

  projects.forEach(project => {
    const option = document.createElement("option");
    option.value = String(project.id);
    option.textContent = project.name;
    select.appendChild(option);
  });

  if (projects.some(project => String(project.id) === String(currentId))) {
    select.value = String(currentId);
  } else if (projects.length) {
    select.value = String(projects[0].id);
  }

  updateProfitAnalysis();
}

function updateProfitAnalysis() {
  const e = analysisElements;

  if (!e.project || !e.material || !e.labor) return;

  const selectedId = e.projectSelect ? e.projectSelect.value : "active";
  const savedProjects = getProjects();
  const selectedProject = savedProjects.find(project =>
    String(project.id) === selectedId
  );

  const projectCost = selectedProject
    ? Number(selectedProject.budget) || 0
    : readAnalysisMoney("grandTotal");
  const materialCost = readAnalysisMoney("materialGrandTotal");
  const laborCost = readAnalysisMoney("laborGrandTotal");

  const directCost = projectCost + materialCost + laborCost;

  const overheadRate = Math.max(
    0, Math.min(100, Number(e.overhead.value) || 0)
  );

  const profitRate = Math.max(
    0, Math.min(99.99, Number(e.profit.value) || 0)
  );

  const overheadCost = directCost * overheadRate / 100;
  const baseCost = directCost + overheadCost;

  let sellingPrice;
  let profitValue;

  if (e.method.value === "margin") {
    sellingPrice = baseCost / (1 - profitRate / 100);
    profitValue = sellingPrice - baseCost;
  } else {
    profitValue = baseCost * profitRate / 100;
    sellingPrice = baseCost + profitValue;
  }

  e.project.textContent = formatAnalysisMoney(projectCost);
  e.material.textContent = formatAnalysisMoney(materialCost);
  e.labor.textContent = formatAnalysisMoney(laborCost);
  e.direct.textContent = formatAnalysisMoney(directCost);
  e.base.textContent = formatAnalysisMoney(baseCost);
  e.profitValue.textContent = formatAnalysisMoney(profitValue);
  e.selling.textContent = formatAnalysisMoney(sellingPrice);
}



function getMaterialDetailItems() {
  return [...document.querySelectorAll(".material-item")].map(row => {
    const name = row.querySelector(".material-name").value.trim();
    const unit = row.querySelector(".material-unit").value.trim();
    const volume = Number(row.querySelector(".material-volume").value);
    const price = Number(row.querySelector(".material-price").value);

    if (!name || !unit || !Number.isFinite(volume) || volume <= 0 ||
        !Number.isFinite(price) || price <= 0) return null;

    return { name, unit, volume, price, subtotal: volume * price };
  }).filter(Boolean);
}

function getLaborDetailItems() {
  return [...document.querySelectorAll(".labor-item")].map(row => {
    const name = row.querySelector(".labor-name").value.trim();
    const count = Number(row.querySelector(".labor-count").value);
    const wage = Number(row.querySelector(".labor-wage").value);
    const days = Number(row.querySelector(".labor-days").value);

    if (!name || !Number.isFinite(count) || count <= 0 ||
        !Number.isFinite(wage) || wage <= 0 ||
        !Number.isFinite(days) || days <= 0) return null;

    return { name, count, wage, days, subtotal: count * wage * days };
  }).filter(Boolean);
}

function saveAnalysisToProject() {
  const message = document.getElementById("analysisSaveMessage");
  const selectedId = analysisElements.projectSelect
    ? analysisElements.projectSelect.value
    : "active";

  if (selectedId === "active") {
    message.textContent = "Pilih proyek tersimpan terlebih dahulu.";
    return;
  }

  updateProfitAnalysis();

  const projects = getProjects();
  const project = projects.find(item => String(item.id) === selectedId);

  if (!project) {
    message.textContent = "Proyek tidak ditemukan.";
    return;
  }

  const overheadRate = Number(analysisElements.overhead.value) || 0;
  const profitRate = Number(analysisElements.profit.value) || 0;

  project.analysis = {
    projectCost: readAnalysisMoney("analysisProjectCost"),
    materialCost: readAnalysisMoney("analysisMaterialCost"),
    laborCost: readAnalysisMoney("analysisLaborCost"),
    directCost: readAnalysisMoney("analysisDirectCost"),
    overheadRate,
    method: analysisElements.method.value,
    profitRate,
    baseCost: readAnalysisMoney("analysisBaseCost"),
    profitValue: readAnalysisMoney("analysisProfitValue"),
    sellingPrice: readAnalysisMoney("analysisSellingPrice"),
    materialItems: getMaterialDetailItems(),
    laborItems: getLaborDetailItems(),
    updatedAt: new Date().toISOString()
  };

  try {
    saveProjects(projects);
    renderDashboard();
    renderProjects();

    if (typeof updateRabSummary === "function") {
      updateRabSummary();
    }

    message.textContent = "Analisis keuangan berhasil disimpan!";
  } catch {
    message.textContent = "Gagal menyimpan analisis.";
  }
}

if (
  analysisElements.project &&
  analysisElements.overhead &&
  analysisElements.method &&
  analysisElements.profit
) {
  if (analysisElements.projectSelect) {
    refreshAnalysisProjectSelect();
    analysisElements.projectSelect.addEventListener("change", updateProfitAnalysis);
  }

  analysisElements.overhead.addEventListener("input", updateProfitAnalysis);
  analysisElements.profit.addEventListener("input", updateProfitAnalysis);
  analysisElements.method.addEventListener("change", updateProfitAnalysis);

  document.addEventListener("input", updateProfitAnalysis);
  document.addEventListener("click", updateProfitAnalysis);

  updateProfitAnalysis();
}


const saveAnalysisButton = document.getElementById("saveAnalysisBtn");
if (saveAnalysisButton) {
  saveAnalysisButton.addEventListener("click", saveAnalysisToProject);
}

// =====================================
// KALKORA BACKUP & RESTORE
// =====================================

const backupDataBtn = document.getElementById("backupDataBtn");
const restoreDataBtn = document.getElementById("restoreDataBtn");
const restoreFileInput = document.getElementById("restoreFileInput");
const backupMessage = document.getElementById("backupMessage");

if (backupDataBtn) {
  backupDataBtn.addEventListener("click", () => {
    try {
      const backup = {
        app: "KALKORA",
        type: "project-backup",
        version: 1,
        exportedAt: new Date().toISOString(),
        projects: getProjects()
      };

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      const projectLabel = backup.projects.length === 1
        ? backup.projects[0].name
        : "Semua-Proyek";

      const safeProjectName = projectLabel
        .replace(/[^\w\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-");

      link.download = `KALKORA-${safeProjectName}-${new Date().toISOString().slice(0, 10)}.json`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      if (backupMessage) {
        backupMessage.textContent = "Backup berhasil dibuat!";
      }
    } catch (error) {
      if (backupMessage) {
        backupMessage.textContent = "Gagal membuat backup.";
      }
    }
  });
}

if (restoreDataBtn && restoreFileInput) {
  restoreDataBtn.addEventListener("click", () => {
    restoreFileInput.click();
  });

  restoreFileInput.addEventListener("change", async () => {
    const file = restoreFileInput.files[0];

    if (!file) return;

    try {
      const backup = JSON.parse(await file.text());

      const validBackup =
        backup.app === "KALKORA" &&
        backup.type === "project-backup" &&
        backup.version === 1 &&
        Array.isArray(backup.projects) &&
        backup.projects.every(project =>
          project &&
          project.id !== undefined &&
          typeof project.name === "string" &&
          Array.isArray(project.items) &&
          Number.isFinite(Number(project.budget)) &&
          project.items.every(item =>
            item &&
            typeof item.name === "string" &&
            Number.isFinite(Number(item.volume)) &&
            typeof item.unit === "string" &&
            Number.isFinite(Number(item.price))
          )
        );

      if (!validBackup) {
        throw new Error("Format backup tidak valid.");
      }

      const approved = confirm(
        "Restore akan mengganti seluruh data proyek saat ini. Pastikan Anda sudah membuat backup terbaru. Lanjutkan?"
      );

      if (!approved) {
        if (backupMessage) {
          backupMessage.textContent = "Restore dibatalkan.";
        }
        return;
      }

      saveProjects(backup.projects);
      refreshAnalysisProjectSelect("active");
      renderDashboard();
      renderProjects();

      if (backupMessage) {
        backupMessage.textContent =
          "Restore berhasil! Data proyek telah dipulihkan.";
      }

    } catch (error) {
      if (backupMessage) {
        backupMessage.textContent =
          "Restore gagal. File tidak valid atau tidak dapat dibaca.";
      }
    } finally {
      restoreFileInput.value = "";
    }
  });
}

// =====================================
// KALKORA RAB PROJECT INTEGRATION
// =====================================

const rabProjectSelect = document.getElementById("rabProjectSelect");
const rabItemsContainer = document.getElementById("rabItemsContainer");

function populateRabProjects() {
  if (!rabProjectSelect) return;

  const projects = getProjects();
  rabProjectSelect.innerHTML =
    '<option value="">Pilih proyek tersimpan</option>';

  projects.forEach(project => {
    const option = document.createElement("option");
    option.value = String(project.id);
    option.textContent = project.name;
    rabProjectSelect.appendChild(option);
  });
}

function formatRabMoney(value) {
  return "Rp " + Math.round(Number(value) || 0)
    .toLocaleString("id-ID");
}


function getRabManualItems() {
  const result = [];

  rabItemsContainer.querySelectorAll(".rab-item").forEach(row => {
    const inputs = row.querySelectorAll("input");
    if (inputs.length < 4) return;

    const name = inputs[0].value.trim();
    const volume = Number(inputs[1].value);
    const unit = inputs[2].value.trim();
    const priceText = inputs[3].value.trim();
    const price = Number(priceText);

    if (
      name &&
      unit &&
      volume > 0 &&
      priceText !== "" &&
      Number.isFinite(volume) &&
      Number.isFinite(price) &&
      price >= 0
    ) {
      result.push({
        name,
        volume,
        unit,
        price,
        subtotal: volume * price
      });
    }
  });

  return result;
}

function calculateRabTotals(project, manualItems = []) {
  const analysis = project?.analysis || {};

  const projectSubtotal = (project?.items || []).reduce(
    (sum, item) =>
      sum + Number(item.subtotal ?? item.volume * item.price),
    0
  );

  const manualSubtotal = manualItems.reduce(
    (sum, item) => sum + item.subtotal,
    0
  );

  const subtotal = projectSubtotal + manualSubtotal;

  const projectCost = Number(
    analysis.projectCost ?? project?.budget ?? projectSubtotal
  );

  const materialCost = Number(analysis.materialCost || 0);
  const laborCost = Number(analysis.laborCost || 0);

  const savedDirectCost = Number(
    analysis.directCost ?? (projectCost + materialCost + laborCost)
  );

  const directCost = savedDirectCost + manualSubtotal;
  const overheadRate = Number(analysis.overheadRate || 0);
  const overhead = directCost * overheadRate / 100;
  const baseCost = directCost + overhead;

  const profitRate = Number(analysis.profitRate || 0);
  let profit = 0;
  let grandTotal = baseCost;

  if (analysis.method === "margin" && profitRate >= 0 && profitRate < 100) {
    grandTotal = baseCost / (1 - profitRate / 100);
    profit = grandTotal - baseCost;
  } else {
    profit = baseCost * profitRate / 100;
    grandTotal = baseCost + profit;
  }

  return { subtotal, directCost, overhead, profit, grandTotal };
}

function updateRabSummary() {
  const selectedId = rabProjectSelect?.value || "";
  const project = getProjects().find(
    item => String(item.id) === String(selectedId)
  );

  const totals = calculateRabTotals(project, getRabManualItems());

  document.getElementById("rabSubtotal").textContent =
    formatRabMoney(totals.subtotal);
  document.getElementById("rabOverhead").textContent =
    formatRabMoney(totals.overhead);
  document.getElementById("rabProfit").textContent =
    formatRabMoney(totals.profit);
  document.getElementById("rabGrandTotal").textContent =
    formatRabMoney(totals.grandTotal);

  const analysis = project?.analysis || {};
  const materialItems = analysis.materialItems || [];
  const laborItems = analysis.laborItems || [];

  const materialContainer = document.getElementById("rabMaterialDetails");
  const laborContainer = document.getElementById("rabLaborDetails");
  const materialTotal = document.getElementById("rabMaterialTotal");
  const laborTotal = document.getElementById("rabLaborTotal");

  if (materialContainer) {
    materialContainer.innerHTML = "";
    if (materialItems.length) {
      materialItems.forEach(item => {
        const line = document.createElement("p");
        line.textContent =
          `${item.name} — ${item.volume} ${item.unit} × ` +
          `${formatRabMoney(item.price)} = ${formatRabMoney(item.subtotal)}`;
        materialContainer.appendChild(line);
      });
    } else if (Number(analysis.materialCost || 0) > 0) {
      const note = document.createElement("p");
      note.textContent = "Rincian belum tersimpan. Simpan ulang Analisis Proyek.";
      materialContainer.appendChild(note);
    } else {
      materialContainer.textContent = "Belum ada rincian material.";
    }
  }

  if (laborContainer) {
    laborContainer.innerHTML = "";
    if (laborItems.length) {
      laborItems.forEach(item => {
        const line = document.createElement("p");
        line.textContent =
          `${item.name} — ${item.count} pekerja × ${item.days} hari × ` +
          `${formatRabMoney(item.wage)}/hari = ${formatRabMoney(item.subtotal)}`;
        laborContainer.appendChild(line);
      });
    } else if (Number(analysis.laborCost || 0) > 0) {
      const note = document.createElement("p");
      note.textContent = "Rincian belum tersimpan. Simpan ulang Analisis Proyek.";
      laborContainer.appendChild(note);
    } else {
      laborContainer.textContent = "Belum ada rincian tenaga kerja.";
    }
  }

  if (materialTotal) {
    materialTotal.textContent = "Total Material: " +
      formatRabMoney(
        materialItems.reduce((sum, item) => sum + Number(item.subtotal || 0), 0)
        || Number(analysis.materialCost || 0)
      );
  }

  if (laborTotal) {
    laborTotal.textContent = "Total Tenaga Kerja: " +
      formatRabMoney(
        laborItems.reduce((sum, item) => sum + Number(item.subtotal || 0), 0)
        || Number(analysis.laborCost || 0)
      );
  }
}

function loadRabProject(projectId) {
  if (!rabItemsContainer) return;

  const project = getProjects().find(
    item => String(item.id) === String(projectId)
  );

  if (!project) return;

  document.getElementById("rabProjectName").value = project.name;
  rabItemsContainer.innerHTML = "";

  project.items.forEach(data => {
    const row = document.createElement("div");
    row.className = "rab-item";

    const label = document.createElement("p");
    label.textContent = data.name;

    const detail = document.createElement("p");
    detail.textContent =
      `${data.volume} ${data.unit} × ${formatRabMoney(data.price)}`;

    const total = document.createElement("strong");
    total.textContent = formatRabMoney(
      data.subtotal ?? data.volume * data.price
    );

    row.append(label, detail, total);
    rabItemsContainer.appendChild(row);
  });

  updateRabSummary();
}

if (rabProjectSelect) {
  populateRabProjects();

  rabProjectSelect.addEventListener("change", event => {
    loadRabProject(event.target.value);
  });
}

const rabAddItemBtn = document.getElementById("rabAddItemBtn");

if (rabAddItemBtn) {
  rabAddItemBtn.addEventListener("click", () => {
    const row = document.createElement("div");
    row.className = "rab-item";

    const name = document.createElement("input");
    name.type = "text";
    name.placeholder = "Nama pekerjaan";

    const volume = document.createElement("input");
    volume.type = "number";
    volume.min = "0";
    volume.placeholder = "Volume";

    const unit = document.createElement("input");
    unit.type = "text";
    unit.placeholder = "Satuan";

    const price = document.createElement("input");
    price.type = "number";
    price.min = "0";
    price.placeholder = "Harga satuan";

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "add-btn";
    remove.textContent = "Hapus";
    remove.addEventListener("click", () => row.remove());

    row.append(name, volume, unit, price, remove);
    rabItemsContainer.appendChild(row);
  });
}


if (rabItemsContainer) {
  rabItemsContainer.addEventListener("input", updateRabSummary);
  rabItemsContainer.addEventListener("click", updateRabSummary);
}

// =====================================
// KALKORA PROFESSIONAL RAB PDF
// =====================================

const rabGenerateBtn = document.getElementById("rabGenerateBtn");

if (rabGenerateBtn) {
  rabGenerateBtn.addEventListener("click", async () => {
    const message = document.getElementById("rabMessage");

    try {
      if (!window.jspdf || !window.jspdf.jsPDF) {
        throw new Error("Library PDF belum berhasil dimuat. Periksa koneksi internet.");
      }

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF("p", "mm", "a4");

      const selectedId = rabProjectSelect?.value || "";
      const project = getProjects().find(
        p => String(p.id) === String(selectedId)
      );

      const manualItems = getRabManualItems();

      const items = [
        ...(project?.items || []),
        ...manualItems
      ];

      if (items.length === 0) {
        throw new Error("Belum ada rincian pekerjaan.");
      }

      const totals = calculateRabTotals(project, manualItems);
      const { subtotal, directCost, overhead, profit, grandTotal } = totals;

      const analysis = project?.analysis || {};
      const materialItems = analysis.materialItems || [];
      const laborItems = analysis.laborItems || [];

      const materialSubtotal = materialItems.reduce(
        (sum, item) => sum + Number(item.subtotal || 0),
        0
      ) || Number(analysis.materialCost || 0);

      const laborSubtotal = laborItems.reduce(
        (sum, item) => sum + Number(item.subtotal || 0),
        0
      ) || Number(analysis.laborCost || 0);

      const money = value =>
        "Rp " + Math.round(value).toLocaleString("id-ID");

      const getValue = id =>
        document.getElementById(id)?.value.trim() || "-";

      const projectName = getValue("rabProjectName");
      const quoteNumber = getValue("rabNumber");
      const date = getValue("rabDate");
      const location = getValue("rabLocation");
      const provider = document.getElementById("rabProvider")?.value.trim() || "Nama Perusahaan / Penyedia Jasa";
      const client = getValue("rabClient");
      const company = getValue("rabCompany");
      const contact = getValue("rabContact");

      const pageWidth = 210;
      const left = 14;
      const right = 196;

      // Logo resmi KALKORA
      const logo = new Image();
      logo.src = "assets/kalkora-logo.png";

      await new Promise((resolve, reject) => {
        logo.onload = resolve;
        logo.onerror = reject;
      });

      const canvas = document.createElement("canvas");
      canvas.width = logo.naturalWidth;
      canvas.height = logo.naturalHeight;

      const context = canvas.getContext("2d");
      context.drawImage(logo, 0, 0);

      const logoData = canvas.toDataURL("image/png");

      doc.addImage(logoData, "PNG", left, 12, 55, 0);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.setTextColor(41, 75, 64);
      doc.text("RENCANA ANGGARAN BIAYA", right, 20, {
        align: "right"
      });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text("PENAWARAN PROYEK", right, 26, {
        align: "right"
      });

      doc.setDrawColor(213, 166, 83);
      doc.setLineWidth(0.8);
      doc.line(left, 35, right, 35);

      let y = 45;

      // Informasi penawaran dan klien dalam dua kolom
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(41, 75, 64);
      doc.text("INFORMASI PENAWARAN", left, y);
      doc.text("INFORMASI KLIEN", 108, y);

      y += 7;

      function detailAt(label, value, labelX, valueX, valueWidth, rowY) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(41, 75, 64);
        doc.text(label, labelX, rowY);

        doc.setFont("helvetica", "normal");
        doc.setTextColor(50, 50, 50);

        const lines = doc.splitTextToSize(
          String(value || "-"),
          valueWidth
        );

        doc.text(lines, valueX, rowY);
        return Math.max(5.5, lines.length * 3.8);
      }

      const offerDetails = [
        ["Nomor Penawaran", quoteNumber],
        ["Tanggal", date],
        ["Nama Proyek", projectName],
        ["Lokasi", location]
      ];

      const clientDetails = [
        ["Nama Klien", client],
        ["Perusahaan", company],
        ["Kontak", contact]
      ];

      for (let i = 0; i < offerDetails.length; i++) {
        const offerHeight = detailAt(
          offerDetails[i][0], offerDetails[i][1],
          left, 48, 54, y
        );

        const clientHeight = clientDetails[i]
          ? detailAt(
              clientDetails[i][0], clientDetails[i][1],
              108, 137, 60, y
            )
          : 0;

        y += Math.max(offerHeight, clientHeight) + 1.2;
      }

      y += 3;

            // Header tabel
      function tableHeader() {
        doc.setFillColor(41, 75, 64);
        doc.rect(left, y, 182, 9, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(255, 255, 255);

        doc.text("No", 17, y + 6);
        doc.text("Uraian Pekerjaan", 27, y + 6);
        doc.text("Volume", 112, y + 6, { align: "right" });
        doc.text("Sat.", 122, y + 6);
        doc.text("Harga Satuan", 166, y + 6, { align: "right" });
        doc.text("Jumlah", 194, y + 6, { align: "right" });

        y += 9;
      }

      tableHeader();

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(45, 45, 45);

      items.forEach((item, index) => {
        const description = doc.splitTextToSize(
          String(item.name || "-"),
          76
        );

        const rowHeight = Math.max(9, description.length * 4.5 + 3);

        if (y + rowHeight > 265) {
          doc.addPage();
          y = 20;
          tableHeader();
        }

        doc.setDrawColor(220, 229, 218);
        doc.line(left, y + rowHeight, right, y + rowHeight);

        doc.text(String(index + 1), 17, y + 6);
        doc.text(description, 27, y + 6);

        doc.text(String(item.volume), 112, y + 6, {
          align: "right"
        });

        doc.text(String(item.unit || "-"), 122, y + 6);

        doc.text(
          money(Number(item.price)),
          166,
          y + 6,
          { align: "right" }
        );

        doc.text(
          money(Number(item.subtotal ?? item.volume * item.price)),
          194,
          y + 6,
          { align: "right" }
        );

        y += rowHeight;
      });

      // Rincian material dan tenaga kerja
      function detailSection(title, rows, type) {
        if (!rows.length) return;

        if (y + 18 > 278) {
          doc.addPage();
          y = 20;
        }

        y += 4;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.setTextColor(41, 75, 64);
        doc.text(title, left, y);
        y += 5;

        rows.forEach((item, index) => {
          let description;

          if (type === "material") {
            description =
              `${index + 1}. ${item.name} - ${item.volume} ${item.unit} x ` +
              `${money(item.price)} / satuan`;
          } else {
            description =
              `${index + 1}. ${item.name} - ${item.count} pekerja x ` +
              `${item.days} hari x ${money(item.wage)} / hari`;
          }

          const lines = doc.splitTextToSize(description, 145);
          const rowHeight = Math.max(6, lines.length * 4 + 2);

          if (y + rowHeight > 278) {
            doc.addPage();
            y = 20;
          }

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(45, 45, 45);
          doc.text(lines, left + 2, y + 4);

          doc.text(
            money(Number(item.subtotal || 0)),
            right,
            y + 4,
            { align: "right" }
          );

          doc.setDrawColor(220, 229, 218);
          doc.line(left, y + rowHeight, right, y + rowHeight);
          y += rowHeight;
        });
      }

      detailSection("RINCIAN MATERIAL", materialItems, "material");
      detailSection("RINCIAN TENAGA KERJA", laborItems, "labor");

      // Rekapitulasi
      if (y + 55 > 278) {
        doc.addPage();
        y = 20;
      }

      y += 5;

      doc.setDrawColor(213, 166, 83);
      doc.line(105, y, right, y);

      y += 5;

      function totalLine(label, value, emphasized = false) {
        doc.setFont("helvetica", emphasized ? "bold" : "normal");
        doc.setFontSize(emphasized ? 11 : 9);
        doc.setTextColor(41, 75, 64);

        doc.text(label, 108, y);
        doc.text(money(value), right, y, { align: "right" });

        y += emphasized ? 7 : 5;
      }

      totalLine("Total Pekerjaan", subtotal);
      totalLine("Total Material", materialSubtotal);
      totalLine("Total Tenaga Kerja", laborSubtotal);
      totalLine("Total Biaya Langsung", directCost);
      totalLine("Overhead", overhead);
      totalLine("Keuntungan", profit, true);

      doc.setDrawColor(213, 166, 83);
      doc.line(105, y - 6, right, y - 6);

      totalLine("HARGA PENAWARAN", grandTotal, true);

      // Area tanda tangan
      if (y + 28 > 278) {
        doc.addPage();
        y = 25;
      }

      y += 6;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(60, 60, 60);

      doc.text("Hormat kami,", 35, y);
      doc.text("Persetujuan Klien,", 145, y);

      doc.text(provider || "Nama Perusahaan / Penyedia Jasa", 35, y + 20);
      doc.text("(____________________)", 145, y + 20);

      // Footer setiap halaman
      const pageCount = doc.internal.getNumberOfPages();

      for (let page = 1; page <= pageCount; page++) {
        doc.setPage(page);

        doc.setDrawColor(220, 229, 218);
        doc.line(left, 283, right, 283);

        doc.setFontSize(8);
        doc.setTextColor(120, 146, 123);

        doc.text(
          "SMART PROJECT ESTIMATION | Powered by VELQOR",
          left,
          289
        );

        doc.text(
          `Halaman ${page} / ${pageCount}`,
          right,
          289,
          { align: "right" }
        );
      }

      const safeName = projectName
        .replace(/[^a-z0-9]/gi, "-")
        .replace(/-+/g, "-");

      doc.save(`KALKORA-RAB-${safeName}.pdf`);

      message.textContent = "PDF berhasil dibuat.";
    } catch (error) {
      console.error("RAB PDF Error:", error);
      message.textContent = error.message || "Gagal membuat PDF.";
    }
  });
}
