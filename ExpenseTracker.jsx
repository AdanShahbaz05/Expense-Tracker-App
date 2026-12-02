import { useState, useEffect, useMemo } from "react";

/*
 EXPENSE TRACKER – 20 FUNCTIONALITIES (frontend only)
 1 Add transaction        2 Edit transaction      3 Delete transaction
 4 Form validation        5 Categories            6 Income / Expense type
 7 Balance summary        8 Search                9 Filter by category
 10 Filter by month       11 Sort (date/amount)   12 Category breakdown chart
 13 Set monthly budget    14 Budget progress bar  15 Over-budget warning
 16 localStorage persist  17 Export CSV           18 Dark mode
 19 Undo delete           20 Clear all (confirm) + payment method field
*/

const CATS = ["Food", "Transport", "Shopping", "Bills", "Health", "Entertainment", "Salary", "Other"];
const PAY = ["Cash", "Card", "UPI", "Bank"];
const today = () => new Date().toISOString().slice(0, 10);
const empty = { title: "", amount: "", type: "expense", category: "Food", date: today(), method: "Cash", note: "" };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const money = (n) => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export default function ExpenseTracker() {
  const [items, setItems] = useState(() => load("et_items", []));
  const [budget, setBudget] = useState(() => load("et_budget", 0));
  const [dark, setDark] = useState(() => load("et_dark", false));
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [errors, setErrors] = useState({});
  const [search, setSearch] = useState("");
  const [fCat, setFCat] = useState("All");
  const [fMonth, setFMonth] = useState("");
  const [sort, setSort] = useState("date-desc");
  const [undo, setUndo] = useState(null);

  useEffect(() => localStorage.setItem("et_items", JSON.stringify(items)), [items]);
  useEffect(() => localStorage.setItem("et_budget", JSON.stringify(budget)), [budget]);
  useEffect(() => localStorage.setItem("et_dark", JSON.stringify(dark)), [dark]);
  useEffect(() => { if (undo) { const t = setTimeout(() => setUndo(null), 6000); return () => clearTimeout(t); } }, [undo]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const validate = () => {
    const e = {};
    if (!form.title.trim()) e.title = "Title is required";
    if (!(Number(form.amount) > 0)) e.amount = "Enter an amount greater than 0";
    if (!form.date) e.date = "Pick a date";
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    const rec = { ...form, amount: Number(form.amount), title: form.title.trim() };
    if (editId) setItems(items.map((i) => (i.id === editId ? { ...rec, id: editId } : i)));
    else setItems([{ ...rec, id: Date.now() }, ...items]);
    setForm(empty); setEditId(null); setErrors({});
  };

  const edit = (i) => { setForm({ ...i, amount: String(i.amount) }); setEditId(i.id); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const remove = (i) => { setItems(items.filter((x) => x.id !== i.id)); setUndo(i); };
  const undoDelete = () => { setItems([undo, ...items]); setUndo(null); };
  const clearAll = () => { if (window.confirm("Delete ALL transactions? This cannot be undone.")) setItems([]); };

  const shown = useMemo(() => {
    let r = items.filter((i) =>
      (fCat === "All" || i.category === fCat) &&
      (!fMonth || i.date.startsWith(fMonth)) &&
      (i.title + i.note).toLowerCase().includes(search.toLowerCase()));
    const [k, d] = sort.split("-");
    r.sort((a, b) => {
      const x = k === "date" ? a.date.localeCompare(b.date) : a.amount - b.amount;
      return d === "asc" ? x : -x;
    });
    return r;
  }, [items, search, fCat, fMonth, sort]);

  const income = shown.filter((i) => i.type === "income").reduce((s, i) => s + i.amount, 0);
  const expense = shown.filter((i) => i.type === "expense").reduce((s, i) => s + i.amount, 0);

  const thisMonth = today().slice(0, 7);
  const monthSpent = items.filter((i) => i.type === "expense" && i.date.startsWith(thisMonth)).reduce((s, i) => s + i.amount, 0);
  const pct = budget > 0 ? Math.min(100, (monthSpent / budget) * 100) : 0;
  const over = budget > 0 && monthSpent > budget;

  const byCat = useMemo(() => {
    const m = {};
    shown.filter((i) => i.type === "expense").forEach((i) => (m[i.category] = (m[i.category] || 0) + i.amount));
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [shown]);

  const exportCSV = () => {
    const rows = [["Title", "Amount", "Type", "Category", "Date", "Method", "Note"],
      ...shown.map((i) => [i.title, i.amount, i.type, i.category, i.date, i.method, i.note])];
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "expenses.csv"; a.click();
  };

  return (
    <div className={dark ? "app dark" : "app"}>
      <style>{css}</style>
      <header>
        <h1>💰 Expense Tracker</h1>
        <button onClick={() => setDark(!dark)}>{dark ? "☀️ Light" : "🌙 Dark"}</button>
      </header>

      <section className="cards">
        <div className="card"><span>Income</span><b className="green">{money(income)}</b></div>
        <div className="card"><span>Expenses</span><b className="red">{money(expense)}</b></div>
        <div className="card"><span>Balance</span><b>{money(income - expense)}</b></div>
      </section>

      <section className="panel">
        <h3>Monthly Budget ({thisMonth})</h3>
        <input type="number" min="0" placeholder="Set budget" value={budget || ""} onChange={(e) => setBudget(Number(e.target.value))} />
        {budget > 0 && (
          <>
            <div className="bar"><div className={over ? "fill over" : "fill"} style={{ width: pct + "%" }} /></div>
            <small>{money(monthSpent)} of {money(budget)} used ({pct.toFixed(0)}%)</small>
            {over && <p className="warn">⚠️ You are over budget by {money(monthSpent - budget)}!</p>}
          </>
        )}
      </section>

      <form className="panel" onSubmit={submit}>
        <h3>{editId ? "Edit" : "Add"} Transaction</h3>
        <div className="grid">
          <div><input placeholder="Title" value={form.title} onChange={set("title")} />{errors.title && <em>{errors.title}</em>}</div>
          <div><input type="number" placeholder="Amount" value={form.amount} onChange={set("amount")} />{errors.amount && <em>{errors.amount}</em>}</div>
          <select value={form.type} onChange={set("type")}><option value="expense">Expense</option><option value="income">Income</option></select>
          <select value={form.category} onChange={set("category")}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
          <div><input type="date" value={form.date} onChange={set("date")} />{errors.date && <em>{errors.date}</em>}</div>
          <select value={form.method} onChange={set("method")}>{PAY.map((p) => <option key={p}>{p}</option>)}</select>
        </div>
        <input placeholder="Note (optional)" value={form.note} onChange={set("note")} />
        <div className="row">
          <button className="primary" type="submit">{editId ? "Update" : "Add"}</button>
          {editId && <button type="button" onClick={() => { setForm(empty); setEditId(null); setErrors({}); }}>Cancel</button>}
        </div>
      </form>

      {byCat.length > 0 && (
        <section className="panel">
          <h3>Spending by Category</h3>
          {byCat.map(([c, v]) => (
            <div key={c} className="cat">
              <span>{c}</span>
              <div className="bar"><div className="fill" style={{ width: (v / byCat[0][1]) * 100 + "%" }} /></div>
              <b>{money(v)}</b>
            </div>
          ))}
        </section>
      )}

      <section className="panel">
        <h3>Transactions ({shown.length})</h3>
        <div className="row wrap">
          <input placeholder="🔍 Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={fCat} onChange={(e) => setFCat(e.target.value)}><option>All</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
          <input type="month" value={fMonth} onChange={(e) => setFMonth(e.target.value)} />
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="date-desc">Newest</option><option value="date-asc">Oldest</option>
            <option value="amount-desc">Highest</option><option value="amount-asc">Lowest</option>
          </select>
        </div>
        <div className="row wrap">
          <button onClick={exportCSV} disabled={!shown.length}>⬇ Export CSV</button>
          <button className="danger" onClick={clearAll} disabled={!items.length}>Clear All</button>
        </div>
        {shown.length === 0 && <p className="muted">No transactions found.</p>}
        <ul>
          {shown.map((i) => (
            <li key={i.id}>
              <div>
                <b>{i.title}</b> <small>{i.category} • {i.method} • {i.date}</small>
                {i.note && <div className="muted">{i.note}</div>}
              </div>
              <div className="row">
                <b className={i.type === "income" ? "green" : "red"}>{i.type === "income" ? "+" : "-"}{money(i.amount)}</b>
                <button onClick={() => edit(i)}>✏️</button>
                <button onClick={() => remove(i)}>🗑️</button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {undo && <div className="toast">Deleted "{undo.title}" <button onClick={undoDelete}>Undo</button></div>}
    </div>
  );
}

const css = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
.app{--bg:#f3f4fb;--fg:#1b1f3a;--muted:#6b7194;--card:#ffffff;--bd:#e6e8f4;--accent:#6c5ce7;--accent2:#00b8d9;--good:#12b76a;--bad:#f04438;--shadow:0 8px 24px rgba(60,60,120,.08);
 min-height:100vh;background:radial-gradient(1200px 500px at 50% -10%,#e4e1ff 0%,transparent 60%),var(--bg);color:var(--fg);padding:20px;max-width:860px;margin:auto;font-family:'Plus Jakarta Sans',system-ui,sans-serif;transition:background .3s,color .3s}
.app.dark{--bg:#0c1022;--fg:#eceffd;--muted:#9aa0c3;--card:#161b33;--bd:#262d4d;--shadow:0 8px 24px rgba(0,0,0,.35);
 background:radial-gradient(1000px 500px at 50% -10%,#241d5c 0%,transparent 60%),var(--bg)}
*{box-sizing:border-box}
header{display:flex;justify-content:space-between;align-items:center;padding:22px 24px;border-radius:20px;color:#fff;
 background:linear-gradient(135deg,#6c5ce7 0%,#8e6bff 50%,#00b8d9 120%);box-shadow:0 12px 30px rgba(108,92,231,.35)}
header h1{margin:0;font-size:24px;font-weight:800;letter-spacing:-.3px}
header button{background:rgba(255,255,255,.2);color:#fff;border:1px solid rgba(255,255,255,.35);backdrop-filter:blur(6px)}
header button:hover{background:rgba(255,255,255,.32)}
h3{margin:0 0 12px;font-size:16px;font-weight:700}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;margin:18px 0}
.card,.panel{background:var(--card);border:1px solid var(--bd);border-radius:18px;padding:18px;margin-bottom:16px;box-shadow:var(--shadow)}
.cards .card{margin:0;position:relative;overflow:hidden}
.cards .card::before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--accent)}
.cards .card:nth-child(1)::before{background:var(--good)}
.cards .card:nth-child(2)::before{background:var(--bad)}
.card span{display:block;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.8px;color:var(--muted)}
.card b{font-size:24px;font-weight:800}
.green{color:var(--good)}.red{color:var(--bad)}.muted{color:var(--muted);font-size:13px}
input,select,button{padding:10px 12px;border-radius:12px;border:1px solid var(--bd);background:var(--bg);color:var(--fg);font:inherit;font-size:14px;transition:all .15s}
input,select{width:100%}
input:focus,select:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 4px rgba(108,92,231,.18)}
button{cursor:pointer;width:auto;font-weight:600;background:var(--card)}
button:hover:not(:disabled){transform:translateY(-1px);border-color:var(--accent)}
button:disabled{opacity:.4;cursor:not-allowed}
.primary{background:linear-gradient(135deg,#6c5ce7,#8e6bff);color:#fff;border:none;padding:10px 22px;box-shadow:0 6px 16px rgba(108,92,231,.35)}
.danger{color:var(--bad);border-color:rgba(240,68,56,.4)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:10px}
.row{display:flex;gap:8px;align-items:center;margin-top:10px}.wrap{flex-wrap:wrap}.wrap>*{flex:1 1 140px}
em{color:var(--bad);font-size:12px;font-style:normal;display:block;margin-top:4px}
.bar{background:var(--bd);border-radius:99px;height:10px;overflow:hidden;flex:1;margin:10px 0}
.fill{height:100%;border-radius:99px;background:linear-gradient(90deg,#6c5ce7,#00b8d9);transition:width .5s ease}
.fill.over{background:linear-gradient(90deg,#f79009,#f04438)}
.warn{color:var(--bad);font-weight:700;background:rgba(240,68,56,.1);padding:8px 12px;border-radius:10px}
.cat{display:flex;align-items:center;gap:12px;font-size:14px}.cat span{width:110px;color:var(--muted);font-weight:600}
ul{list-style:none;padding:0;margin:8px 0 0}
li{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px;border-radius:14px;transition:background .15s}
li+li{border-top:1px solid var(--bd)}li:hover{background:var(--bg)}
li small{color:var(--muted);margin-left:6px;font-size:12px}
li .row{margin-top:0}li .row button{padding:6px 9px}
.toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#1b1f3a;color:#fff;padding:12px 18px;border-radius:14px;box-shadow:0 12px 30px rgba(0,0,0,.35);display:flex;gap:12px;align-items:center}
.toast button{background:var(--accent);color:#fff;border:none;padding:6px 12px}
@media(max-width:560px){li{flex-direction:column;align-items:flex-start}.cat span{width:80px}}
`;
