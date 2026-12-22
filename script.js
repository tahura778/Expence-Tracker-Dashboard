const $ = id => document.getElementById(id);
const icons = { Food:"🍔", Travel:"🚌", Shopping:"🛍️", Bills:"🧾", Salary:"💼", Other:"📦" };
let items = JSON.parse(localStorage.getItem("items") || "[]");
let editId = null, deleted = null, pie, trend, timer;

Object.keys(icons).forEach(c => {
  $("category").add(new Option(c));
  $("categoryFilter").add(new Option(c));
});

const today = () => new Date().toLocaleDateString("en-CA");
const money = n => "₹" + n.toLocaleString("en-IN");
const total = (list, type) =>
  list.filter(i => i.type === type).reduce((s, i) => s + i.amount, 0);

function save() {
  localStorage.setItem("items", JSON.stringify(items));
  render();
}

function filtered() {
  const q = $("search").value.toLowerCase();
  const m = $("monthFilter").value;
  const c = $("categoryFilter").value;
  return items
    .filter(i => i.title.toLowerCase().includes(q) &&
      (!m || i.date.startsWith(m)) && (!c || i.category === c))
    .sort((a, b) => b.date.localeCompare(a.date));
}

function button(label, action) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = action;
  return b;
}

function render() {
  const shown = filtered();
  const inc = total(shown, "income"), exp = total(shown, "expense");
  $("balance").textContent = money(inc - exp);
  $("income").textContent = money(inc);
  $("expense").textContent = money(exp);

  $("list").innerHTML = shown.length ? "" : "<li>No transactions yet ✨</li>";
  shown.forEach(i => {
    const li = document.createElement("li");
    const text = document.createElement("span");
    const info = document.createElement("small");
    text.textContent = `${icons[i.category]} ${i.title}`;
    info.textContent = `${i.category} • ${i.date}`;
    text.append(info);

    const amt = document.createElement("b");
    amt.className = i.type;
    amt.textContent = (i.type === "income" ? "+" : "-") + money(i.amount);

    li.append(text, amt,
      button("✏️", () => {
        ["title", "amount", "type", "category", "date"].forEach(k => $(k).value = i[k]);
        editId = i.id;
        $("submit").textContent = "Update";
        $("title").focus();
      }),
      button("🗑️", () => remove(i)));
    $("list").append(li);
  });

  showBudget();
  drawCharts(shown);
}

function showBudget() {
  const month = $("monthFilter").value || today().slice(0, 7);
  const spent = total(items.filter(i => i.date.startsWith(month)), "expense");
  const budget = Number($("budget").value);
  const pct = budget ? spent / budget * 100 : 0;
  $("progress").style.width = Math.min(pct, 100) + "%";
  $("progress").style.background = pct >= 100 ? "#e11d48" : pct >= 80 ? "#f59e0b" : "#16a34a";
  $("budgetText").textContent = !budget ? "Set a budget to track your spending."
    : spent > budget ? `⚠️ Over budget by ${money(spent - budget)} (${month})`
    : `${money(budget - spent)} left for ${month}`;
}

function drawCharts(shown) {
  if (!window.Chart) return;
  Chart.defaults.color = getComputedStyle(document.body).color;

  const cats = {};
  shown.filter(i => i.type === "expense")
    .forEach(i => cats[i.category] = (cats[i.category] || 0) + i.amount);

  pie?.destroy();
  pie = new Chart($("pie"), {
    type: "doughnut",
    data: { labels: Object.keys(cats), datasets: [{ data: Object.values(cats) }] },
    options: { maintainAspectRatio: false }
  });

  const months = [...new Set(items.map(i => i.date.slice(0, 7)))].sort().slice(-6);
  const series = (type, color) => ({
    label: type,
    backgroundColor: color,
    data: months.map(m => total(items.filter(i => i.date.startsWith(m)), type))
  });

  trend?.destroy();
  trend = new Chart($("trend"), {
    type: "bar",
    data: { labels: months, datasets: [series("income", "#16a34a"), series("expense", "#e11d48")] },
    options: { maintainAspectRatio: false }
  });
}

function remove(item) {
  deleted = item;
  items = items.filter(i => i.id !== item.id);
  if (editId === item.id) resetForm();
  save();
  $("toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => $("toast").hidden = true, 5000);
}

function resetForm() {
  $("form").reset();
  $("date").value = today();
  editId = null;
  $("submit").textContent = "Add";
}

$("form").onsubmit = e => {
  e.preventDefault();
  const item = {
    id: editId || Date.now(),
    title: $("title").value.trim(),
    amount: Number($("amount").value),
    type: $("type").value,
    category: $("category").value,
    date: $("date").value
  };
  items = editId ? items.map(i => i.id === editId ? item : i) : [...items, item];
  resetForm();
  save();
};

$("undo").onclick = () => {
  if (deleted) items.push(deleted);
  deleted = null;
  $("toast").hidden = true;
  save();
};

$("export").onclick = () => {
  const cell = v => {
    let s = String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const rows = [["Date", "Title", "Category", "Type", "Amount"],
    ...filtered().map(i => [i.date, i.title, i.category, i.type, i.amount])];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  a.download = "expenses.csv";
  a.click();
  URL.revokeObjectURL(a.href);
};

$("theme").onclick = () => {
  localStorage.setItem("dark", document.body.classList.toggle("dark"));
  render();
};

$("budget").oninput = () => {
  localStorage.setItem("budget", $("budget").value);
  showBudget();
};

$("search").oninput = $("monthFilter").onchange = $("categoryFilter").onchange = render;

document.body.classList.toggle("dark", localStorage.getItem("dark") === "true");
$("budget").value = localStorage.getItem("budget") || "";
resetForm();
render();